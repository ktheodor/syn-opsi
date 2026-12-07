import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const campaignsEndpoint = 'https://api.brevo.com/v3/emailCampaigns';
const editionDate = new Intl.DateTimeFormat('el-GR', {
  timeZone: 'Europe/Athens', dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23',
});
const escape = text => String(text).replace(/[&<>"'{}]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '{': '&#123;', '}': '&#125;',
})[character]);

export function httpsUrl(value) {
  const url = URL.canParse(value) && new URL(value);
  return url && url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
}

export function renderNewsletter(edition, website) {
  const site = httpsUrl(website);
  if (!site) throw new Error('SYNOPSI_SITE_URL must be a public HTTPS URL.');

  const timestamp = new Date(edition.updated);
  const date = editionDate.format(timestamp);
  const overview = new Map((edition.overviewParagraphs ?? []).map(({ categoryId, text }) => [categoryId, text]));
  const highlights = edition.categories.map(category => {
    const topic = category.stories.find(story => story.id === category.digest?.[0]) ?? category.stories[0];
    const text = overview.get(category.id) || category.overviewParagraphs?.[0]
      || topic?.brief || topic?.snippet || (!topic?.needsHeadline && topic?.title);
    if (!text) return '';
    const link = new URL(site);
    link.hash = category.id;
    return `<p style="margin:0 0 16px"><strong><a style="color:#124f80" href="${escape(link.href)}">${escape(category.name)}</a></strong><br>${escape(text)}</p>`;
  }).join('');

  const htmlContent = `<!doctype html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Η Σύνοψη</title></head>
<body style="margin:0;background:#f4f6f7;color:#15232c;font-family:Arial,sans-serif;font-size:16px;line-height:1.55">
  <div style="max-width:620px;margin:auto;padding:28px 20px;background:#fff">
    <h1 style="font-family:Georgia,serif;margin:0 0 4px">Η Σύνοψη</h1>
    <p style="margin:0 0 20px;color:#4a5861">${escape(date)}</p>
    ${highlights}
    <p><a style="display:inline-block;background:#124f80;color:#fff;text-decoration:none;padding:10px 16px;border-radius:4px" href="${escape(site)}">Όλη η έκδοση</a></p>
    <p style="margin:24px 0 0;border-top:1px solid #d5dadf;padding-top:12px;font-size:14px"><a style="color:#124f80" href="{{ unsubscribe }}">Απεγγραφή</a></p>
  </div>
</body></html>`;
  return { subject: `Η Σύνοψη · ${date}`, htmlContent };
}

export async function sendNewsletter(edition, { apiKey, website, sender, listId, transport = fetch }) {
  const recipients = Number(listId);
  if (!apiKey?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender ?? '')
      || !Number.isSafeInteger(recipients) || recipients < 1) {
    throw new Error('Configure BREVO_API_KEY, BREVO_SENDER_EMAIL and BREVO_LIST_ID before enabling auto-send.');
  }
  const { subject, htmlContent } = renderNewsletter(edition, website);
  const headers = { 'api-key': apiKey.trim(), 'Content-Type': 'application/json' };
  const post = (url, body) => transport(url, {
    method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(20_000),
  });
  const draft = await post(campaignsEndpoint, JSON.stringify({
    name: `Synopsi ${edition.updated}`,
    sender: { name: 'Η Σύνοψη', email: sender },
    recipients: { listIds: [recipients] },
    subject,
    htmlContent,
  }));
  if (!draft.ok) throw new Error(`Brevo campaign creation failed (HTTP ${draft.status}).`);

  const { id } = await draft.json();
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Brevo did not return a valid campaign ID.');
  const sent = await post(`${campaignsEndpoint}/${id}/sendNow`);
  if (!sent.ok) throw new Error(`Brevo campaign ${id} could not be sent (HTTP ${sent.status}).`);
  return id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.SYNOPSI_NEWSLETTER_ENABLED !== 'true') {
    throw new Error('Newsletter auto-send is disabled.');
  }
  const edition = JSON.parse(await readFile(new URL('../public/news.json', import.meta.url), 'utf8'));
  const id = await sendNewsletter(edition, {
    apiKey: process.env.BREVO_API_KEY,
    website: process.env.SYNOPSI_SITE_URL,
    sender: process.env.BREVO_SENDER_EMAIL,
    listId: process.env.BREVO_LIST_ID,
  });
  console.log(`Newsletter campaign ${id} queued in Brevo.`);
}
