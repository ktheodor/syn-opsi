export function topStories(category){
  const ranked = category.digest?.map(id => category.stories.find(story => story.id === id)).filter(Boolean);
  return (ranked?.length ? ranked : category.stories).slice(0,3);
}

function storyParagraph(story){
  const text = story.brief?.trim() || story.snippet?.trim() || (!story.needsHeadline && story.title?.trim());
  if (!text) return "";
  return /[.?!…;][»”"]?$/u.test(text) ? text : `${text}.`;
}

const sentenceOpeners = new Set([
  "Ο","Η","Το","Οι","Τα","Τον","Την","Τη","Τους","Τις","Των","Μια","Μία","Ένα","Ένας",
  "Στο","Στη","Στην","Στον","Στα","Στις","Στους","Με","Μετά","Πριν","Από","Για",
  "Δύο","Τρεις","Τέσσερις","Πέντε","Έξι","Επτά","Οκτώ","Εννέα","Δέκα",
  "Σήμερα","Χθες","Πάνω","Περισσότεροι","Περισσότερες","Ωστόσο"
]);

function afterLead(text){
  return text.replace(/^\p{Lu}\p{Ll}*(?=[\s,])/u, word => {
    const adjective = /^(?:Νέα|Νέο|Νέες|Νέοι|Ελεύθερη)\s+\p{Ll}/u.test(text);
    return sentenceOpeners.has(word) || adjective ? word.toLocaleLowerCase("el") : word;
  });
}

export function sectionParagraphs(category){
  if (category.overviewParagraphs?.length) return category.overviewParagraphs;
  if (category.overview) return [category.overview];
  const leads = ["", "Στο μεταξύ", "Σε άλλη εξέλιξη"];
  return topStories(category).map(storyParagraph).filter(Boolean)
    .map((text,index) => index ? `${leads[index]}, ${afterLead(text)}` : text);
}

export function generalParagraphs(categories, edition){
  const authored = new Map((edition.overviewParagraphs ?? []).map(({categoryId,text}) => [categoryId,text]));
  if (!authored.size && edition.overview) return [edition.overview];
  const transitions = {
    thessaloniki:["Στη Θεσσαλονίκη", /^(?:Στη Θεσσαλονίκη|Στη συμπρωτεύουσα)/iu],
    politiki:["Στην πολιτική επικαιρότητα", /^(?:Στην πολιτική επικαιρότητα|Στην πολιτική(?=,)|Στον πολιτικό (?:στίβο|χώρο|διάλογο)|Στο πολιτικό πεδίο|Σε πολιτικό επίπεδο)/iu],
    kosmos:["Στα διεθνή νέα", /^(?:Στα διεθνή(?: νέα)?|Στις διεθνείς ειδήσεις|Στη διεθνή επικαιρότητα|Στον κόσμο)/iu],
    oikonomia:["Όσον αφορά την οικονομία", /^(?:Στην οικονομία|Στα οικονομικά|(?:Στον|Όσον αφορά τον) τομέα της οικονομίας|Όσον αφορά την οικονομία)/iu],
    tech:["Στην τεχνολογία και την επιστήμη", /^(?:Στην τεχνολογία(?: και την επιστήμη)?|Στην επιστήμη|Στα τεχνολογικά|Στον χώρο της (?:τεχνολογίας|επιστήμης))/iu],
    paideia:["Περνώντας στην παιδεία", /^(?:(?:Περνώντας )?στην παιδεία|Στην εκπαίδευση|Στον τομέα της παιδείας)/iu],
    politismos:["Στον πολιτισμό", /^(?:Στον πολιτισμό|Στα πολιτιστικά|Στον χώρο του πολιτισμού)/iu],
    athlitika:["Στα αθλητικά", /^(?:Στα αθλητικά|Στα σπορ|Στον αθλητισμό|Στην αθλητική επικαιρότητα)/iu],
  };
  return categories.map(category => {
    const text = authored.get(category.id) || sectionParagraphs(category)[0] || category.stories.map(storyParagraph).find(Boolean);
    const transition = transitions[category.id];
    if (!text || !transition) return text;
    const [lead, namesCategory] = transition;
    const paragraph = text.replace(/^(?:Παράλληλα|Στο μεταξύ|Σε άλλη εξέλιξη),\s+/iu,"");
    const opening = paragraph.match(namesCategory)?.[0];
    return opening
      ? {lead:opening, continuation:paragraph.slice(opening.length)}
      : {lead, continuation:`, ${afterLead(paragraph)}`};
  }).filter(Boolean);
}
