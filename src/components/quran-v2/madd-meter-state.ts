export type MaddMeterHold = {need:4|6;counts:number;fill:number;done:boolean;short?:boolean;key?:string};

/** Presentation only: the engine owns duration and whether the hold ended. */
export function maddMeterState(hold:MaddMeterHold|null){
  if(!hold)return null;
  return {
    fill:Math.max(0,Math.min(1,hold.fill)),
    counts:Math.min(hold.counts,hold.need),
    need:hold.need,
    success:hold.fill>=1,
    short:hold.done&&(hold.short??hold.fill<0.8),
  };
}