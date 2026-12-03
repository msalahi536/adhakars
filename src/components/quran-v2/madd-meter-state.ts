export type MaddMeterHold = {need:2|4|6;kind?:"madd"|"ghunnah"|"ikhfa";counts:number;fill:number;done:boolean;short?:boolean;key?:string};

const NASAL_NAMES = {ghunnah:"Ghunnah",ikhfa:"Hidden nūn"} as const;

/** Presentation only: the engine owns duration, kind and whether the hold ended. */
export function maddMeterState(hold:MaddMeterHold|null){
  if(!hold)return null;
  const kind = hold.kind??"madd";
  const nasal = kind!=="madd";
  const name = nasal?NASAL_NAMES[kind]:null;
  const short = hold.done&&(hold.short??hold.fill<0.8);
  const fill = Math.max(0,Math.min(1,hold.fill));
  const counts = Math.min(hold.counts,hold.need);
  return {
    fill,
    counts,
    need:hold.need,
    kind,
    nasal,
    success:hold.fill>=1,
    short,
    text:name
      ?(short?`${name} too short, hum it for ${hold.need} counts`:`${name} · hold ${hold.need} counts`)
      :(short?`Too short, hold it to ${hold.need}`:`Hold · ${counts.toFixed(0)}/${hold.need} counts`),
  };
}
