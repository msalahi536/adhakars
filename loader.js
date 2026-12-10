window.lab=async(sha)=>{const raw=p=>fetch(`https://raw.githubusercontent.com/msalahi536/adhakars/${sha}/${p}`,{cache:"no-store"}).then(x=>x.text());
for(const [id,p] of [["latest","reader-v2.css"],["extra","extra.css"]]){let s=document.getElementById(id)||document.createElement('style');s.id=id;s.textContent=await raw(p);document.head.append(s)}
new Function(await raw("dvfit.js"))();
window.chaps??=(await fetch("https://api.quran.com/api/v4/chapters").then(r=>r.json())).chapters;
window.relab=async()=>{const pages=[...document.querySelectorAll('.dv-page')];window.qpcCache??={};
const smooth=!!document.querySelector('.dv-style-smooth');const Q=["بِسۡمِ","ٱللَّهِ","ٱلرَّحۡمَٰنِ","ٱلرَّحِيمِ"];
for(const pg of pages){const n=+pg.dataset.q2Page;if(!qpcCache[n]){const d=await fetch(`https://api.quran.com/api/v4/verses/by_page/${n}?words=true&word_fields=text_qpc_hafs,code_v2&per_page=50`).then(r=>r.json());const m={},ends=[];d.verses.forEach(v=>v.words.forEach(w=>{m[`${v.verse_key}:${w.position}`]=w.text_qpc_hafs;if(w.char_type_name==='end')ends.push([v.verse_key,w.code_v2,w.text_qpc_hafs])}));qpcCache[n]={m,ends}}
 const {m,ends}=qpcCache[n];
 if(smooth) pg.querySelectorAll('[data-q2-word]').forEach(b=>{const t=m[b.dataset.q2Word];if(t)b.querySelector('span').textContent=t});
 pg.querySelectorAll('.q2-basmala-word').forEach((w,i)=>w.textContent=Q[i%4]);
 const marks=[...pg.querySelectorAll('.q2-marker,.dv-ayah-mark')];
 marks.forEach((mk,i)=>{const e=ends[i];if(!e)return;if(!smooth&&mk.classList.contains('q2-marker')){const s=document.createElement('span');s.className='dv-ayah-mark dv-glyph-mark';s.textContent=e[1];mk.replaceWith(s)}
   const line=(smooth?mk:pg.querySelectorAll('.dv-ayah-mark')[i])?.closest('.q2-line');const [c,v]=e[0].split(':').map(Number);if(line&&v===chaps[c-1].verses_count&&line.querySelector('.dv-ayah-mark:last-child, .dv-run > :last-child')&&(()=>{const l=line.querySelector('.dv-run').lastElementChild;return l&&l.classList.contains('dv-ayah-mark')&&[...line.querySelectorAll('.dv-ayah-mark')].pop()===l})())line.setAttribute('data-dv-surah-end','true')});}
await document.fonts.load('20px UthmanicHafs');
for(const pg of pages){const body=pg.querySelector('.q2-page-body');if(body)dvfit.fitDvPage(body,smooth,+pg.dataset.q2Page<=2)}
return pages.map(p=>p.dataset.q2Page)};
return relab()};
