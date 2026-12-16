import { appendFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { addAiSummaries } from './ai.mjs';
import { readHighlightedArticles } from './article-text.mjs';
import { canUseScheduledAi } from './edition-slot.mjs';
import { sourceConfig } from './feeds.mjs';
import { httpsUrl } from './newsletter.mjs';
import { collectArticles } from './rss.mjs';
import { makeEdition } from './stories.mjs';

const now = Date.now();
const { feeds, links } = sourceConfig(process.env.SYNOPSI_RSS_PERMISSIONS);
const history = process.env.SYNOPSI_HISTORY_DIR;
const readPrevious = async () => {
  if (!history) return [];
  const names = (await readdir(history)).filter(name => name.endsWith('.json'));
  return Promise.all(names.map(async name => JSON.parse(await readFile(join(history, name), 'utf8'))));
};
const previousEditions = await readPrevious();
const useAi = canUseScheduledAi(process.env.GITHUB_EVENT_NAME, previousEditions, now);
if (process.env.GITHUB_EVENT_NAME === 'schedule' && !useAi) {
  console.log('Έχει ήδη δημοσιευτεί έκδοση για τον τρέχοντα κύκλο.');
  process.exit(0);
}
const { articles, failed, feedCount } = await collectArticles({ now, feeds });
const { edition, evidence } = makeEdition(articles, { now, failed, feedCount, previousEditions });

if (failed === feedCount) throw new Error('Οι ροές RSS είναι προσωρινά εκτός. Η προηγούμενη έκδοση διατηρείται.');
if (!edition.digest.length) {
  console.log('Καμία νέα είδηση τις τελευταίες 14 ώρες. Η προηγούμενη έκδοση διατηρείται.');
  process.exit(0);
}

edition.links = links;
const subscribeUrl = httpsUrl(process.env.SYNOPSI_SUBSCRIBE_URL);
if (subscribeUrl) edition.subscribeUrl = subscribeUrl;
// Στις προγραμματισμένες εκδόσεις χρησιμοποιείται το διαθέσιμο κλειδί AI.
const provider = process.env.GEMINI_API_KEY?.trim() ? 'gemini' : 'openai';
const apiKey = useAi ? (provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY) : undefined;
if (useAi && !apiKey?.trim()) throw new Error('Δεν έχει ρυθμιστεί κλειδί API για προγραμματισμένη σύνθεση.');

const aiFailure = await addAiSummaries(edition, evidence, {
  provider,
  apiKey,
  readArticles: readHighlightedArticles,
  model: provider === 'gemini' ? process.env.SYNOPSI_GEMINI_MODEL : process.env.SYNOPSI_OPENAI_MODEL,
  thinkingLevel: process.env.SYNOPSI_GEMINI_THINKING?.trim().toLowerCase() || undefined,
});

if (useAi && edition.summaryMode === 'rss' && (aiFailure?.status !== 429 || aiFailure.afterOutage)) {
  if ([401, 403, 404].includes(aiFailure?.status)) throw aiFailure;
  console.warn('::warning title=Αναβολή έκδοσης::Η σύνθεση AI δεν ήταν διαθέσιμη. Διατηρείται η προηγούμενη έκδοση μέχρι τον επόμενο προγραμματισμένο έλεγχο.');
  process.exit(0);
}

const publicDirectory = new URL('../public/', import.meta.url);
const pending = new URL(`news.${process.pid}.tmp`, publicDirectory);
const target = new URL('news.json', publicDirectory);
await mkdir(publicDirectory, { recursive: true });
try {
  await writeFile(pending, `${JSON.stringify(edition)}\n`, { flag: 'wx' });
  await rename(pending, target);
} finally {
  await rm(pending, { force: true });
}

if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'created=true\n');

for (const category of edition.categories) console.log(`${category.name}: ${category.stories.length} θέματα`);
console.log(`Έκδοση ${edition.updated}: ${articles.length} άρθρα από ${feedCount - failed}/${feedCount} ροές.`);
console.log(`Σύνοψη: ${edition.summaryMode}.`);
