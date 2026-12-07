import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const athensClock = new Intl.DateTimeFormat('en', {
  timeZone: 'Europe/Athens',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

function editionSlot(time) {
  const { year, month, day, hour } = Object.fromEntries(
    athensClock.formatToParts(time).map(({ type, value }) => [type, Number(value)]),
  );
  // The evening slot continues past midnight until the next morning slot.
  const editionDay = new Date(Date.UTC(year, month - 1, day - Number(hour < 8)));
  return `${editionDay.toISOString().slice(0, 10)} ${hour >= 8 && hour < 18 ? '08:00' : '18:00'}`;
}

export function needsScheduledEdition(previous, now = Date.now()) {
  const updated = Date.parse(previous?.updated);
  return !Number.isFinite(updated) || updated > now || editionSlot(updated) !== editionSlot(now);
}

export function canUseScheduledAi(event, previousEditions, now = Date.now()) {
  return event === 'schedule' && previousEditions.every(edition => needsScheduledEdition(edition, now));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let previous;
  try {
    previous = JSON.parse(readFileSync(0, 'utf8'));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const needed = needsScheduledEdition(previous);
  console.log(`needed=${needed}`);
  if (!needed) console.error('The current edition slot has already been published.');
}
