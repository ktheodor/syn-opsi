import { createHash } from 'node:crypto';
import { CATEGORIES, ITEMS_PER_CATEGORY, MAX_AGE_HOURS } from './feeds.mjs';

const hour = 3_600_000;
const stopWords = new Set(`αλλα απο ακομα ανα για δια δυο εαν ειναι εκει εναν επανω επειτα ετσι εχει εχουν εωσ ηδη ηταν ιδιο ιδια καθωσ κατα και καθε κοντα μαζι μεσα μετα μεχρι μια μπορει νεα νεο νεεσ ολα ολεσ οπου οπωσ οτι οταν πανω παρα περισσοτερα ποια ποιο ποιοι πολυ προσ πριν πρωτη πρωτο σημερα στον στην στο στη στισ στουσ του τησ των τον την τισ τουσ χθεσ χωρισ τωρα πωσ τι αναλυτικα βιντεο φωτο μεταδοση τελευταια ειδηση`.split(' '));

export const fold = (text) => text.toLocaleLowerCase('el').normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ');

function greekStem(token) {
  if (token.length < 6 || !/^\p{Script=Greek}+$/u.test(token)) return token;
  if (/ησ(?:εισ|εων|ησ|η)$/u.test(token)) return token.replace(/(?:εισ|εων|ησ|η)$/u, '');
  return token.replace(/(?:ουσ|ων|ου|εισ|εσ|οσ|ασ|ησ|ια|ιο|ο|α|η)$/u, '');
}

function words(text) {
  return new Set((fold(text).match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(token => token.length >= 3 && !stopWords.has(token))
    .map(token => token.replace(/^a(?=\d)/u, 'α'))
    .map(greekStem));
}

function common(a, b) {
  return [...a].filter(word => b.has(word));
}

function ratio(numerator, denominator) {
  return numerator / Math.max(denominator, 1);
}

function fingerprint(article) {
  const headline = fold(article.title);
  const liveTraffic = /κινηση|μποτιλιαρ|καθυστερησ/u.test(headline) && /κηφισ|αττικη οδο/u.test(headline);
  return {
    key: headline.replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
    headline: words(article.title),
    body: words(`${article.title} ${article.description}`),
    scoreline: article.category === 'athlitika' ? article.title.match(/\b\d{1,3}\s*[-–:]\s*\d{1,3}\b/u)?.[0].replace(/\D+/g, '-') : null,
    liveTraffic,
    action: /κλειν|τελευται|προθεσμ|ληγ|τελοσ χρον/u.test(headline) ? 'deadline' : /ανοιγ|εναρξ/u.test(headline) ? 'opening' : /πληρωμ|καταβολ/u.test(headline) ? 'payment' : '',
  };
}

function similarity(left, right) {
  if (Math.abs(left.time - right.time) > 24 * hour) return 0;
  const a = left.features;
  const b = right.features;
  if (a.key === b.key) return 1;
  if (a.scoreline && b.scoreline && a.scoreline !== b.scoreline) return 0;

  const shared = common(a.headline, b.headline);
  const short = ratio(shared.length, Math.min(a.headline.size, b.headline.size));
  const long = ratio(shared.length, Math.max(a.headline.size, b.headline.size));
  const sameCategory = left.category === right.category;
  const samePublisher = left.source.name === right.source.name;

  const sharedCode = shared.some(word => /^\p{L}{1,4}\d{2,}$/u.test(word));
  if (sharedCode && a.action && b.action && a.action !== b.action) return 0;
  if (sameCategory && a.liveTraffic && b.liveTraffic && Math.abs(left.time - right.time) < 2 * hour && shared.length >= 2) return .85;
  if (shared.length >= 4 && short >= .73 && long >= .55) return .8 + .18 * long;
  if (shared.length >= 6 && short >= .7 && long >= .32) return .83;
  if (samePublisher || shared.length < 2) return 0;
  if (sameCategory && shared.length >= 3 && sharedCode) return .83;

  const bodyShared = common(a.body, b.body);
  const bodyOverlap = ratio(bodyShared.length, Math.min(a.body.size, b.body.size));
  const agreeingHeadline = Math.min(common(a.headline, b.body).length, common(b.headline, a.body).length);
  if (sameCategory && shared.length >= 3 && short >= .6 && long >= .32 && bodyShared.length >= 6 && bodyOverlap >= .42) return .58 + .17 * bodyOverlap + .08 * long;
  if (sameCategory && shared.length >= 2 && agreeingHeadline >= 4 && bodyShared.length >= 8 && bodyOverlap >= .66) return .57 + .16 * bodyOverlap;
  if (shared.length >= 4 && short >= .67 && long >= .37 && bodyShared.length >= 7 && bodyOverlap >= .46) return .56 + .17 * bodyOverlap + .08 * long;
  return 0;
}

function articleLinkKey(link) {
  const url = new URL(link);
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}${url.search}`;
}

function groupByTopic(items) {
  const seen = new Set();
  const groups = [];
  for (const article of [...items].sort((a, b) => b.time - a.time)) {
    const linkKey = articleLinkKey(article.source.url);
    if (seen.has(linkKey)) continue;
    seen.add(linkKey);
    const candidate = { ...article, features: fingerprint(article) };
    let bestGroup;
    let bestScore = 0;

    for (const group of groups) {
      const scores = group.map(item => similarity(candidate, item));
      const strongest = Math.max(...scores);
      // Require corroboration inside a multi-source group for a weaker match.
      if (strongest < .8 && scores.filter(Boolean).length < Math.min(group.length, 2)) continue;
      if (strongest > bestScore) {
        bestScore = strongest;
        bestGroup = group;
      }
    }

    if (bestGroup) bestGroup.push(candidate);
    else groups.push([candidate]);
  }
  return groups;
}

function publishedTopics(editions) {
  const links = new Set();
  const topics = [];
  for (const edition of editions) {
    if (edition.demo) continue;
    for (const category of edition.categories ?? []) {
      for (const story of category.stories) {
        const [source] = story.sources ?? [];
        for (const item of story.sources ?? []) links.add(articleLinkKey(item.url));
        const time = Date.parse(story.published);
        if (!source || !story.title || story.needsHeadline || !Number.isFinite(time)) continue;
        const topic = { title: story.title, description: story.snippet ?? story.brief ?? '', category: category.id, time, source };
        topics.push({ ...topic, features: fingerprint(topic) });
      }
    }
  }
  return { links, topics };
}

const segmenter = new Intl.Segmenter('el', { granularity: 'sentence' });

function excerpt(description) {
  const sentences = Array.from(segmenter.segment(description), ({ segment }) => segment.trim())
    .filter(text => !/^(?:δείτε|δείτε το βίντεο|διαβάστε|μάθετε|κάντε κλικ|πατήστε)\s/iu.test(text));
  if (!sentences.length) return '';
  const sentence = sentences.find(text => text.split(/\s+/u).length >= 6 && text.split(/\s+/u).length <= 22 && /[.!…»]$/u.test(text));
  if (sentence) return sentence;
  const first = sentences[0];
  const tokens = first.split(/\s+/u);
  if (tokens.length < 5) return '';
  if (tokens.length <= 22) return /[.!;…»]$/u.test(first) ? first : `${first}.`;
  return `${tokens.slice(0, 22).join(' ').replace(/[,:;–—-]+$/u, '')}…`;
}

function synthesize(articles, lead) {
  const candidates = articles.map((article) => ({ article, text: excerpt(article.description) }))
    .filter(candidate => candidate.text);
  const leadWords = words(lead.title);
  const relevant = candidates.filter(({ text }) => common(leadWords, words(text)).length >= 2);
  const first = relevant.find(({ text }) => !/(?:…|\.\.\.|[;?])$/u.test(text)) ?? relevant[0] ?? candidates[0];
  if (!first) return { brief: '', snippet: '' };

  const firstWords = words(first.text);
  const second = candidates.find(({ article, text }) => {
    if (article.source.name === first.article.source.name) return false;
    const otherWords = words(text);
    const repeated = common(firstWords, otherWords).length;
    const newFacts = [...otherWords].filter(word => !firstWords.has(word) && !leadWords.has(word)).length;
    const focusesOnTopic = repeated > 0 || common(leadWords, otherWords).length >= 2;
    return focusesOnTopic && newFacts >= 3 && ratio(repeated, Math.min(firstWords.size, otherWords.size)) < .65 && !/(?:…|\.\.\.|[;?])$/u.test(text);
  });
  return { brief: first.text, snippet: second ? `${first.text} ${second.text}` : first.text };
}

function summarizeTopic(group) {
  const [newest] = group;
  const excerptSources = group.filter(article => !article.originalOnly);
  const lead = excerptSources[0] ?? newest;
  const needsHeadline = !excerptSources.length;
  const sources = [...new Map([...group].reverse().map(article => [article.source.name, article.source])).values()].reverse();
  const categoryVotes = new Map();
  for (const article of group) {
    if (!categoryVotes.has(article.category)) categoryVotes.set(article.category, new Set());
    categoryVotes.get(article.category).add(article.source.name);
  }
  const localCoverage = categoryVotes.has('thessaloniki') && [...categoryVotes.keys()].every(category => category === 'thessaloniki' || category === 'ellada');
  const category = localCoverage ? 'thessaloniki' : [...categoryVotes].sort((a, b) => b[1].size - a[1].size)[0][0];
  const id = `thema-${createHash('sha256').update(newest.source.url).digest('hex').slice(0, 14)}`;

  return {
    id,
    title: needsHeadline ? `Είδηση από το ${lead.source.name}` : lead.title,
    published: new Date(newest.time).toISOString(),
    category,
    sources,
    ...(needsHeadline ? { needsHeadline: true } : {}),
    ...synthesize(excerptSources, lead),
  };
}

export function makeEdition(items, { now = Date.now(), failed = 0, feedCount = 0, previousEditions = [] } = {}) {
  const evidence = new Map();
  const { links, topics } = publishedTopics(previousEditions);
  const recent = items.filter(article => article.time >= now - MAX_AGE_HOURS * hour);
  const fresh = groupByTopic(recent).filter(group => !group.some(article =>
    links.has(articleLinkKey(article.source.url)) || topics.some(topic => similarity(article, topic) >= .8),
  ));
  const allStories = fresh.map(group => {
    const story = summarizeTopic(group);
    const byPublisher = new Map();
    for (const article of group) {
      const current = byPublisher.get(article.source.name);
      if (!current || (article.evidence ?? article.description).length > (current.evidence ?? current.description).length) byPublisher.set(article.source.name, article);
    }
    const materials = [...byPublisher.values()].slice(0, 8).map(article => ({
      publisher: article.source.name,
      title: article.title,
      text: article.evidence ?? article.description,
      url: article.source.url,
      articleBody: article.articleBody,
      articlePage: article.articlePage,
    }));
    evidence.set(story.id, materials);
    return story;
  });
  const priority = (story) => {
    const age = Math.max(0, (now - Date.parse(story.published)) / hour);
    const routine = /εορτολογιο|ζωδια|φαρμακεια εφημερευουν|αθλητικεσ μεταδοσεισ|συγκινητικη αναρτηση/u.test(fold(story.title));
    return 7 * Math.log2(story.sources.length + 1) - age * .44 - (routine ? 8 : 0);
  };
  const categories = CATEGORIES.map(({ id, name }) => {
    const stories = allStories.filter(story => story.category === id)
      .sort((a, b) => priority(b) - priority(a) || b.published.localeCompare(a.published))
      .slice(0, ITEMS_PER_CATEGORY);
    return { id, name, stories, digest: stories.slice(0, 3).map(story => story.id) };
  });
  const digest = categories.filter(category => category.digest.length)
    .map(category => ({ categoryId: category.id, storyId: category.digest[0] }));
  return { edition: { updated: new Date(now).toISOString(), feedCount, failed, digest, categories }, evidence };
}
