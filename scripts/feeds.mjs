export const CATEGORIES = [
  { id: 'ellada', name: 'Ελλάδα', labels: ['ellada', 'greece', 'society', 'koinonia', 'weather', 'astynomika', 'dikastika', 'autodioikisi', 'draseis-polis', 'ελλαδα', 'κοινωνια', 'καιρος', 'ερτ3'] },
  { id: 'thessaloniki', name: 'Θεσσαλονίκη', labels: ['thessaloniki', 'thessnews', 'θεσσαλονικη'] },
  { id: 'politiki', name: 'Πολιτική', labels: ['politiki', 'politics', 'politiki-arthra-apopseis', 'πολιτικη', 'πολιτικη γραμματεια', 'κομματα', 'αντιπολιτευση'] },
  { id: 'kosmos', name: 'Κόσμος', labels: ['kosmos', 'world', 'diethni', 'international', 'κοσμοσ', 'διεθνη', 'διεθνη νεα', 'ευρωπη'] },
  { id: 'oikonomia', name: 'Οικονομία', labels: ['oikonomia', 'economy', 'finance', 'financial', 'business', 'business-oikonomia', 'markets', 'money', 'οικονομια', 'οικονομια & αγορεσ', 'διεθνησ οικονομια', 'χρημα', 'αγορεσ', 'επιχειρησεισ', 'χρηματιστηριο'] },
  { id: 'tech', name: 'Τεχνολογία & Επιστήμη', labels: ['tech', 'techscience', 'technology', 'technologia', 'science', 'in-science', 'epistimi', 'epistimi-ygeia-technologia', 'tech & science', 'τεχνολογια', 'τεχνολογια & επιστημη', 'επιστημη & τεχνολογια', 'επιστημη', 'διαστημα'] },
  { id: 'paideia', name: 'Παιδεία', labels: ['paideia', 'education', 'ekpaideysi', 'ekpaideusi', 'ekpaidefsi', 'παιδεια', 'εκπαιδευση', 'σχολεια', 'πανελληνιεσ'] },
  { id: 'politismos', name: 'Πολιτισμός', labels: ['politismos', 'politismos-ekdiloseis', 'culture', 'arts', 'music', 'cinema', 'theater', 'theatre', 'tehnes', 'πολιτισμοσ', 'τεχνεσ', 'μουσικη', 'θεατρο', 'κινηματογραφοσ', 'βιβλιο'] },
  { id: 'athlitika', name: 'Αθλητικά', labels: ['athlitika', 'athlitismos', 'sports', 'αθλητικα', 'αθλητισμοσ', 'αθλητισμοσ & σπορ', 'σπορ', 'μπασκετ', 'ποδοσφαιρο'] },
];

const metroAnnouncements = 'https://www.thessmetro.gr/category/ανακοινώσεις/';

export const FEEDS = [
  { name: 'enikos', url: 'https://www.enikos.gr/feed/' },
  { name: 'Documento', url: 'https://www.documentonews.gr/feed/' },
  { name: 'Πρώτο Θέμα', url: 'https://www.protothema.gr/rss' },
  { name: 'CNN Greece', url: 'https://www.cnn.gr/eidhseis?format=feed&type=rss' },
  { name: 'ΕΡΤ News', url: 'https://www.ertnews.gr/tag/thessaloniki/feed/', category: 'thessaloniki' },
  { name: 'ΕΡΤ News', url: 'https://www.ertnews.gr/feed/' },
  { name: 'Η Καθημερινή', url: 'https://feeds.feedburner.com/kathimerini/DJpy', articleHost: 'kathimerini.gr' },
  { name: 'Τα Νέα', url: 'https://www.tanea.gr/feed/' },
  { name: 'Το Βήμα', url: 'https://www.tovima.gr/feed/' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/rssFeed' },
  { name: 'Η Εφημερίδα των Συντακτών', url: 'https://www.efsyn.gr/rss.xml' },
  { name: 'Αυγή', url: 'https://www.avgi.gr/rss.xml' },
  { name: 'Δημοκρατία', url: 'https://www.dimokratia.gr/feed/' },
  { name: 'Ελεύθερος Τύπος', url: 'https://eleftherostypos.gr/feed' },
  { name: 'Esos', url: 'https://www.esos.gr/rss.xml', category: 'paideia' },
  { name: 'Ράδιο Θεσσαλονίκη', url: 'https://www.rthess.gr/feed/', originalOnly: true },
  { name: 'Thestival', url: 'https://www.thestival.gr/eidiseis/feed/', originalOnly: true },
  { name: 'Μακεδονία', url: 'https://www.emakedonia.gr/feed', localOnly: true, originalOnly: true },
  { name: 'Voria', url: 'https://www.voria.gr/rss-feed', localOnly: true, originalOnly: true },
  { name: 'Τύπος Θεσσαλονίκης', url: 'https://www.typosthes.gr/rss.xml', localOnly: true, originalOnly: true },
  { name: 'iefimerida', url: 'https://www.iefimerida.gr/rss.xml', localOnly: true, originalOnly: true },
  { name: 'Δήμος Θεσσαλονίκης', url: 'https://thessaloniki.gr/feed/', category: 'thessaloniki', originalOnly: true },
  { name: 'Μετρό Θεσσαλονίκης', url: `${metroAnnouncements}feed/`, category: 'thessaloniki', originalOnly: true },
  { name: 'in.gr', url: 'https://www.in.gr/feed/' },
  { name: 'in.gr', url: 'https://www.in.gr/world/feed/', category: 'kosmos' },
  { name: 'in.gr', url: 'https://www.in.gr/sports/feed/', category: 'athlitika' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/finance/feed/', category: 'oikonomia' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/culture/feed/', category: 'politismos' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/techscience/feed/', category: 'tech' },
  { name: 'Newsbeast', url: 'https://www.newsbeast.gr/feed' },
];

const permissionedFeeds = [
  { key: 'alfavita', name: 'Alfavita', url: 'https://www.alfavita.gr/rss.xml', home: 'https://www.alfavita.gr/ekpaideysi', section: 'paideia' },
  { key: 'gazzetta', name: 'Gazzetta', url: 'https://www.gazzetta.gr/rss', home: 'https://www.gazzetta.gr/', category: 'athlitika', section: 'athlitika' },
  { key: 'newsgr', name: 'News.gr', url: 'https://www.news.gr/rss.ashx', home: 'https://www.news.gr/', section: 'geniki' },
];

const cityLinks = [
  { name: 'Karfitsa', url: 'https://www.karfitsa.gr/' },
  { name: 'TV100', url: 'https://www.tv100.gr/nea-thessalonikis' },
  { name: 'ΕΡΤ3', url: 'https://www.ert.gr/ert3/' },
  { name: 'Δήμος Θεσσαλονίκης', url: 'https://thessaloniki.gr/', practical: true },
  { name: 'ΟΑΣΘ', url: 'https://www.oasth.gr/deltia-typoy-all/', practical: true },
  { name: 'Μετρό Θεσσαλονίκης', url: metroAnnouncements, practical: true },
].map(link => ({ ...link, section: 'thessaloniki' }));

export function sourceConfig(allowed = '') {
  const permissions = new Set(allowed.split(',').map(key => key.trim().toLowerCase()));
  const privateFeeds = permissionedFeeds.filter(feed => permissions.has(feed.key));
  const links = permissionedFeeds.filter(feed => !permissions.has(feed.key))
    .map(({ name, home, section }) => ({ name, url: home, section }));
  return { feeds: [...FEEDS, ...privateFeeds], links: [...links, ...cityLinks] };
}

export const MAX_AGE_HOURS = 36;
export const ITEMS_PER_CATEGORY = 12;
