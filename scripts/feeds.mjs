// Κατηγορίες και RSS feeds. Πρόσθεσε/αφαίρεσε ελεύθερα.
// ΣΗΜΑΝΤΙΚΟ: έλεγξε ότι κάθε URL δουλεύει (ανοιξέ το στον browser).
// Όποιο feed αποτύχει, το script απλά το προσπερνά.
export const CATEGORIES = [
  { id: "politiki", name: "Πολιτική", feeds: [
    { source: "ΕΡΤ", url: "https://www.ertnews.gr/eidiseis/politiki/feed/" },
    { source: "iefimerida", url: "https://www.iefimerida.gr/rss.xml" },
  ]},
  { id: "oikonomia", name: "Οικονομία", feeds: [
    { source: "ΕΡΤ", url: "https://www.ertnews.gr/eidiseis/oikonomia/feed/" },
    { source: "Naftemporiki", url: "https://www.naftemporiki.gr/feed/" },
  ]},
  { id: "kosmos", name: "Κόσμος", feeds: [
    { source: "ΕΡΤ", url: "https://www.ertnews.gr/eidiseis/kosmos/feed/" },
  ]},
  { id: "athlitika", name: "Αθλητισμός", feeds: [
    { source: "ΕΡΤ", url: "https://www.ertnews.gr/eidiseis/athlitika/feed/" },
  ]},
  { id: "tech", name: "Τεχνολογία", feeds: [
    { source: "in.gr", url: "https://www.in.gr/tech/feed/" },
  ]},
  { id: "politismos", name: "Πολιτισμός", feeds: [
    { source: "ΕΡΤ", url: "https://www.ertnews.gr/eidiseis/politismos/feed/" },
  ]},
];

export const ITEMS_PER_FEED = 8;       // πόσα άρθρα κρατάμε από κάθε feed
export const ITEMS_PER_CATEGORY = 8;   // πόσα θέματα δείχνουμε ανά τομέα
export const SNIPPET_MAX = 200;        // μέγιστο μήκος περίληψης (χαρακτήρες)
export const MAX_AGE_HOURS = 36;       // αγνοούμε παλαιότερα άρθρα
