import { CATEGORIES, FEEDS, MAX_AGE_HOURS } from './feeds.mjs';
import { fold } from './stories.mjs';

const hour = 3_600_000;
const categoryByLabel = new Map(CATEGORIES.flatMap(category => category.labels.map(label => [label, category.id])));
const thessalonikiPlaces = /θεσσαλονικ|καλαμαρια|ευοσμ|κορδελι|ωραιοκαστρ|χορτιατ|λαγκαδα|αμπελοκηπων[ -]+μενεμενησ|νεαπολησ[ -]+συκεων|θερμαικ|πυλαι(?:α|ασ)|παυλου μελα|τουμπα|(?<!\p{L})δεθ(?!\p{L})/u;
const htmlEntities = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—',
  hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', laquo: '«', raquo: '»', euro: '€',
};

function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity) => {
    if (!entity.startsWith('#')) return htmlEntities[entity.toLowerCase()] ?? original;
    const hex = entity[1].toLowerCase() === 'x';
    const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code >= 1 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' ';
  });
}

export function plainText(text) {
  return decode(decode(text))
    .replace(/<!--[^]*?-->/g, ' ')
    .replace(/<(?:script|style|iframe)\b[^>]*>[^]*?<\/(?:script|style|iframe)\s*>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/\s+(?:The post\b|Το άρθρο .*?εμφανίστηκε πρώτα|Διαβάστε (?:επίσης|περισσότερα)|www\.ertnews\.gr)[\s\S]*$/i, '')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/gu, ' ').trim();
}

function fields(item, name) {
  const tags = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'gi');
  return Array.from(item.matchAll(tags), ([, value]) => value);
}

function getLink(item, feed) {
  const raw = fields(item, 'link')[0] || item.match(/<link\b(?![^>]*\brel\s*=\s*["'](?:self|enclosure)["'])[^>]*\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!raw) return null;
  try {
    const url = new URL(decode(raw.trim()), feed.url);
    const publisher = feed.articleHost ?? new URL(feed.url).hostname.replace(/^www\./, '');
    if (url.protocol !== 'https:' || url.hostname.replace(/^www\./, '') !== publisher || url.username || url.password) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    }
    return url;
  } catch {
    return null;
  }
}

function categoryOf(item, url, feed, title) {
  const path = url.pathname.split('/').filter(Boolean).slice(0, -1);
  const labels = fields(item, 'category').map(value => fold(plainText(value)));
  if (path.some(value => /^(?:advertorial|sponsored|opinion|apopseis|stiles|blogs|english|gift-guide|podcasts?|videos)$/i.test(value))) return null;
  if (labels.some(label => /^(?:αποψεισ|αρθρογραφια|γνωμεσ|opinion|advertorial|sponsored)$/u.test(label))) return null;
  const category = feed.category ?? [...path.reverse().map(fold), ...labels].map(value => categoryByLabel.get(value)).find(Boolean);
  if (category === 'thessaloniki') return category;
  const isLocal = thessalonikiPlaces.test(fold(title)) || labels.some(label => categoryByLabel.get(label) === 'thessaloniki');
  if (feed.localOnly) return isLocal && category !== 'kosmos' && category !== 'athlitika' ? 'thessaloniki' : null;
  if (category === 'ellada' && isLocal) return 'thessaloniki';
  return category;
}

export function parseFeed(xml, feed, now = Date.now()) {
  if (!/<(?:rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error('Η πηγή δεν επέστρεψε XML RSS ή Atom');
  const safeXml = xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, content) => content.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  const items = [];

  for (const [, item] of safeXml.matchAll(/<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi)) {
    const title = plainText(fields(item, 'title')[0] ?? '');
    const link = getLink(item, feed);
    const date = fields(item, 'pubDate')[0] ?? fields(item, 'published')[0] ?? fields(item, 'updated')[0] ?? fields(item, 'dc:date')[0];
    const time = Date.parse(date);
    if (!link || title.length < 8 || !Number.isFinite(time) || time < now - MAX_AGE_HOURS * hour || time > now + .25 * hour) continue;
    const category = categoryOf(item, link, feed, title);
    if (!category) continue;

    const body = plainText(fields(item, 'content:encoded')[0] ?? fields(item, 'content')[0] ?? '');
    let description = plainText(fields(item, 'description')[0] ?? fields(item, 'summary')[0] ?? '') || body;
    if (fold(description).startsWith(fold(title))) description = description.slice(title.length).replace(/^[\s:;.,–—-]+/u, '');
    const material = body.length > description.length ? body : description;
    items.push({
      title, category, time, originalOnly: feed.originalOnly === true,
      description: description.split(' ').slice(0, 60).join(' '),
      evidence: material.split(' ').slice(0, 88).join(' '),
      articleBody: body.split(' ').slice(0, 360).join(' '),
      articlePage: feed.articlePage === true,
      source: { name: feed.name, url: link.href },
    });
  }
  return items;
}

export async function readText(body, limit) {
  const decoder = new TextDecoder();
  let bytes = 0;
  let contents = '';
  for await (const chunk of body) {
    bytes += chunk.byteLength;
    if (bytes > limit) throw new Error('Η απάντηση ξεπερνά το όριο μεγέθους');
    contents += decoder.decode(chunk, { stream: true });
  }
  return contents + decoder.decode();
}

async function fetchFeed(feed, now, fetcher) {
  const result = await fetcher(feed.url, {
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9', 'User-Agent': 'Synopsi/2.0 (RSS reader; links to original coverage)' },
  });
  if (!result.ok || !result.body) throw new Error(`HTTP ${result.status}`);
  return parseFeed(await readText(result.body, 5_000_000), feed, now);
}

export async function collectArticles({ now = Date.now(), fetcher = fetch, feeds = FEEDS } = {}) {
  const results = await Promise.allSettled(feeds.map(feed => fetchFeed(feed, now, fetcher)));
  const articles = [];
  let failed = 0;
  for (const [index, result] of results.entries()) {
    if (result.status === 'fulfilled') articles.push(...result.value);
    else {
      failed++;
      console.warn(`${feeds[index].name} (${feeds[index].url}): ${result.reason.message}`);
    }
  }
  return { articles, failed, feedCount: feeds.length };
}
