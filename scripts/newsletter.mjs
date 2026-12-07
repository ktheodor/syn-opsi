import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { generalParagraphs } from '../public/edition-copy.js';

const brevoEndpoint = 'https://api.brevo.com/v3';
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
  const summary = generalParagraphs(edition.categories, edition).map(paragraph => {
    const text = typeof paragraph === 'string' ? escape(paragraph)
      : `<strong>${escape(paragraph.lead)}</strong>${escape(paragraph.continuation)}`;
    return `<p style="margin:0 0 16px">${text}</p>`;
  }).join('') || '<p>Χωρίς κείμενο σύνοψης στην έκδοση.</p>';

  const htmlContent = `<!doctype html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Η Σύνοψη</title></head>
<body style="margin:0;background:#f4f6f7;color:#15232c;font-family:Arial,sans-serif;font-size:16px;line-height:1.55">
  <div style="max-width:620px;margin:auto;padding:28px 20px;background:#fff">
    <h1 style="font-family:Georgia,serif;margin:0 0 4px">Η Σύνοψη</h1>
    <p style="margin:0 0 20px;color:#4a5861">${escape(date)}</p>
    <h2 style="font-family:Georgia,serif;margin:0 0 12px">Γενική σύνοψη</h2>
    ${summary}
    <p><a style="display:inline-block;background:#124f80;color:#fff;text-decoration:none;padding:10px 16px;border-radius:4px" href="${escape(site)}">Περισσότερα στη σελίδα</a></p>
    <p style="margin:24px 0 0;border-top:1px solid #d5dadf;padding-top:12px;font-size:14px"><a style="color:#124f80" href="{{ unsubscribe }}">Απεγγραφή</a></p>
  </div>
</body></html>`;
  return { subject: `Η Σύνοψη · ${date}`, htmlContent };
}

function brevoRequest(transport, apiKey, method, path, body) {
  return transport(`${brevoEndpoint}${path}`, {
    method,
    headers: { 'api-key': apiKey.trim(), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
}

export async function syncWelcomeTemplate(edition, { apiKey, website, templateId, transport = fetch }) {
  const id = Number(templateId);
  if (!apiKey?.trim() || !Number.isSafeInteger(id) || id < 1) {
    throw new Error('Configure BREVO_API_KEY and BREVO_WELCOME_TEMPLATE_ID to sync the welcome template.');
  }
  const { subject, htmlContent } = renderNewsletter(edition, website);
  const updated = await brevoRequest(transport, apiKey, 'PUT', `/smtp/templates/${id}`, {
    subject: `Η εγγραφή σου επιβεβαιώθηκε · ${subject}`, htmlContent,
  });
  if (!updated.ok) throw new Error(`Brevo welcome template ${id} could not be updated (HTTP ${updated.status}).`);
}

export async function sendNewsletter(edition, { apiKey, website, sender, listId, templateId, transport = fetch }) {
  const recipients = Number(listId);
  if (!apiKey?.trim() || !Number.isSafeInteger(recipients) || recipients < 1) {
    throw new Error('Configure BREVO_API_KEY and BREVO_LIST_ID before enabling auto-send.');
  }
  const { subject, htmlContent } = renderNewsletter(edition, website);
  let senderDetails = { name: 'Η Σύνοψη', email: sender?.trim() };
  if (!senderDetails.email) {
    const id = Number(templateId);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new Error('Configure BREVO_WELCOME_TEMPLATE_ID or BREVO_SENDER_EMAIL to select a sender.');
    }
    const template = await brevoRequest(transport, apiKey, 'GET', `/smtp/templates/${id}`);
    if (!template.ok) throw new Error(`Brevo welcome template ${id} could not be read (HTTP ${template.status}).`);
    const { sender: templateSender } = await template.json();
    const senderId = Number(templateSender?.id);
    if (Number.isSafeInteger(senderId) && senderId > 0) {
      senderDetails = { name: senderDetails.name, id: senderId };
    } else {
      senderDetails.email = templateSender?.email;
    }
  }
  if (!senderDetails.id && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderDetails.email ?? '')) {
    throw new Error('Configure a verified Brevo sender on the welcome template or via BREVO_SENDER_EMAIL.');
  }
  const draft = await brevoRequest(transport, apiKey, 'POST', '/emailCampaigns', {
    name: `Synopsi ${edition.updated}`,
    sender: senderDetails,
    recipients: { listIds: [recipients] },
    subject,
    htmlContent,
  });
  if (!draft.ok) throw new Error(`Brevo campaign creation failed (HTTP ${draft.status}).`);

  const { id } = await draft.json();
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Brevo did not return a valid campaign ID.');
  const sent = await brevoRequest(transport, apiKey, 'POST', `/emailCampaigns/${id}/sendNow`);
  if (!sent.ok) throw new Error(`Brevo campaign ${id} could not be sent (HTTP ${sent.status}).`);
  return id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.SYNOPSI_NEWSLETTER_ENABLED !== 'true') {
    throw new Error('Newsletter auto-send is disabled.');
  }
  const edition = JSON.parse(await readFile(new URL('../public/news.json', import.meta.url), 'utf8'));
  const options = {
    apiKey: process.env.BREVO_API_KEY,
    website: process.env.SYNOPSI_SITE_URL,
    sender: process.env.BREVO_SENDER_EMAIL,
    listId: process.env.BREVO_LIST_ID,
    templateId: process.env.BREVO_WELCOME_TEMPLATE_ID,
  };
  const [campaign, welcome] = await Promise.allSettled([
    sendNewsletter(edition, options),
    options.templateId && syncWelcomeTemplate(edition, options),
  ]);
  if (campaign.status === 'fulfilled') console.log(`Newsletter campaign ${campaign.value} queued in Brevo.`);
  else throw campaign.reason;
  if (welcome.status === 'rejected') throw welcome.reason;
  if (options.templateId) console.log('The welcome template was updated.');
}
