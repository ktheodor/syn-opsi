import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { generalParagraphs, sectionParagraphs, topStories } from '../public/edition-copy.js';
import { addAiSummaries } from './ai.mjs';
import { readHighlightedArticles } from './article-text.mjs';
import { canUseScheduledAi, needsScheduledEdition } from './edition-slot.mjs';
import { CATEGORIES, FEEDS, sourceConfig } from './feeds.mjs';
import { httpsUrl, sendNewsletter, syncWelcomeTemplate } from './newsletter.mjs';
import { parseFeed } from './rss.mjs';
import { makeEdition } from './stories.mjs';

const now = Date.parse('2026-12-04T08:00:00Z');

test('scheduled attempts publish at most one edition in each Athens slot', () => {
  const needed = (updated, current) => needsScheduledEdition({ updated }, Date.parse(current));

  assert.equal(needed(undefined, '2026-12-06T06:00:00Z'), true);
  assert.equal(needed('2026-12-06T05:59:59Z', '2026-12-06T06:00:00Z'), true);
  assert.equal(needed('2026-12-06T06:01:00Z', '2026-12-06T06:07:00Z'), false);
  assert.equal(needed('2026-12-06T06:12:00Z', '2026-12-06T06:17:00Z'), false);
  assert.equal(needed('2026-12-05T16:01:00Z', '2026-12-06T06:30:00Z'), true);
  assert.equal(needed('2026-12-05T16:01:00Z', '2026-12-06T07:00:00Z'), true);
  assert.equal(needed('2026-12-06T06:31:00Z', '2026-12-06T07:00:00Z'), false);
  assert.equal(needed('2026-12-06T06:12:00Z', '2026-12-06T16:00:00Z'), true);
  assert.equal(needed('2026-12-06T16:03:00Z', '2026-12-06T22:38:00Z'), false);
  assert.equal(needed('2026-12-06T22:38:00Z', '2026-12-07T06:00:00Z'), true);
  assert.equal(needed('2026-07-12T05:02:00Z', '2026-07-12T05:07:00Z'), false);
  assert.equal(needed('2026-07-12T05:02:00Z', '2026-07-12T15:00:00Z'), true);
});

test('a late scheduled run can use AI until its Athens edition slot has been published', () => {
  const allowed = (event, time, ...history) => canUseScheduledAi(
    event, history.map(updated => ({ updated })), Date.parse(time),
  );
  assert.equal(allowed('schedule', '2026-12-06T06:17:00Z'), true);
  assert.equal(allowed('schedule', '2026-12-06T15:19:00Z', '2026-12-05T22:36:00Z'), true);
  assert.equal(allowed('schedule', '2026-12-06T15:19:00Z', '2026-12-06T06:12:00Z'), false);
  assert.equal(allowed('schedule', '2026-12-06T22:38:00Z', '2026-12-06T15:19:00Z'), true);
  assert.equal(allowed('schedule', '2026-12-06T22:38:00Z', '2026-12-06T16:02:00Z'), false);
  assert.equal(allowed('schedule', '2026-12-07T06:17:00Z', '2026-12-06T22:38:00Z'), true);
  assert.equal(allowed('workflow_dispatch', '2026-12-06T06:00:00Z'), false);
});

const deadlineTitles = [
  'Επίδομα παιδιού Α21: Κλείνει η πλατφόρμα αιτήσεων στις 18:00',
  'Α21: Τελευταία ημέρα για τις αιτήσεις του επιδόματος παιδιού',
  'Επίδομα παιδιού A21: Έως τις 18:00 η προθεσμία για αιτήσεις',
  'Επίδομα παιδιού Α21: Λήγει η προθεσμία υποβολής αιτήσεων',
  'Α21 επίδομα παιδιού: Κλείνει στις έξι η πλατφόρμα',
];

function article(title, index, category = 'oikonomia') {
  return {
    title, category, time: now - 60_000 * (index + 1),
    description: 'Η πλατφόρμα Α21 θα δέχεται αιτήσεις για το επίδομα παιδιού έως τις 18:00 της Παρασκευής.',
    source: { name: `Μέσο ${index + 1}`, url: `https://source-${index + 1}.example/article` },
  };
}

test('RSS articles expire after 14 hours', () => {
  const item = (title, path, hoursAgo) => `<item><title>${title}</title><link>https://news.example/ellada/${path}</link><pubDate>${new Date(now - hoursAgo * 3_600_000).toUTCString()}</pubDate></item>`;
  const xml = `<rss><channel>${item('Έκτακτη ανακοίνωση από την Περιφέρεια', 'new', 14)}${item('Παλιότερη ανακοίνωση από την Περιφέρεια', 'old', 15)}</channel></rss>`;
  const stories = parseFeed(xml, { name: 'Περιφέρεια', url: 'https://news.example/rss' }, now);
  assert.deepEqual(stories.map(story => story.title), ['Έκτακτη ανακοίνωση από την Περιφέρεια']);
});

test('recent editions filter repeated links and matching topics before preparing AI evidence', () => {
  const hour = 3_600_000;
  const first = { ...article(deadlineTitles[0], 0), time: now - 13 * hour };
  const previouslyLinked = { ...article('Αλλαγές στις συνδέσεις του Προαστιακού', 2, 'ellada'), time: now - 3 * hour };
  const previous = [
    makeEdition([first], { now: now - 12 * hour }).edition,
    makeEdition([previouslyLinked], { now: now - 2 * hour }).edition,
  ];
  const otherCoverage = article(deadlineTitles[1], 1);
  const sameLink = { ...previouslyLinked, title: 'Νεότερη διατύπωση για τις ίδιες συνδέσεις', time: now - 60_000 };
  const differentEvent = article('Ανοίγει η πλατφόρμα Α21 για νέες αιτήσεις', 3);
  const old = { ...article('Ανακοινώθηκαν νέες ώρες λειτουργίας της αγοράς', 4), time: now - 15 * hour };
  const { edition, evidence } = makeEdition([otherCoverage, sameLink, differentEvent, old], { now, previousEditions: previous });

  assert.deepEqual(edition.categories.flatMap(category => category.stories.map(story => story.title)), [differentEvent.title]);
  assert.deepEqual([...evidence.values()].flatMap(materials => materials.map(source => source.title)), [differentEvent.title]);
});

test('the newsletter uses only the configured subscriber list and includes a safe summary and opt-out link', async () => {
  const { edition } = makeEdition([article(deadlineTitles[0], 0)], { now });
  edition.overviewParagraphs = [{ categoryId: 'oikonomia', text: 'Νέα ενημέρωση <δοκιμή> {{ μηνιαίο }}.' }];
  const options = { apiKey: 'fixture', website: 'https://synopsi.example/', sender: 'news@synopsi.example', listId: '42' };
  const requests = [];
  const transport = async (url, request) => {
    requests.push({ url, request });
    return requests.length === 1 ? Response.json({ id: 7 }, { status: 201 }) : new Response(null, { status: 204 });
  };
  assert.equal(httpsUrl('javascript:alert(1)'), undefined);
  assert.equal(httpsUrl('https://secret@example.org'), undefined);
  await assert.rejects(sendNewsletter(edition, { ...options, listId: '', transport }), /BREVO_LIST_ID/);
  assert.equal(requests.length, 0);

  assert.equal(await sendNewsletter(edition, { ...options, transport }), 7);
  assert.deepEqual(requests.map(({ url }) => url), [
    'https://api.brevo.com/v3/emailCampaigns',
    'https://api.brevo.com/v3/emailCampaigns/7/sendNow',
  ]);
  const payload = JSON.parse(requests[0].request.body);
  assert.deepEqual(payload.recipients, { listIds: [42] });
  assert.match(payload.subject, /^Η Σύνοψη/);
  assert.match(payload.htmlContent, /href="https:\/\/synopsi\.example\/">Περισσότερα στη σελίδα/);
  assert.match(payload.htmlContent, /&lt;δοκιμή&gt; &#123;&#123;/);
  assert.match(payload.htmlContent, /href="{{ unsubscribe }}">Απεγγραφή/);
  assert.equal(requests[0].request.headers['api-key'], 'fixture');
});

test('the newsletter can use the welcome template sender without a repository email setting', async () => {
  const { edition } = makeEdition([article(deadlineTitles[0], 0)], { now });
  const requests = [];
  const transport = async (url, request) => {
    requests.push({ url, request });
    if (request.method === 'GET') return Response.json({ sender: { id: '26', email: 'news@example.org' } });
    if (url.endsWith('/emailCampaigns')) return Response.json({ id: 8 }, { status: 201 });
    return new Response(null, { status: 204 });
  };

  assert.equal(await sendNewsletter(edition, {
    apiKey: 'fixture', website: 'https://synopsi.example/', templateId: '5', listId: '3', transport,
  }), 8);
  assert.equal(requests[0].url, 'https://api.brevo.com/v3/smtp/templates/5');
  assert.deepEqual(JSON.parse(requests[1].request.body).sender, { name: 'Η Σύνοψη', id: 26 });
});

test('the welcome template is synchronized with the current general summary and site link', async () => {
  const { edition } = makeEdition([article(deadlineTitles[0], 0)], { now });
  edition.overviewParagraphs = [{ categoryId: 'oikonomia', text: 'Όσον αφορά την οικονομία, λήγει η προθεσμία.' }];
  const transport = async (url, request) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/templates/19');
    assert.equal(request.method, 'PUT');
    const body = JSON.parse(request.body);
    assert.match(body.subject, /Η εγγραφή σου επιβεβαιώθηκε/);
    assert.match(body.htmlContent, /<strong>Όσον αφορά την οικονομία<\/strong>, λήγει η προθεσμία\./);
    assert.match(body.htmlContent, /href="https:\/\/synopsi\.example\/">Περισσότερα στη σελίδα/);
    return new Response(null, { status: 204 });
  };
  await syncWelcomeTemplate(edition, { apiKey: 'fixture', website: 'https://synopsi.example/', templateId: '19', transport });
});

test('one story keeps five distinct publishers and separates another event about the same allowance', () => {
  const items = deadlineTitles.map((title, index) => article(title, index));
  items.push({ ...items[0], source: { ...items[0].source, url: `${items[0].source.url}/` } });
  items.push({ ...article('Επίδομα παιδιού Α21: Η επόμενη πληρωμή στους δικαιούχους', 6), description: 'Τα χρήματα θα καταβληθούν στους τραπεζικούς λογαριασμούς την επόμενη εβδομάδα.' });
  items.push(article('Παρουσιάστηκε νέα έκθεση για την κλιματική αλλαγή', 7, 'tech'));

  const { edition, evidence } = makeEdition(items, { now });
  const economy = edition.categories.find(category => category.id === 'oikonomia');
  assert.equal(economy.stories.length, 2);
  assert.equal(economy.stories[0].sources.length, 5);
  assert.equal(evidence.get(economy.stories[0].id).length, 5);
  assert.equal(economy.digest.length, 2);
  assert.deepEqual(edition.digest.map(item => item.categoryId), ['oikonomia', 'tech']);
});

test('the RSS parser keeps body evidence internally and accepts the publisher of a verified syndication feed', () => {
  const feed = { name: 'Η Καθημερινή', url: 'https://feeds.feedburner.com/kathimerini/DJpy', articleHost: 'kathimerini.gr' };
  const xml = `<rss version="2.0"><channel><item>
    <title><![CDATA[Εκδόθηκε η ανακοίνωση &amp; η προθεσμία]]></title>
    <link>https://www.kathimerini.gr/greece/news-example/?utm_source=rss&amp;ref=first</link>
    <pubDate>Fri, 04 Dec 2026 07:30:00 GMT</pubDate>
    <description><![CDATA[<p>Ενημερώθηκαν οι κάτοικοι για την απόφαση.</p><p>The post footer</p>]]></description>
    <content:encoded><![CDATA[<p>Η περιφέρεια ανακοίνωσε απόφαση που περιλαμβάνει περισσότερες πληροφορίες για το χρονοδιάγραμμα και τις περιοχές.</p>]]></content:encoded>
    <category>Ελλάδα</category></item></channel></rss>`;
  const [story] = parseFeed(xml, feed, now);
  assert.equal(story.category, 'ellada');
  assert.equal(story.source.url, 'https://www.kathimerini.gr/greece/news-example/?ref=first');
  assert.equal(story.description, 'Ενημερώθηκαν οι κάτοικοι για την απόφαση.');
  assert.match(story.evidence, /χρονοδιάγραμμα/);
  assert.deepEqual(parseFeed(xml.replace('www.kathimerini.gr', 'example.com'), feed, now), []);
});

test('requested publishers are available as feeds or links with permission-limited feeds disabled by default', () => {
  const normal = sourceConfig();
  const permissioned = new Map([
    ['Alfavita', 'paideia'], ['Gazzetta', 'athlitika'], ['News.gr', 'geniki'], ['BBC News', 'kosmos'],
    ['Capital.gr', 'oikonomia'], ['MEGA', 'geniki'], ['ΣΚΑΪ', 'geniki'], ['Business Daily', 'oikonomia'],
  ]);
  for (const [name, section] of permissioned) {
    assert.ok(normal.links.some(link => link.name === name && link.section === section));
    assert.ok(!normal.feeds.some(feed => feed.name === name));
  }
  for (const name of ['Η Εφημερίδα των Συντακτών', 'Η Καθημερινή', 'HuffPost Greece', 'TVXS', 'The Press Project']) {
    assert.equal(normal.feeds.filter(feed => feed.name === name).length, 1);
  }
  assert.ok(normal.links.some(link => link.name === 'ANT1 News' && link.section === 'geniki'));
  const permitted = sourceConfig(' alfavita, BBC, capital ');
  assert.deepEqual(permitted.feeds.slice(normal.feeds.length).map(feed => feed.name), ['Alfavita', 'BBC News', 'Capital.gr']);
  assert.deepEqual(permitted.links, normal.links.filter(link => !['Alfavita', 'BBC News', 'Capital.gr'].includes(link.name)));
});

test('article reading respects crawler rules, extracts the article and keeps source text internal', async () => {
  const paragraphs = [
    'Το πρόγραμμα θα ξεκινήσει τη Δευτέρα και θα καλύψει όλες τις γραμμές του δικτύου.',
    ...Array.from({ length: 5 }, (_, index) => `Στη φάση ${index + 1} θα εφαρμοστούν νέες ρυθμίσεις για τους επιβάτες και τους εργαζόμενους του φορέα.`),
  ];
  const body = `<html><nav>Στοιχεία πλοήγησης</nav><article><div itemprop="articleBody">${paragraphs.map(p => `<p>${p}</p>`).join('')}<aside><p>Διαφημιστικό κείμενο το οποίο βρίσκεται μέσα στο κυρίως άρθρο.</p></aside></div></article></html>`;
  const source = (path, text = 'Σύντομη περιγραφή της ροής.') => ({ url: `https://news.example/${path}`, text, articlePage: true });
  const evidence = new Map([
    ['featured', [source('excluded'), source('readable')]],
    ['paid', [source('paid')]],
    ['blocked', [source('noai')]],
    ['unselected', [source('unselected')]],
  ]);
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push(url);
    assert.equal(options.redirect, 'error');
    let response = body;
    if (url.endsWith('robots.txt')) response = 'User-agent: Google-Extended\nDisallow: /excluded\nUser-agent: *\nAllow: /';
    if (url.endsWith('paid')) response = body.replace('<html>', '<html><script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script>');
    const headers = { 'content-type': 'text/html', ...(url.endsWith('noai') ? { 'x-robots-tag': 'noai' } : {}) };
    return new Response(response, { headers });
  };
  const read = await readHighlightedArticles([{ digest: ['featured', 'paid', 'blocked'] }], evidence, { fetcher, provider: 'gemini' });
  assert.equal(read, 1);
  assert.deepEqual(calls.sort(), ['noai', 'paid', 'readable', 'robots.txt'].map(path => `https://news.example/${path}`));
  assert.equal(evidence.get('featured')[0].articleText, undefined);
  assert.equal(evidence.get('featured')[1].articleText, paragraphs.join(' '));
  assert.equal(evidence.get('paid')[0].articleText, undefined);
  assert.equal(evidence.get('blocked')[0].articleText, undefined);
});

test('a body supplied by the feed can be read without opening the article page', async () => {
  const articleBody = 'Ο φορέας ανακοίνωσε τις λεπτομέρειες για την έναρξη του νέου προγράμματος. '.repeat(7).trim();
  const source = { url: 'https://news.example/story', articleBody };
  const read = await readHighlightedArticles([{ digest: ['story'] }], new Map([['story', [source]]]), {
    fetcher: async url => {
      assert.equal(url, 'https://news.example/robots.txt');
      return new Response('User-agent: *\nAllow: /');
    },
  });
  assert.equal(read, 1);
  assert.equal(source.articleText, articleBody);
});

test('the AI reads the five accounts and returns one story, one section digest and a general overview', async () => {
  const { edition, evidence } = makeEdition(deadlineTitles.map((title, index) => article(title, index)), { now });
  const calls = [];
  const transport = async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(request.body);
    assert.equal(body.store, false);
    const input = JSON.parse(body.input);
    calls.push(input);
    const result = body.text.format.name === 'category_digest' ? {
      paragraphs: ['Η προθεσμία για αιτήσεις στη σχετική ηλεκτρονική υπηρεσία λήγει σήμερα.'],
      stories: [{ id: input.stories[0].id, headline: '', summary: 'Οι δικαιούχοι έχουν έως τις 18:00 για να υποβάλουν την αίτηση για το επίδομα παιδιού.' }],
    } : { paragraphs: [{ categoryId: input[0].categoryId, text: 'Στην οικονομία, λήγει η προθεσμία για το επίδομα παιδιού.' }] };
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(result) }] }] });
  };

  await addAiSummaries(edition, evidence, { apiKey: 'fixture', transport });
  const economy = edition.categories.find(category => category.id === 'oikonomia');
  assert.equal(edition.summaryMode, 'ai');
  assert.equal(edition.overviewParagraphs[0].categoryId, 'oikonomia');
  assert.match(edition.overviewParagraphs[0].text, /Στην οικονομία/);
  assert.match(economy.overviewParagraphs[0], /ηλεκτρονική υπηρεσία/);
  assert.match(economy.stories[0].snippet, /Οι δικαιούχοι/);
  assert.equal(economy.stories[0].sources.length, 5);
  assert.match(calls[0][0].topics[0].summary, /πλατφόρμα Α21/);
  assert.equal(calls[0][0].topics[0].coverage.length, 2);
  assert.deepEqual(calls[1].stories[0].coverage.map(source => source.publisher), economy.stories[0].sources.map(source => source.name));
});

test('without an API key the RSS edition works without contacting a model', async () => {
  const { edition, evidence } = makeEdition([article(deadlineTitles[0], 0)], { now });
  await addAiSummaries(edition, evidence, {
    transport: () => assert.fail('Unexpected OpenAI request'),
    readArticles: () => assert.fail('Unexpected article request'),
  });
  assert.equal(edition.summaryMode, 'rss');
  assert.equal(edition.digest.length, 1);
});

test('AI detects a differently worded duplicate across sections before summarizing', async () => {
  const first = article('Παράδοση της παράκαμψης Χανίων στην κυκλοφορία', 0, 'ellada');
  const second = article('Ανοίγει το αναβαθμισμένο τμήμα του ΒΟΑΚ', 1, 'politiki');
  first.description = 'Στην κυκλοφορία παραδίδεται η παράκαμψη Χανίων, μετά την ολοκλήρωση της ανακατασκευής της.';
  second.description = 'Σήμερα ανοίγει για τους οδηγούς το αναβαθμισμένο τμήμα στην Κρήτη.';
  const { edition, evidence } = makeEdition([first, second], { now });
  assert.equal(edition.digest.length, 2);

  const transport = async (_url, request) => {
    const body = JSON.parse(request.body);
    const input = JSON.parse(body.input);
    let result;
    if (body.text.format.name === 'duplicate_topics') {
      assert.equal(input.length, 2);
      result = { groups: [[...input.map(story => story.id)]] };
    } else if (body.text.format.name === 'category_digest') {
      assert.equal(input.stories.length, 1);
      assert.equal(input.stories[0].coverage.length, 2);
      result = { paragraphs: ['Η παράκαμψη των Χανίων άνοιξε μετά την ανακατασκευή της.'], stories: [{ id: input.stories[0].id, headline: '', summary: 'Ολοκληρώθηκαν οι εργασίες και η παράκαμψη δίνεται ξανά στους οδηγούς.' }] };
    } else {
      assert.equal(input.length, 1);
      result = { paragraphs: [{ categoryId: input[0].categoryId, text: 'Ανοίγει για τους οδηγούς το ανακατασκευασμένο τμήμα του ΒΟΑΚ στα Χανιά.' }] };
    }
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(result) }] }] });
  };

  await addAiSummaries(edition, evidence, { apiKey: 'fixture', transport });
  const stories = edition.categories.flatMap(category => category.stories);
  assert.equal(stories.length, 1);
  assert.equal(stories[0].sources.length, 2);
  assert.equal(edition.digest.length, 1);
});

const geminiReply = (result, finishReason = 'STOP') => Response.json({
  candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'σκέψη' }, { text: JSON.stringify(result) }] } }],
});

function geminiClock() {
  let elapsed = 0;
  return { clock: () => elapsed, sleep: async (ms) => { elapsed += ms; } };
}

test('Gemini ranks distinct highlights before reading articles and uses the selected lead without extra calls', async () => {
  const titles = ['Νέες πληρωμές για δικαιούχους', 'Απόφαση για την τιμή του φυσικού αερίου', 'Ενημέρωση για τις τραπεζικές προμήθειες', 'Συμφωνία για νέες επενδύσεις στο λιμάνι'];
  const { edition, evidence } = makeEdition(titles.map((title, index) => article(title, index)), { now });
  const economy = edition.categories.find(category => category.id === 'oikonomia');
  const [first, second, third, lead] = economy.stories;
  assert.ok(!economy.digest.includes(lead.id));
  const confirmedFact = 'Η επένδυση θα γίνει σε δύο φάσεις και θα ξεκινήσει το ερχόμενο καλοκαίρι.';
  let calls = 0;
  const transport = async (_url, request) => {
    calls++;
    const body = JSON.parse(request.body);
    const properties = body.generationConfig.responseJsonSchema.properties;
    const input = JSON.parse(body.contents[0].parts[0].text);
    if ('groups' in properties) {
      return geminiReply({ groups: [], highlights: [{ categoryId: 'oikonomia', storyIds: [lead.id, lead.id, 'unknown'] }] });
    }
    if ('stories' in properties) {
      assert.deepEqual(input.highlights, [lead.id, first.id, second.id]);
      assert.equal(input.stories.find(story => story.id === lead.id).coverage[0].articleText, confirmedFact);
      assert.equal(input.stories.find(story => story.id === third.id).coverage[0].articleText, undefined);
      return geminiReply({
        paragraphs: [confirmedFact],
        stories: input.stories.map(({ id }) => ({ id, headline: '', summary: confirmedFact })),
      });
    }
    assert.equal(input[0].topics.length, 1);
    assert.equal(input[0].topics[0].title, lead.title);
    assert.equal(input[0].topics[0].coverage[0].articleText, confirmedFact);
    return geminiReply({ paragraphs: [{ categoryId: 'oikonomia', text: confirmedFact }] });
  };
  const readArticles = async (categories, materials) => {
    assert.equal(calls, 1);
    assert.deepEqual(categories[0].digest, [lead.id, first.id, second.id]);
    materials.get(lead.id)[0].articleText = confirmedFact;
    return 1;
  };
  await addAiSummaries(edition, evidence, { apiKey: 'fixture', provider: 'gemini', transport, readArticles, ...geminiClock() });
  assert.equal(calls, 3);
  assert.equal(edition.digest[0].storyId, lead.id);
  assert.equal(lead.snippet, confirmedFact);
  assert.equal(edition.summaryMode, 'ai');
  assert.ok(!JSON.stringify(edition).includes('"articleText"'));
});

test('Gemini: preserves section paragraphs and orders general paragraphs by category', async () => {
  const items = deadlineTitles.map((title, index) => article(title, index));
  items.push({ ...article('Ανακοινώθηκε η ημερομηνία πληρωμής συντάξεων', 5), description: 'Οι συντάξεις θα καταβληθούν πριν από τις γιορτές.' });
  items.push({ ...article('Παρουσιάστηκε νέα έκθεση για την κλιματική αλλαγή', 6, 'tech'), description: 'Η έκθεση συγκεντρώνει νέα στοιχεία για τις κλιματικές επιπτώσεις.' });
  const { edition, evidence } = makeEdition(items, { now });
  const urls = [];
  const economyParagraphs = [
    'Η προθεσμία για αιτήσεις στο επίδομα παιδιού λήγει σήμερα.',
    'Στο μεταξύ, ανακοινώθηκε η ημερομηνία πληρωμής των συντάξεων.',
  ];
  const technologyParagraph = 'Στην επιστήμη, παρουσιάστηκε νέα έκθεση για την κλιματική αλλαγή.';
  const economyParagraph = 'Στην οικονομία, λήγει η προθεσμία υποβολής αιτήσεων για το επίδομα παιδιού.';
  const transport = async (url, request) => {
    urls.push(url);
    assert.equal(request.headers['x-goog-api-key'], 'free-key');
    assert.ok(!url.includes('free-key'));
    const body = JSON.parse(request.body);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    const properties = body.generationConfig.responseJsonSchema.properties;
    assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'low');
    const input = JSON.parse(body.contents[0].parts[0].text);
    if ('groups' in properties) return geminiReply({ groups: [] });
    assert.match(body.systemInstruction.parts[0].text, /συνδετικές φράσεις/i);
    if ('sections' in properties) {
      assert.deepEqual(input.sections.map(section => section.categoryId), ['oikonomia', 'tech']);
      return geminiReply({
        sections: input.sections.reverse().map(section => ({
          categoryId: section.categoryId,
          paragraphs: section.categoryId === 'oikonomia' ? economyParagraphs : [technologyParagraph],
          stories: section.stories.map(({ id, title }) => ({ id, headline: '', summary: `Η σχετική ενημέρωση καλύπτει το θέμα «${title}».` })),
        })),
      });
    }
    assert.equal(properties.paragraphs.type, 'array');
    assert.deepEqual(input.map(section => section.categoryId), ['oikonomia', 'tech']);
    return geminiReply({ paragraphs: [
      { categoryId: 'tech', text: technologyParagraph },
      { categoryId: 'oikonomia', text: economyParagraph },
      { categoryId: 'oikonomia', text: 'Δεύτερη παράγραφος για τον ίδιο τομέα.' },
      { categoryId: 'unknown', text: 'Παράγραφος που δεν ανήκει σε τομέα της έκδοσης.' },
    ] });
  };

  await addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'free-key', transport, ...geminiClock() });
  assert.ok(urls.every(url => url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent')));
  assert.equal(edition.summaryMode, 'ai');
  const economy = edition.categories.find(category => category.id === 'oikonomia');
  assert.deepEqual(economy.overviewParagraphs, economyParagraphs);
  assert.deepEqual(edition.overviewParagraphs, [
    { categoryId: 'oikonomia', text: economyParagraph },
    { categoryId: 'tech', text: technologyParagraph },
  ]);
});

test('Gemini: a confirmed quota rejection allows the RSS fallback and stops later AI requests', async () => {
  const { edition, evidence } = makeEdition([article(deadlineTitles[0], 0)], { now });
  let calls = 0;
  const transport = async () => { calls += 1; return new Response('quota', { status: 429 }); };
  const failure = await addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'free-key', transport, retryDelay: 1, ...geminiClock() });
  assert.equal(failure.status, 429);
  assert.equal(failure.afterOutage, false);
  assert.equal(edition.summaryMode, 'rss');
  assert.equal(calls, 3);
  const [story] = edition.categories.find(category => category.id === 'oikonomia').stories;
  assert.match(story.snippet, /Η πλατφόρμα Α21 θα δέχεται αιτήσεις/);
  assert.equal(story.sources.length, 1);
});

test('Gemini: an outage stops further stages and is not reported as a quota rejection', async () => {
  const { edition, evidence } = makeEdition([article(deadlineTitles[0], 0)], { now });
  for (const fallbackStatus of [503, 429]) {
    const calls = [];
    const transport = async url => {
      calls.push(url);
      return new Response(null, { status: calls.length === 1 ? 503 : fallbackStatus });
    };
    const failure = await addAiSummaries(edition, evidence, {
      provider: 'gemini', apiKey: 'fixture', transport, retryDelay: 1, ...geminiClock(),
    });
    assert.equal(failure.status, fallbackStatus);
    assert.equal(failure.afterOutage, true);
    assert.equal(edition.summaryMode, 'rss');
    assert.deepEqual(calls.map(url => url.split('/').at(-1).split(':')[0]), [
      'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite',
    ]);
  }
});

test('Gemini: keeps the general article and completed sections when later sections exhaust the quota', async () => {
  const { edition, evidence } = makeEdition([
    article(deadlineTitles[0], 0),
    { ...article('Παρουσιάστηκε νέα έκθεση για την κλιματική αλλαγή', 1, 'tech'), description: 'Η έκθεση συγκεντρώνει νέα στοιχεία για τις κλιματικές επιπτώσεις.' },
    { ...article('Ξεκίνησαν οι έλεγχοι στην οδική κυκλοφορία', 2, 'ellada'), description: 'Οι έλεγχοι διενεργούνται στην εθνική οδό.' },
  ], { now });
  const transport = async (_url, request) => {
    const body = JSON.parse(request.body);
    const input = JSON.parse(body.contents[0].parts[0].text);
    if ('groups' in body.generationConfig.responseJsonSchema.properties) return geminiReply({ groups: [] });
    if (input.sections) {
      const economy = input.sections.find(section => section.categoryId === 'oikonomia');
      return geminiReply({ sections: [{
        categoryId: economy.categoryId,
        paragraphs: ['Στην Οικονομία, λήγει η προθεσμία για το επίδομα παιδιού.'],
        stories: [{ id: economy.stories[0].id, headline: '', summary: 'Οι αιτήσεις για το επίδομα παιδιού ολοκληρώνονται σήμερα.' }],
      }] });
    }
    if (Array.isArray(input)) return geminiReply({ paragraphs: input.map(({ categoryId }) => ({
      categoryId, text: `Η γενική σύνοψη περιλαμβάνει τις εξελίξεις της ενότητας ${categoryId}.`,
    })) });
    assert.equal(input.categoryId, 'tech');
    return new Response('quota', { status: 429 });
  };
  await addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'fixture', transport, retryDelay: 1, ...geminiClock() });
  assert.equal(edition.summaryMode, 'mixed');
  const economy = edition.categories.find(category => category.id === 'oikonomia');
  const science = edition.categories.find(category => category.id === 'tech');
  assert.deepEqual(edition.overviewParagraphs.map(({ categoryId }) => categoryId), ['ellada', 'oikonomia', 'tech']);
  assert.match(economy.stories[0].snippet, /ολοκληρώνονται σήμερα/);
  assert.match(science.stories[0].snippet, /συγκεντρώνει νέα στοιχεία/);
});

test('Gemini: a truncated reply is rejected instead of published', async () => {
  const { edition, evidence } = makeEdition([article(deadlineTitles[0], 0)], { now });
  const transport = async () => geminiReply({ paragraphs: ['Κομμένη απάντηση που δεν πρέπει να δημοσιευτεί.'] }, 'MAX_TOKENS');
  await addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'free-key', transport, ...geminiClock() });
  assert.equal(edition.summaryMode, 'rss');
  assert.deepEqual(edition.overviewParagraphs, []);
});

test('the Thessaloniki feeds route local coverage without misclassifying sports or world news', () => {
  const radio = FEEDS.find(feed => feed.name === 'Ράδιο Θεσσαλονίκη');
  const thestival = FEEDS.find(feed => feed.name === 'Thestival');
  const rss = (title, url, category) => `<rss><channel><item><title>${title}</title><link>${url}</link><pubDate>Fri, 04 Dec 2026 07:30:00 GMT</pubDate><description>Ένα απόσπασμα το οποίο χρησιμοποιείται ως υλικό για τη σύνοψη.</description><category>${category}</category></item></channel></rss>`;
  const radioLocal = parseFeed(rss('Βραδινές εργασίες στην Περιφερειακή Οδό Θεσσαλονίκης', 'https://www.rthess.gr/ellada/odika-erga/', 'Ελλάδα'), radio, now)[0];
  const thestivalLocal = parseFeed(rss('Κυκλοφοριακές ρυθμίσεις στην Περιφερειακή Οδό Θεσσαλονίκης', 'https://www.thestival.gr/eidiseis/koinonia/rythmiseis/', 'Κοινωνία'), thestival, now)[0];
  const sports = parseFeed(rss('Δοκιμάζεται ο ΠΑΟΚ στη Θεσσαλονίκη', 'https://www.rthess.gr/athlitika/agones/', 'Αθλητικά'), radio, now)[0];
  const world = parseFeed(rss('Νέα απόφαση της Επιτροπής στην Ευρώπη', 'https://www.thestival.gr/eidiseis/diethni/apofasi/', 'Διεθνή'), thestival, now)[0];
  assert.deepEqual([radioLocal, thestivalLocal, sports, world].map(item => item.category), ['thessaloniki', 'thessaloniki', 'athlitika', 'kosmos']);
  const { edition, evidence } = makeEdition([radioLocal, thestivalLocal], { now });
  const local = edition.categories.find(category => category.id === 'thessaloniki');
  assert.ok(edition.digest.some(({ categoryId }) => categoryId === 'thessaloniki'));
  assert.equal(local.stories.length, 1);
  assert.deepEqual(local.stories[0].sources.map(source => source.name), ['Ράδιο Θεσσαλονίκη', 'Thestival']);
  assert.equal(local.stories[0].snippet, '');
  assert.notEqual(local.stories[0].title, radioLocal.title);
  assert.equal(evidence.get(local.stories[0].id).length, 2);
});

test('new Thessaloniki feeds filter regional and national items and keep official notices', () => {
  const { feeds, links } = sourceConfig();
  const rss = (title, url, category = '') => `<rss><channel><item><title>${title}</title><link>${url}</link><pubDate>Fri, 04 Dec 2026 07:30:00 GMT</pubDate><category>${category}</category></item></channel></rss>`;
  const read = (name, title, url, category) => parseFeed(rss(title, url, category), feeds.find(feed => feed.name === name), now);

  assert.equal(read('Μακεδονία', 'Ανοίγει ο Αστερόκοσμος στη ΔΕΘ', 'https://www.emakedonia.gr/asterokosmos')[0].category, 'thessaloniki');
  assert.equal(read('Voria', 'Νέα έργα επισκευής δικτύων στην Καλαμαριά', 'https://www.voria.gr/article/diktya')[0].category, 'thessaloniki');
  assert.deepEqual(read('Voria', 'Ξεκίνησαν οι εργασίες στο κέντρο της Δράμας', 'https://www.voria.gr/article/erga'), []);
  assert.equal(read('Τύπος Θεσσαλονίκης', 'Διακόπτεται η κυκλοφορία από αύριο', 'https://www.typosthes.gr/thessaloniki/rythmiseis')[0].category, 'thessaloniki');
  assert.equal(read('iefimerida', 'Ξεκινούν τα έργα για τις νέες στάσεις', 'https://www.iefimerida.gr/ellada/erga', 'Θεσσαλονίκη')[0].category, 'thessaloniki');
  assert.deepEqual(read('iefimerida', 'Συνεχίζονται οι εργασίες στον Βόλο', 'https://www.iefimerida.gr/ellada/volos', 'Ελλάδα'), []);
  assert.equal(read('Δήμος Θεσσαλονίκης', 'Αλλάζουν οι ώρες λειτουργίας αύριο', 'https://thessaloniki.gr/anakoinosi')[0].category, 'thessaloniki');
  assert.equal(read('Μετρό Θεσσαλονίκης', 'Προσωρινή τροποποίηση δρομολογίων', 'https://www.thessmetro.gr/2026/12/04/anakoinosi')[0].originalOnly, true);
  assert.equal(read('ΕΡΤ News', 'Ξεκίνησαν οι εργασίες στο οδικό δίκτυο', 'https://www.ertnews.gr/eidiseis/ellada/odiko-diktyo')[0].category, 'thessaloniki');

  const localLinks = links.filter(link => link.section === 'thessaloniki');
  assert.deepEqual(localLinks.filter(link => !link.practical).map(link => link.name), ['Karfitsa', 'TV100', 'ΕΡΤ3']);
  assert.deepEqual(localLinks.filter(link => link.practical).map(link => link.name), ['Δήμος Θεσσαλονίκης', 'ΟΑΣΘ', 'Μετρό Θεσσαλονίκης']);
});

test('Gemini: replaces the source-only fallback with original local copy', async () => {
  const localArticle = { ...article('Βραδινές εργασίες στην Περιφερειακή Οδό Θεσσαλονίκης', 0, 'thessaloniki'), originalOnly: true };
  const { edition, evidence } = makeEdition([localArticle], { now });
  const transport = async (_url, request) => {
    const body = JSON.parse(request.body);
    const input = JSON.parse(body.contents[0].parts[0].text);
    return geminiReply(input.stories ? {
      paragraphs: ['Στη Θεσσαλονίκη προγραμματίστηκαν νυχτερινές εργασίες στον Περιφερειακό.'],
      stories: [{ id: input.stories[0].id, headline: 'Νυχτερινές παρεμβάσεις στον Περιφερειακό', summary: 'Εργασίες στον Περιφερειακό της πόλης έχουν προγραμματιστεί για τη νύχτα.' }],
    } : {
      paragraphs: [{ categoryId: 'thessaloniki', text: 'Στη Θεσσαλονίκη προγραμματίστηκαν νυχτερινές εργασίες στον Περιφερειακό.' }],
    });
  };
  await addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'fixture', transport, ...geminiClock() });
  const [story] = edition.categories.find(category => category.id === 'thessaloniki').stories;
  assert.equal(edition.summaryMode, 'ai');
  assert.equal(story.title, 'Νυχτερινές παρεμβάσεις στον Περιφερειακό');
  assert.equal(story.sources[0].url, localArticle.source.url);
});

const editionTitles = [
  'Ξεκίνησαν οι κυκλοφοριακοί έλεγχοι στην εθνική οδό',
  'Νέα έργα στις γειτονιές της Θεσσαλονίκης',
  'Το υπουργικό συμβούλιο συνεδριάζει την Παρασκευή',
  'Εκλογική αναμέτρηση διεξάγεται στην Πορτογαλία',
  'Ανακοινώθηκε η προθεσμία για το επίδομα θέρμανσης',
  'Νέα μελέτη για τα ακραία καιρικά φαινόμενα',
  'Η διαδικασία εγγραφής στα δημόσια σχολεία',
  'Έκθεση κεραμικής ανοίγει στο αρχαιολογικό μουσείο',
  'Η εθνική ομάδα προκρίθηκε στα προημιτελικά',
];

function geminiEditionFixture(failedAttempts, failureStatus = 503) {
  const items = CATEGORIES.map(({ id }, index) => ({
    ...article(editionTitles[index], index, id), description: `Το ρεπορτάζ δίνει πληροφορίες για το θέμα «${editionTitles[index]}».`,
  }));
  const { edition, evidence } = makeEdition(items, { now });
  const time = geminiClock();
  const calls = [];
  const transport = async (url, request) => {
    const body = JSON.parse(request.body);
    const input = JSON.parse(body.contents[0].parts[0].text);
    const schema = body.generationConfig.responseJsonSchema.properties;
    const type = Array.isArray(input) && 'paragraphs' in schema ? 'general' : Object.keys(schema)[0];
    calls.push({ time: time.clock(), type, size: input.sections?.length ?? 0, model: url.split('/').at(-1).split(':')[0] });
    if (failedAttempts.includes(calls.length)) return new Response(null, { status: failureStatus });
    const summarize = (section) => ({
      categoryId: section.categoryId,
      paragraphs: [`Η ενότητα ${section.category} καλύπτει τη βασική εξέλιξη του τομέα.`],
      stories: section.stories.map(({ id, title }) => ({ id, headline: '', summary: `Σύμφωνα με την ενημέρωση, το θέμα είναι «${title}».` })),
    });
    if ('groups' in schema) return geminiReply({ groups: [] });
    if ('sections' in schema) return geminiReply({ sections: input.sections.map(summarize) });
    if ('stories' in schema) return geminiReply(summarize(input));
    return geminiReply({ paragraphs: input.map(section => ({ categoryId: section.categoryId, text: `Στη γενική σύνοψη περιλαμβάνεται ο τομέας ${section.category}.` })) });
  };
  return { edition, calls, run: () => addAiSummaries(edition, evidence, { provider: 'gemini', apiKey: 'fixture', transport, ...time }) };
}

test('Gemini: a nine-section edition needs seven requests at no more than three per minute', async () => {
  const { edition, calls, run } = geminiEditionFixture([]);
  await run();
  assert.equal(edition.summaryMode, 'ai');
  assert.equal(edition.overviewParagraphs.length, CATEGORIES.length);
  assert.deepEqual(calls.map(call => call.type), ['groups', 'general', 'sections', 'sections', 'sections', 'sections', 'paragraphs']);
  assert.deepEqual(calls.filter(call => call.size).map(call => call.size), [2, 2, 2, 2]);
  assert.deepEqual(calls.map(call => call.time), [0, 21_000, 42_000, 63_000, 84_000, 105_000, 126_000]);
});

test('Gemini: retries share the request pace and never exceed nine attempts per edition', async () => {
  const { edition, calls, run } = geminiEditionFixture([1, 2, 4], 429);
  await run();
  assert.equal(calls.length, 9);
  assert.ok(calls.every(call => call.model === 'gemini-4-hydrogen'));
  assert.ok(calls.every((call, index) => index === 0 || call.time - calls[index - 1].time >= 21_000));
  assert.equal(edition.overviewParagraphs.length, CATEGORIES.length);
  assert.equal(edition.summaryMode, 'mixed');
  assert.equal(edition.categories.filter(category => category.overviewParagraphs?.length === 1).length, 8);
});

test('Gemini: an unavailable general summary can render from AI-written section paragraphs', async () => {
  const { edition, calls, run } = geminiEditionFixture([2, 3]);
  await run();
  assert.equal(edition.summaryMode, 'mixed');
  assert.deepEqual(edition.overviewParagraphs, []);
  assert.equal(calls[2].model, 'gemini-3.5-flash-lite');
  assert.equal(calls.length, 8);
  const paragraphs = generalParagraphs(edition.categories, edition);
  assert.equal(paragraphs.length, CATEGORIES.length);
  assert.ok(paragraphs.every(paragraph => /καλύπτει τη βασική εξέλιξη/.test(
    typeof paragraph === 'string' ? paragraph : paragraph.continuation,
  )));
});

test('the homepage shows one article and three headlines per category, with separate section and story routes', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
    .replace(/import[^\n]*edition-copy\.js";/, '');
  const categories = CATEGORIES.map(({ id, name }) => {
    const stories = Array.from({ length: 4 }, (_, index) => ({
      id: `thema-${id}-${index}`, title: `Είδηση ${index + 1} για ${name}`,
      snippet: `Οι συντάκτες παρουσιάζουν την εξέλιξη ${index + 1} για ${name}.`,
      sources: [{ name: 'Πηγή', url: 'https://news.example/article' }],
    }));
    return { id, name, stories, digest: stories.slice(0, 3).map(story => story.id) };
  });
  const edition = {
    updated: new Date(now).toISOString(),
    categories,
    subscribeUrl: 'https://forms.example/synopsi',
    overviewParagraphs: [
      { categoryId: 'ellada', text: 'Η πρώτη παράγραφος γράφτηκε για την αρχική.' },
      { categoryId: 'politiki', text: 'Παράλληλα, την Παρασκευή συνεδριάζει η επιτροπή.' },
      { categoryId: 'kosmos', text: 'Στα διεθνή νέα, πέντε εργαζόμενοι νοσηλεύονται μετά το συμβάν.' },
      { categoryId: 'oikonomia', text: 'Όσον αφορά την οικονομία, οι πληρωμές ξεκινούν σήμερα.' },
      { categoryId: 'tech', text: 'Νέα Υόρκη και Βοστώνη φιλοξενούν το συνέδριο τεχνολογίας.' },
    ],
  };
  const nodes = { '#main': {}, '#nav': {}, '#dateline': {}, '#newsletter-signup': { hidden: true }, '#page-title': { focus() {} } };
  let scrolledStory;
  const story = { scrollIntoView: () => { scrolledStory = true; }, focus() {} };
  const document = {
    title: 'Η Σύνοψη', querySelector: key => nodes[key], querySelectorAll: () => [],
    getElementById: id => id === 'edition-data' ? { textContent: JSON.stringify(edition) } : story,
  };
  const location = { hash: '' };
  const listeners = {};
  await runInNewContext(script, {
    generalParagraphs, sectionParagraphs, topStories,
    document, location, window: { scrollTo() {} }, addEventListener: (event, fn) => { listeners[event] = fn; },
  });
  const home = nodes['#main'].innerHTML;
  assert.deepEqual(nodes['#newsletter-signup'], { hidden: false, href: edition.subscribeUrl });
  const bulletin = home.match(/<article class="overview"[\s\S]*?<\/article>/)[0];
  assert.equal((bulletin.match(/class="overview-text"/g) ?? []).length, 9);
  assert.match(bulletin, /Η πρώτη παράγραφος γράφτηκε για την αρχική/);
  assert.equal((bulletin.match(/<strong>/g) ?? []).length, 8);
  assert.match(bulletin, /<strong>Στη Θεσσαλονίκη<\/strong>, οι συντάκτες/);
  assert.match(bulletin, /<strong>Στην πολιτική επικαιρότητα<\/strong>, την Παρασκευή συνεδριάζει η επιτροπή\./);
  assert.match(bulletin, /<strong>Στα διεθνή νέα<\/strong>, πέντε εργαζόμενοι νοσηλεύονται/);
  assert.match(bulletin, /<strong>Όσον αφορά την οικονομία<\/strong>, οι πληρωμές ξεκινούν σήμερα\./);
  assert.equal((bulletin.match(/Όσον αφορά την οικονομία/g) ?? []).length, 1);
  assert.match(bulletin, /<strong>Στην τεχνολογία και την επιστήμη<\/strong>, Νέα Υόρκη/);
  assert.doesNotMatch(bulletin, /<ul|class="topic-link"/);
  const cards = home.match(/<section class="highlights-card">[\s\S]*?<\/section>/g);
  assert.equal(cards.length, 9);
  assert.ok(cards.every(card => (card.match(/class="topic-link"/g) ?? []).length === 3));
  assert.doesNotMatch(nodes['#nav'].innerHTML, /#geniki/);

  location.hash = '#thessaloniki';
  listeners.hashchange();
  const section = nodes['#main'].innerHTML;
  assert.equal(document.title, 'Θεσσαλονίκη — Η Σύνοψη');
  assert.equal((section.match(/class="overview-text"/g) ?? []).length, 3);
  assert.doesNotMatch(section, /<strong>/);
  assert.equal((section.match(/class="s"/g) ?? []).length, 4);
  assert.match(section, /https:\/\/news.example\/article/);
  assert.doesNotMatch(section, /class="highlights-card"/);

  location.hash = '#thema-oikonomia-0';
  listeners.hashchange();
  assert.equal(document.title, 'Οικονομία — Η Σύνοψη');
  assert.equal(scrolledStory, true);
  location.hash = '#geniki';
  listeners.hashchange();
  assert.equal(nodes['#main'].innerHTML, home);
});
