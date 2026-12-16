export const CATEGORIES = [
  { id: 'ellada', name: 'Ελλάδα', labels: ['ellada', 'greece', 'society', 'koinonia', 'koinwnia', 'weather', 'astynomika', 'dikastika', 'autodioikisi', 'draseis-polis', 'ελλαδα', 'κοινωνια', 'καιρος', 'ερτ3'] },
  { id: 'thessaloniki', name: 'Θεσσαλονίκη', labels: ['thessaloniki', 'thessnews', 'θεσσαλονικη'] },
  { id: 'politiki', name: 'Πολιτική', labels: ['politiki', 'politikh', 'politics', 'politiki-arthra-apopseis', 'πολιτικη', 'πολιτικη γραμματεια', 'κομματα', 'αντιπολιτευση'] },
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
  { name: 'Esos', url: 'https://www.esos.gr/rss.xml', category: 'paideia', articlePage: true },
  { name: 'Ράδιο Θεσσαλονίκη', url: 'https://www.rthess.gr/feed/', originalOnly: true, articlePage: true },
  { name: 'Thestival', url: 'https://www.thestival.gr/eidiseis/feed/', originalOnly: true, articlePage: true },
  { name: 'Μακεδονία', url: 'https://www.emakedonia.gr/feed', localOnly: true, originalOnly: true },
  { name: 'Voria', url: 'https://www.voria.gr/rss-feed', localOnly: true, originalOnly: true },
  { name: 'Τύπος Θεσσαλονίκης', url: 'https://www.typosthes.gr/rss.xml', localOnly: true, originalOnly: true },
  { name: 'iefimerida', url: 'https://www.iefimerida.gr/rss.xml', localOnly: true, originalOnly: true },
  { name: 'Δήμος Θεσσαλονίκης', url: 'https://thessaloniki.gr/feed/', category: 'thessaloniki', originalOnly: true },
  { name: 'Μετρό Θεσσαλονίκης', url: `${metroAnnouncements}feed/`, category: 'thessaloniki', originalOnly: true, articlePage: true },
  { name: 'in.gr', url: 'https://www.in.gr/feed/' },
  { name: 'in.gr', url: 'https://www.in.gr/world/feed/', category: 'kosmos' },
  { name: 'in.gr', url: 'https://www.in.gr/sports/feed/', category: 'athlitika' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/finance/feed/', category: 'oikonomia' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/culture/feed/', category: 'politismos' },
  { name: 'Ναυτεμπορική', url: 'https://www.naftemporiki.gr/techscience/feed/', category: 'tech' },
  { name: 'Newsbeast', url: 'https://www.newsbeast.gr/feed' },
  { name: 'HuffPost Greece', url: 'https://www.huffingtonpost.gr/feed/', originalOnly: true, articlePage: true },
  { name: 'TVXS', url: 'https://tvxs.gr/feed/', originalOnly: true, articlePage: true },
  { name: 'The Press Project', url: 'https://thepressproject.gr/feed/', originalOnly: true, articlePage: true },
  { name: 'Dnews', url: 'https://www.dnews.gr/eidhseis?format=feed', originalOnly: true, articlePage: true },
  { name: 'Έθνος', url: 'https://www.ethnos.gr/rss.xml', originalOnly: true },
  { name: 'The TOC', url: 'https://www.thetoc.gr/newsfeed/rss/', originalOnly: true },
  { name: 'Ημερησία', url: 'https://www.imerisia.gr/rss.xml', originalOnly: true },
  { name: 'Powergame', url: 'https://www.powergame.gr/feed/', originalOnly: true },
  { name: 'Αθήνα 9.84', url: 'https://athina984.gr/feed/', originalOnly: true, articlePage: true },
  { name: 'Ο Χρόνος Κομοτηνής', url: 'https://xronos.gr/rss.xml', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Agrinio24', url: 'https://agrinio24.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'AigialeiaPress', url: 'https://aigialeiapress.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Creta24', url: 'https://creta24.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Dete.gr', url: 'https://dete.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Aftodioikisi.gr', url: 'https://www.aftodioikisi.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Athlosnews', url: 'https://athlosnews.gr/feed/', category: 'athlitika', originalOnly: true, articlePage: true },
  { name: 'Lawnet', url: 'https://lawnet.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Dikastiko.gr', url: 'https://www.dikastiko.gr/feed/', category: 'ellada', originalOnly: true, articlePage: true },
  { name: 'Binding Hook', url: 'https://bindinghook.com/feed/', category: 'tech', originalOnly: true, articlePage: true },
  { name: 'Daily Security Review', url: 'https://dailysecurityreview.com/feed/', category: 'tech', originalOnly: true, articlePage: true },
];

const permissionedFeeds = [
  { key: 'alfavita', name: 'Alfavita', url: 'https://www.alfavita.gr/rss.xml', home: 'https://www.alfavita.gr/ekpaideysi', section: 'paideia' },
  { key: 'gazzetta', name: 'Gazzetta', url: 'https://www.gazzetta.gr/rss', home: 'https://www.gazzetta.gr/', category: 'athlitika', section: 'athlitika' },
  { key: 'newsgr', name: 'News.gr', url: 'https://www.news.gr/rss.ashx', home: 'https://www.news.gr/', section: 'geniki' },
  { key: 'bbc', name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', articleHost: 'bbc.co.uk', home: 'https://www.bbc.com/news', category: 'kosmos', section: 'kosmos', originalOnly: true },
  { key: 'capital', name: 'Capital.gr', url: 'https://www.capital.gr/api/tags/allfeed', home: 'https://www.capital.gr/', category: 'oikonomia', section: 'oikonomia', originalOnly: true },
  { key: 'mega', name: 'MEGA', url: 'https://www.megatv.com/feed/', home: 'https://www.megatv.com/news/', section: 'geniki', originalOnly: true },
  { key: 'skai', name: 'ΣΚΑΪ', url: 'https://www.skai.gr/feed.xml', home: 'https://www.skai.gr/news', section: 'geniki', originalOnly: true },
  { key: 'businessdaily', name: 'Business Daily', url: 'https://www.businessdaily.gr/rss.xml', home: 'https://www.businessdaily.gr/', section: 'oikonomia', originalOnly: true },
];

const cityLinks = [
  { name: 'Karfitsa', url: 'https://www.karfitsa.gr/' },
  { name: 'TV100', url: 'https://www.tv100.gr/nea-thessalonikis' },
  { name: 'ΕΡΤ3', url: 'https://www.ert.gr/ert3/' },
  { name: 'Δήμος Θεσσαλονίκης', url: 'https://thessaloniki.gr/', practical: true },
  { name: 'ΟΑΣΘ', url: 'https://www.oasth.gr/deltia-typoy-all/', practical: true },
  { name: 'Μετρό Θεσσαλονίκης', url: metroAnnouncements, practical: true },
].map(link => ({ ...link, section: 'thessaloniki' }));

const referenceLinks = [
  { name: 'ANT1 News', url: 'https://www.antenna.gr/news/', section: 'geniki' },
  { name: 'ΑΠΕ-ΜΠΕ', url: 'https://www.amna.gr/', section: 'geniki' },
  { name: 'News 24/7', url: 'https://www.news247.gr/', section: 'geniki' },
  { name: 'BriefingNews', url: 'https://www.briefingnews.gr/', section: 'geniki' },
  { name: 'Άρειος Πάγος', url: 'https://www.areiospagos.gr/', section: 'ellada' },
  { name: 'ΑΔΑΕ', url: 'https://www.adae.gov.gr/', section: 'ellada' },
  { name: 'Αλεξάνδρεια μου', url: 'https://www.alexandriamou.gr/index.php', section: 'ellada' },
  { name: 'Δημοκρατική Ρόδου', url: 'https://www.dimokratiki.gr/', section: 'ellada' },
  { name: 'Δικαστικό Ρεπορτάζ', url: 'https://www.dikastikoreportaz.gr/', section: 'ellada' },
  { name: 'Lawspot', url: 'https://www.lawspot.gr/', section: 'ellada' },
  { name: 'Νομική Βιβλιοθήκη Daily', url: 'https://daily.nb.org/', section: 'ellada' },
  { name: 'Βουλή των Ελλήνων', url: 'https://www.hellenicparliament.gr/', section: 'politiki' },
  { name: 'Αρχείο δημόσιων διαβουλεύσεων', url: 'https://archive.opengov.gr/', section: 'politiki' },
  { name: 'SecondRead', url: 'https://secondread.gr/', section: 'politiki' },
  { name: 'Ανοιχτό Παράθυρο', url: 'https://www.anoixtoparathyro.gr/', section: 'politiki' },
  { name: 'Al Jazeera', url: 'https://www.aljazeera.com/news/', section: 'kosmos' },
  { name: 'Δικαστήριο της Ευρωπαϊκής Ένωσης', url: 'https://curia.europa.eu/site/jcms/d2_5156/en/media-centre', section: 'kosmos' },
  { name: 'Διεθνής Αμνηστία', url: 'https://www.amnesty.org/', section: 'kosmos' },
  { name: 'Επιτροπή για την Προστασία των Δημοσιογράφων', url: 'https://cpj.org/', section: 'kosmos' },
  { name: 'Resource Centre on Media Freedom', url: 'https://www.rcmediafreedom.eu/', section: 'kosmos' },
  { name: 'Blueprint for Free Speech', url: 'https://www.blueprintforfreespeech.net/', section: 'kosmos' },
  { name: 'Crimesite', url: 'https://crimesite.com/', section: 'kosmos' },
  { name: 'ΑΑΔΕ', url: 'https://www.aade.gr/', section: 'oikonomia' },
  { name: 'ΑγροΤύπος', url: 'https://www.agrotypos.gr/', section: 'oikonomia' },
  { name: 'Business & Human Rights Resource Centre', url: 'https://www.business-humanrights.org/', section: 'oikonomia' },
  { name: 'Εθνική Αρχή Κυβερνοασφάλειας', url: 'https://cyber.gov.gr/', section: 'tech' },
  { name: 'Ψηφιακή Στρατηγική της ΕΕ', url: 'https://digital-strategy.ec.europa.eu/', section: 'tech' },
  { name: 'Αποθετήριο Ελληνικού Ανοικτού Πανεπιστημίου', url: 'https://apothesis.eap.gr/', section: 'paideia' },
];

export function sourceConfig(allowed = '') {
  const permissions = new Set(allowed.split(',').map(key => key.trim().toLowerCase()));
  const privateFeeds = permissionedFeeds.filter(feed => permissions.has(feed.key));
  const links = permissionedFeeds.filter(feed => !permissions.has(feed.key))
    .map(({ name, home, section }) => ({ name, url: home, section }));
  return { feeds: [...FEEDS, ...privateFeeds], links: [...links, ...cityLinks, ...referenceLinks] };
}

export const MAX_AGE_HOURS = 14;
export const ITEMS_PER_CATEGORY = 12;
