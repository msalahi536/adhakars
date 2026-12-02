// Downloads every file the app references on Lovable's asset host (/__l5e/assets-v1/...)
// into public/__l5e/assets-v1/... so the same URLs work locally and on any host we move to.
// Run: bun scripts/pull-lovable-assets.mjs
import { readdir, readFile, mkdir, stat, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";

const HOSTS = ["https://sahihaladhkar.com", "https://adhakars.lovable.app"];
const OUT = "public";
const RE = /\/__l5e\/assets-v1\/[0-9a-f-]{36}\/[^"'`\s)]+/g;

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", "__l5e", ".git"].includes(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(json|ts|tsx|js|css|html)$/.test(e.name)) yield p;
  }
}

const wanted = new Map(); // url -> expected size (if known)
for (const root of ["src", "public"]) {
  for await (const f of walk(root)) {
    const text = await readFile(f, "utf8");
    if (f.endsWith(".asset.json")) {
      try { const j = JSON.parse(text); if (j.url) { wanted.set(j.url, j.size ?? null); continue; } } catch {}
    }
    for (const m of text.match(RE) ?? []) if (!wanted.has(m)) wanted.set(m, null);
  }
}
console.log(`Found ${wanted.size} files to fetch`);

let ok = 0, skipped = 0; const failed = [];
const list = [...wanted];
async function one([url, size]) {
  const dest = join(OUT, decodeURIComponent(url));
  try { const s = await stat(dest); if (!size || s.size === size) { skipped++; return; } } catch {}
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + url);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (size && buf.length !== size) continue;
      if ((res.headers.get("content-type") || "").includes("text/html")) continue;
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, buf);
      ok++; if (ok % 25 === 0) console.log(`  ${ok} downloaded...`);
      return;
    } catch {}
  }
  failed.push(url);
}
for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(one));

console.log(`\nDone. downloaded ${ok}, already had ${skipped}, failed ${failed.length}`);
if (failed.length) { await writeFile("scripts/failed-assets.txt", failed.join("\n")); console.log("Failed list saved to scripts/failed-assets.txt"); }
