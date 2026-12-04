import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { addAiSummaries } from './ai.mjs';
import { sourceConfig } from './feeds.mjs';
import { collectArticles } from './rss.mjs';
import { makeEdition } from './stories.mjs';

const now = Date.now();
const { feeds, links } = sourceConfig(process.env.SYNOPSI_RSS_PERMISSIONS);
const { articles, failed, feedCount } = await collectArticles({ now, feeds });
const { edition, evidence } = makeEdition(articles, { now, failed, feedCount });

if (!edition.digest.length) throw new Error('Καμία πρόσφατη είδηση από τις ροές RSS. Η προηγούμενη έκδοση διατηρείται.');

edition.links = links;
// Προτεραιότητα στο Gemini (διαθέτει δωρεάν επίπεδο)· αλλιώς OpenAI· αλλιώς μόνο αποσπάσματα RSS.
const provider = process.env.GEMINI_API_KEY?.trim() ? 'gemini' : 'openai';
await addAiSummaries(edition, evidence, {
  provider,
  apiKey: provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY,
  model: provider === 'gemini' ? process.env.SYNOPSI_GEMINI_MODEL : process.env.SYNOPSI_OPENAI_MODEL,
  thinkingLevel: process.env.SYNOPSI_GEMINI_THINKING?.trim().toLowerCase() || undefined,
});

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

for (const category of edition.categories) console.log(`${category.name}: ${category.stories.length} θέματα`);
console.log(`Έκδοση ${edition.updated}: ${articles.length} άρθρα από ${feedCount - failed}/${feedCount} ροές.`);
console.log(`Σύνοψη: ${edition.summaryMode}.`);
