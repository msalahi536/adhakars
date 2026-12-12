# husn.app

The Husn website. Plain HTML/CSS/JS, built by `node build.mjs` into `dist/`. No dependencies.

- Pages: `src/pages/*.html` (top comments set the title and description)
- Shared parts: `src/partials/` (head, header, footer, FAQ, store badges, legal text)
- Settings you edit: `site.config.json` (store links, contact email, socials, the imam's video and reviews)
- Images, CSS, JS: `public/`
- Forms: `functions/api/submit.js` (Cloudflare Pages Function) saves to the Supabase table in `site_submissions.sql`

## Editing content
- **Reviews:** replace the sample entries in `site.config.json` → `reviews` with real ones (remove `"sample": true`).
- **Imam video:** upload to YouTube, then set `videoReview.youtubeId` (the part after `v=`), `name`, `title` and `quote`.
- **Socials:** put full URLs in `social` (empty ones are hidden).
- **Privacy / Terms:** come from the app's `src/data/legal.ts`. After changing that file, run `bun site/tools/legal.ts` from the repo root.

## Hosting (Cloudflare Pages)
1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `msalahi536/adhakars`.
2. Build settings: Framework **None**, Build command `node build.mjs`, Build output `dist`, Root directory `site`.
3. Settings → Environment variables (Production): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret). Run `site_submissions.sql` once in Supabase.
4. Custom domains → add `husn.app` and `www.husn.app`. Cloudflare shows two nameservers: put them in Namecheap → Domain List → Manage → Nameservers → Custom DNS.
5. Optional: Build watch paths → include `site/*` so app-only commits don't rebuild the site.
