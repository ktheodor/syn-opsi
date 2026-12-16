import { parse } from 'parse5';
import robotsParser from 'robots-parser';
import { readText } from './rss.mjs';

const crawler = 'Synopsi';
const minimumWords = 65;
const maximumWords = 360;
const skippedTags = new Set(['aside', 'button', 'figure', 'footer', 'form', 'header', 'iframe', 'nav', 'noscript', 'script', 'style', 'template']);
const articleContainer = /(?:^|\s)(?:article[-_](?:body|content|text)|post[-_](?:content|body)|entry-content|story[-_](?:body|content)|field--name-body|td-post-content|single-post-content)(?:\s|$)/i;
const excludedContent = /(?:^|[\s_-])(?:advert(?:isement|ising)?|banner|breadcrumb|caption|newsletter|paywall|related|share|social)(?:[\s_-]|$)/i;

const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value ?? '';
const normalize = (text) => text.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/gu, ' ').trim();
const restrictsSummary = (value) => /(?:^|[\s,:;])(?:noai|nosnippet|max-snippet:\s*0)(?:$|[\s,;])/i.test(value);

function boundedText(text) {
  const words = normalize(text).split(' ');
  if (words.length < minimumWords) return '';
  return words.slice(0, maximumWords).join(' ');
}

function descendants(node, match, skip = () => false) {
  if (skip(node)) return [];
  return [...(match(node) ? [node] : []), ...(node.childNodes ?? []).flatMap(child => descendants(child, match, skip))];
}

function nodeText(node) {
  if (node.nodeName === '#text') return node.value;
  if (skippedTags.has(node.tagName) || node.tagName === 'br') return ' ';
  return (node.childNodes ?? []).map(nodeText).join('');
}

function schemaArticles(value) {
  if (Array.isArray(value)) return value.flatMap(schemaArticles);
  if (!value || typeof value !== 'object') return [];
  const types = [value['@type']].flat().filter(type => typeof type === 'string');
  const article = types.some(type => /Article$|LiveBlogPosting$|BlogPosting$/i.test(type));
  return [...(article ? [value] : []), ...schemaArticles(value['@graph']), ...schemaArticles(value.mainEntity)];
}

function extractArticle(html) {
  const document = parse(html, { scriptingEnabled: false });
  const meta = descendants(document, node => node.tagName === 'meta');
  if (meta.some(node => /^(?:robots|synopsi|google-extended|gptbot)$/i.test(attribute(node, 'name')) && restrictsSummary(attribute(node, 'content')))) return '';

  const articleData = descendants(document, node => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json')
    .flatMap(node => {
      try {
        return schemaArticles(JSON.parse(node.childNodes?.[0]?.value ?? ''));
      } catch {
        return [];
      }
    });
  if (articleData.some(article => /^false$/i.test(String(article.isAccessibleForFree)))) return '';
  const structured = articleData.map(article => typeof article.articleBody === 'string' ? boundedText(article.articleBody) : '').find(Boolean);
  if (structured) return structured;

  const skip = node => skippedTags.has(node.tagName)
    || node.attrs?.some(attr => attr.name === 'hidden' || (attr.name === 'aria-hidden' && attr.value === 'true'))
    || excludedContent.test(`${attribute(node, 'id')} ${attribute(node, 'class')}`);
  const explicit = descendants(document, node => attribute(node, 'itemprop').split(/\s+/u).includes('articleBody')
    || articleContainer.test(`${attribute(node, 'id')} ${attribute(node, 'class')}`), skip);
  const candidates = explicit.length ? explicit : descendants(document, node => node.tagName === 'article', skip);
  const paragraphs = candidates.map(node => {
    const text = descendants(node, child => child.tagName === 'p', skip).map(nodeText).map(normalize);
    return boundedText([...new Set(text)].filter(line => line.split(' ').length >= 5
      && !/^(?:διαβάστε (?:επίσης|ακόμη|περισσότερα)|ακολουθήστε μας|read (?:also|more))(?:\s|:|$)/iu.test(line)).join(' '));
  });
  return paragraphs.sort((left, right) => right.length - left.length)[0] ?? '';
}

export async function readHighlightedArticles(categories, evidence, { fetcher = fetch, provider } = {}) {
  const robots = new Map();
  const headers = { 'User-Agent': `${crawler}/2.0 (news summary; links to original coverage)` };
  const agent = provider === 'openai' ? 'GPTBot' : 'Google-Extended';
  const request = (url, accept) => fetcher(url, {
    redirect: 'error', signal: AbortSignal.timeout(6000), headers: { ...headers, Accept: accept },
  });

  async function getRules(origin) {
    const url = `${origin}/robots.txt`;
    const response = await request(url, 'text/plain');
    if ([404, 410].includes(response.status)) return robotsParser(url, '');
    if (!response.ok || !response.body) return null;
    return robotsParser(url, await readText(response.body, 524_288));
  }

  async function readSource(source) {
    const syndicatedBody = boundedText(source.articleBody ?? '');
    if (!source.articlePage && !syndicatedBody) return '';
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!robots.has(url.origin)) robots.set(url.origin, getRules(url.origin).catch(() => null));
      const rules = await robots.get(url.origin);
      if (!rules?.isAllowed(url.href, crawler) || !rules.isAllowed(url.href, agent)) return '';
      if (syndicatedBody) return syndicatedBody;
      const result = await request(url.href, 'text/html');
      if (!result.ok || !result.body || restrictsSummary(result.headers.get('x-robots-tag') ?? '')
        || !/^text\/html\b/i.test(result.headers.get('content-type') ?? '')) {
        await result.body?.cancel();
        return '';
      }
      return extractArticle(await readText(result.body, 3_000_000));
    } catch {
      return '';
    }
  }

  const selected = categories.flatMap(({ digest }) => digest);
  let articlesRead = 0;
  async function enrich(storyId) {
    const coverage = evidence.get(storyId) ?? [];
    let read = 0;
    for (const source of coverage.filter(item => item.articlePage || boundedText(item.articleBody ?? '')).slice(0, 4)) {
      const text = await readSource(source);
      if (!text) continue;
      source.articleText = text;
      articlesRead++;
      if (++read === 2) break;
    }
  }
  for (let index = 0; index < selected.length; index += 8) {
    await Promise.all(selected.slice(index, index + 8).map(enrich));
  }
  return articlesRead;
}
