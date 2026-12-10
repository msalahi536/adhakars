window.lab=async(sha)=>{const raw=p=>fetch(`https://raw.githubusercontent.com/msalahi536/adhakars/${sha}/${p}`,{cache:"no-store"}).then(x=>x.text());
for(const [id,p] of [["latest","reader-v2.css"],["extra","extra.css"]]){let s=document.getElementById(id)||document.createElement('style');s.id=id;s.textContent=await raw(p);document.head.append(s)}
new Function(await raw("dvfit.js"))();
window.relab=async()=>{const pages=[...document.querySelectorAll('.dv-page')];window.qpcCache??={};
const smooth=!!document.querySelector('.dv-style-smooth');
for(const pg of pages){const n=+pg.dataset.q2Page;if(!qpcCache[n]){const d=await fetch(`https://api.quran.com/api/v4/verses/by_page/${n}?words=true&word_fields=text_qpc_hafs&per_page=50`).then(r=>r.json());const m={};d.verses.forEach(v=>v.words.forEach(w=>m[`${v.verse_key}:${w.position}`]=w.text_qpc_hafs));qpcCache[n]=m}
 if(smooth) pg.querySelectorAll('[data-q2-word]').forEach(b=>{const t=qpcCache[n][b.dataset.q2Word];if(t)b.querySelector('span').textContent=t});
 pg.querySelectorAll('.q2-line').forEach(l=>{const last=[...l.querySelectorAll('[data-q2-word]')].pop();});}
await document.fonts.load('20px UthmanicHafs');
for(const pg of pages){const body=pg.querySelector('.q2-page-body');if(body)dvfit.fitDvPage(body,smooth,+pg.dataset.q2Page<=2)}
return pages.map(p=>p.dataset.q2Page)};
return relab()};
