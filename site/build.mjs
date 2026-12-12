// husn.app: a static site. Pages in src/pages get the shared head, header and footer, then go to dist/
// with everything in public/. No framework; `node build.mjs` is the whole build (Cloudflare Pages runs it).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, cpSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = dirname(fileURLToPath(import.meta.url));
const src = (...p) => join(root, "src", ...p);
const config = JSON.parse(readFileSync(join(root, "site.config.json"), "utf8"));

const logoPath = readFileSync(src("partials", "logo-path.txt"), "utf8").trim();
const logo = (cls = "logo") => `<svg class="${cls}" viewBox="0 0 804 280" role="img" aria-label="husn"><path fill="currentColor" fill-rule="evenodd" d="${logoPath}"/><circle cx="315.5" cy="155.5" r="22.5" fill="currentColor"/></svg>`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const partial = (name) => readFileSync(src("partials", `${name}.html`), "utf8");
const socials = Object.entries(config.social ?? {}).filter(([, url]) => url);
const socialIcons = {
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.8 3.1-5.8 3.1z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M7 2.5h10A4.5 4.5 0 0 1 21.5 7v10a4.5 4.5 0 0 1-4.5 4.5H7A4.5 4.5 0 0 1 2.5 17V7A4.5 4.5 0 0 1 7 2.5z"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 2.5h3.3l-7.2 8.2 8.5 10.8h-6.6l-5.2-6.6-5.9 6.6H1.4l7.7-8.8L1 2.5h6.8l4.7 6.1 5.3-6.1zm-1.2 17.1h1.8L7 4.3H5.1l11.5 15.3z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 2h-3.4v13.3a2.9 2.9 0 1 1-2-2.8V9a6.3 6.3 0 1 0 5.4 6.3V8.6a7.8 7.8 0 0 0 4.4 1.4V6.6a4.4 4.4 0 0 1-4.4-4.6z"/></svg>',
};
const socialHtml = socials.map(([k, url]) => `<a href="${esc(url)}" aria-label="${k}" target="_blank" rel="noopener">${socialIcons[k] ?? ""}</a>`).join("");

const store = partial("store-badges")
  .replaceAll("{{appStore}}", esc(config.appStore))
  .replaceAll("{{googlePlay}}", esc(config.googlePlay));

const reviews = (config.reviews ?? []).map((r) => `<figure class="review${r.sample ? " is-sample" : ""}">
  ${r.sample ? '<span class="sample-tag">Sample</span>' : ""}
  <div class="stars" aria-label="${r.stars ?? 5} out of 5">${"★".repeat(r.stars ?? 5)}</div>
  <blockquote>${esc(r.text)}</blockquote>
  <figcaption><strong>${esc(r.name)}</strong><span>${esc(r.place ?? "")}</span></figcaption>
</figure>`).join("\n");

const v = config.videoReview ?? {};
const videoBlock = v.youtubeId
  ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(v.youtubeId)}" title="${esc(v.name ?? "Video review")}" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`
  : `<div class="video is-placeholder" role="img" aria-label="Video review coming soon"><span class="play"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg></span><span class="video-note">Video review coming soon</span></div>`;
const videoQuote = v.quote
  ? `<blockquote class="quote">“${esc(v.quote)}”</blockquote><div class="who"><span class="avatar">${esc((v.name ?? "?").replace(/^(Imam|Ustadh|Shaykh|Sheikh)\s+/i, "").charAt(0))}</span><span><strong>${esc(v.name ?? "")}</strong><small>${esc(v.title ?? "")}</small></span></div>`
  : `<blockquote class="quote is-placeholder">A word from our imam is on its way.</blockquote><div class="who"><span class="avatar">?</span><span><strong>Imam’s name</strong><small>Title and masjid</small></span></div>`;

const year = new Date().getFullYear();
const fill = (html, page) => html
  .replaceAll("{{head}}", partial("head"))
  .replaceAll("{{header}}", partial("header"))
  .replaceAll("{{footer}}", partial("footer"))
  .replaceAll("{{storeBadges}}", store)
  .replaceAll("{{reviews}}", reviews)
  .replaceAll("{{faq}}", page.path === "/" ? partial("faq-items").replace(/ open>/g, ">") : partial("faq-items"))
  .replaceAll("{{videoBlock}}", videoBlock)
  .replaceAll("{{videoQuote}}", videoQuote)
  .replaceAll("{{legal:privacy}}", existsSync(src("partials", "legal-privacy.html")) ? partial("legal-privacy") : "")
  .replaceAll("{{legal:terms}}", existsSync(src("partials", "legal-terms.html")) ? partial("legal-terms") : "")
  .replaceAll("{{legalUpdated}}", existsSync(src("partials", "legal-updated.txt")) ? readFileSync(src("partials", "legal-updated.txt"), "utf8").trim() : "")
  .replaceAll("{{logo}}", logo())
  .replaceAll("{{logoFooter}}", logo("logo logo-footer"))
  .replaceAll("{{social}}", socialHtml)
  .replaceAll("{{email}}", esc(config.email))
  .replaceAll("{{appStore}}", esc(config.appStore))
  .replaceAll("{{googlePlay}}", esc(config.googlePlay))
  .replaceAll("{{origin}}", esc(config.origin))
  .replaceAll("{{path}}", page.path)
  .replaceAll("{{title}}", esc(page.title))
  .replaceAll("{{description}}", esc(page.description))
  .replaceAll("{{year}}", String(year));

const out = join(root, "dist");
// CSS/JS (a day) and images (30 days) are cached by browsers (public/_headers), so each link carries a hash of the file:
// a changed file gets a new URL and shows up on the next visit.
const hashOf = (rel) => createHash("sha256").update(readFileSync(join(root, "public", rel))).digest("hex").slice(0, 10);
// Same for images (cached 30 days): any "/img/…", "/css/…" or "/js/…" link in a page gets the file's hash.
const versioned = (html) => html.replace(/(["(])\/((?:img|css|js)\/[^"?#)\s]+)(?=[")])/g, (m, q, rel) => existsSync(join(root, "public", rel)) ? `${q}/${rel}?v=${hashOf(rel)}` : m);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, "public"), out, { recursive: true });

for (const file of readdirSync(src("pages"))) {
  if (!file.endsWith(".html")) continue;
  let html = readFileSync(src("pages", file), "utf8");
  const meta = Object.fromEntries([...html.matchAll(/<!--\s*(\w+):\s*([\s\S]*?)-->/g)].map((m) => [m[1], m[2].trim()]));
  html = html.replace(/^(\s*<!--[\s\S]*?-->\s*)+/, "");
  const slug = file.replace(/\.html$/, "");
  const path = slug === "index" ? "/" : `/${slug}`;
  const page = { path, title: meta.title ?? "husn", description: meta.description ?? config.description };
  const body = versioned(fill(partial("layout").replace("{{content}}", html).replace("{{bodyClass}}", meta.body ?? ""), page));
  if (slug === "index" || slug === "404") writeFileSync(join(out, `${slug}.html`), body);
  else { mkdirSync(join(out, slug), { recursive: true }); writeFileSync(join(out, slug, "index.html"), body); }
}
const urls = readdirSync(src("pages")).filter((f) => f.endsWith(".html") && f !== "404.html").map((f) => f === "index.html" ? "/" : `/${f.replace(/\.html$/, "")}`);
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${config.origin}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log("built", readdirSync(out).length, "entries into dist/");
