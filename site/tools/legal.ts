// Regenerates the website's Privacy Policy and Terms from the app's legal text (src/data/legal.ts), so the
// two never drift. Run from the repo root: `bun site/tools/legal.ts`, then commit site/src/partials/legal-*.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { LEGAL_UPDATED, PRIVACY_INTRO, PRIVACY_SECTIONS, TERMS_INTRO, TERMS_SECTIONS, type LegalSection } from "../../src/data/legal";

const out = join(import.meta.dir, "..", "src", "partials");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rename = (s: string) => s.replace(/Sahih Al-Adhkar app and sahihaladhkar\.com/g, "Husn app (formerly @@OLD@@), husn.app and sahihaladhkar.com").replace(/Sahih Al-Adhkar/g, "Husn").replace(/@@OLD@@/g, "Sahih Al-Adhkar");
const title = (h: string) => h.toLowerCase().replace(/(^|\s|\/|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(And|Or|Of|To|The|For|In|On|With|By)\b/g, (w, _1, i) => (i === 0 ? w : w.toLowerCase()));
const linkEmail = (s: string) => s.replace(/([\w.+-]+@[\w-]+\.[\w.]+[a-z])/g, '<a href="mailto:$1">$1</a>');
const render = (intro: string, sections: LegalSection[]) =>
  [`<p class="intro">${linkEmail(esc(rename(intro)))}</p>`, ...sections.map((s) => `<h2>${esc(title(s.heading))}</h2>\n<p>${linkEmail(esc(rename(s.body)))}</p>`)].join("\n");

const websiteForms: LegalSection = {
  heading: "WEBSITE FORMS",
  body: "When you use a form on husn.app (contact, Talib al-Ilm applications, sponsorships, the creator program, or gift and family plan reservations) we store what you enter, such as your name, email, a gift recipient's email and your message, only to answer you and run that program. We do not sell it or use it for advertising. Ask us at the contact address to see or delete what you sent.",
};
const privacy = [...PRIVACY_SECTIONS.slice(0, 1), websiteForms, ...PRIVACY_SECTIONS.slice(1)];
writeFileSync(join(out, "legal-privacy.html"), render(PRIVACY_INTRO, privacy) + "\n");
writeFileSync(join(out, "legal-terms.html"), render(TERMS_INTRO, TERMS_SECTIONS) + "\n");
writeFileSync(join(out, "legal-updated.txt"), LEGAL_UPDATED + "\n");
console.log("legal pages written");
