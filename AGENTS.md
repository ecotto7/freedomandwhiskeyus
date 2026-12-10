# Freedom & Whiskey

Static HTML, CSS, and JavaScript. Files live at the repository root. There is no build step.

## GitHub

- Repository: `ecotto7/freedomandwhiskeyus` (the ecotto7 account, not BIG-IC).
- Public, like `ecotto7/answerflorida` and `ecotto7/spiritual-reboot-site`.
- Branch: `main`.
- Commit and push only when asked. Batch related changes into one commit.

## Netlify

- Team: Gonzo Systems. Team slug: `ecotto7`. Do not create the site on any other Netlify account.
- Confirm the team is Gonzo Systems before creating the site.
- Import `ecotto7/freedomandwhiskeyus`.
- Build command: empty. Publish directory: `.`
- `netlify.toml` stays at the repository root with `publish = "."`.
- Deploys happen only by pushing to `main`.
- Never run `netlify deploy`, `netlify deploy --prod`, or a deploy through the Netlify tools unless the owner explicitly asks. Each production deploy costs 15 credits from a shared 300/month pool. If that pool runs out, every site on the team pauses. The GitHub import is the one production deploy.
- Do not turn on Netlify DNS, change nameservers, or attach `freedomandwhiskeyus.com` until the owner asks.
- When the owner asks to attach the domain: add the domain in Netlify first, keep DNS at the current provider, and leave email records alone.
- The address in use is `https://freedomandwhiskeyus.com/`. The live site canonicalizes to the apex, so the apex stays the primary domain.

## Forms

Forms stay on their existing provider.

- Do not use Netlify Forms.
- Do not add `data-netlify`, a `form-name` field, or a honeypot.
- Do not tell a future edit to switch the contact form to Netlify Forms.
- The Contact page form is the existing Elementor form. Its form id is `807164a` and its post id is `175`. It posts to the current WordPress handler at `https://freedomandwhiskeyus.com/wp-admin/admin-ajax.php` with action `elementor_pro_forms_send_form`. Keep that form, id, fields, and endpoint.
- Latest work is embedded from YouTube, TikTok, Instagram, X, and Facebook through `netlify/functions/latest-work.js`. Do not download or rehost those videos.
- Articles, recipes, products, and the podcast live under `/archive/` with 301s from the old URLs. Do not put them back in the nav. The Printify frame and the Podbean player stay on those archived pages.

## Pages

- The live pages are Home, Work (`/work/`), About (`/about-us/`), and Contact. Colors, type, and the Freedom & Whiskey wordmark stay with the current theme.
- Folder URLs: `/about-us/` is `about-us/index.html`. `/work/` is `work/index.html`. Never rename or move a page without a 301 in `netlify.toml` or `_redirects`.
- `/recaps/` redirects to `/work/`.
- The homepage keeps Person structured data for Freedom & Whiskey, including the profile links.
- There is no copyright line in the live footer, so do not invent one.
- Security headers are set in `netlify.toml` for every page. The content security policy is report-only.
- `Cache-Control: public, max-age=604800` applies to `/images/*` only.
