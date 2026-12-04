import { mkdir, writeFile } from "node:fs/promises";
import {
  CATEGORIES, ITEMS_PER_FEED, ITEMS_PER_CATEGORY, SNIPPET_MAX, MAX_AGE_HOURS,
} from "./feeds.mjs";

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&hellip;/g, "…").replace(/&laquo;/g, "«").replace(/&raquo;/g, "»");

const stripHtml = (s) => decode(decode(s)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : "";
};

function shorten(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,\s]+$/, "") + "…";
}

function parseFeed(xml, source) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.slice(0, ITEMS_PER_FEED).map((b) => {
    const title = stripHtml(tag(b, "title"));
    let link = stripHtml(tag(b, "link"));
    if (!link) link = (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || "";
    const desc = stripHtml(tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded"));
    const date = new Date(stripHtml(tag(b, "pubDate") || tag(b, "published") || tag(b, "updated")));
    return {
      title, link, source,
      snippet: shorten(desc.replace(title, "").trim(), SNIPPET_MAX),
      published: isNaN(date) ? null : date.toISOString(),
    };
  }).filter((i) => i.title && i.link);
}

async function fetchFeed({ source, url }) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": "GreekBriefBot/1.0 (news digest; links back to sources)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseFeed(await res.text(), source);
  } catch (e) {
    console.warn(`✗ ${source} (${url}): ${e.message}`);
    return [];
  }
}

// Ομαδοποίηση παρόμοιων τίτλων (Jaccard πάνω σε λέξεις)
const words = (t) => new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 3));
const similar = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  return inter / (a.size + b.size - inter || 1) >= 0.5;
};

function group(items) {
  const groups = [];
  for (const it of items) {
    const w = words(it.title);
    const g = groups.find((x) => similar(x.words, w));
    if (g) g.items.push(it); else groups.push({ words: w, items: [it] });
  }
  return groups.map((g) => {
    const lead = g.items[0];
    return {
      title: lead.title, snippet: lead.snippet, published: lead.published,
      sources: g.items.map((i) => ({ name: i.source, url: i.link })),
    };
  });
}

const cutoff = Date.now() - MAX_AGE_HOURS * 3600 * 1000;
const out = { updated: new Date().toISOString(), categories: [] };

for (const cat of CATEGORIES) {
  const all = (await Promise.all(cat.feeds.map(fetchFeed))).flat()
    .filter((i) => !i.published || new Date(i.published).getTime() >= cutoff)
    .sort((a, b) => new Date(b.published || 0) - new Date(a.published || 0));
  const stories = group(all)
    .sort((a, b) => b.sources.length - a.sources.length || new Date(b.published || 0) - new Date(a.published || 0))
    .slice(0, ITEMS_PER_CATEGORY);
  console.log(`✓ ${cat.name}: ${stories.length} θέματα`);
  out.categories.push({ id: cat.id, name: cat.name, stories });
}

// Αν όλα τα feeds απέτυχαν, δεν αντικαθιστούμε το υπάρχον news.json
if (!out.categories.some((c) => c.stories.length)) {
  console.warn("Κανένα feed δεν απάντησε· κρατάμε το προηγούμενο news.json");
  process.exit(0);
}
await mkdir("public", { recursive: true });
await writeFile("public/news.json", JSON.stringify(out, null, 1));
console.log("news.json έτοιμο");
