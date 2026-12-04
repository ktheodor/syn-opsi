# Η Σύνοψη — ειδησεογραφικό digest (χωρίς AI)

## Τοπικά
    node scripts/fetch-news.mjs      # φτιάχνει public/news.json
    npx serve public                 # δες το στο browser

## Netlify
1. Ανέβασε τον φάκελο σε GitHub repo.
2. Netlify → Add new site → Import from Git. Οι ρυθμίσεις διαβάζονται από το netlify.toml.
3. Για αυτόματη ανανέωση: φτιάξε Build hook στο Netlify και βάλ' το ως secret NETLIFY_BUILD_HOOK στο GitHub (βλ. .github/workflows/refresh.yml).

## Προσαρμογή
Feeds και κατηγορίες: scripts/feeds.mjs
