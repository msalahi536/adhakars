import type { QuranPlayerState } from "@/lib/quran-player";
type Player = {
  get: () => Pick<QuranPlayerState,"chapter"|"reciterId"|"audio"|"pos">;
  select: (reciter:number,surah:number,name:string,autoplay:boolean) => Promise<void>;
  play: (key?:string) => void;
  toggle: () => void;
  stop: () => void;
};
/** Load without autoplay; only the latest non-cancelled user action may start audio. */
export function createHubPlayback(player: Player) {
  let generation = 0;
  let pending: number | null = null;
  const listeners = new Set<() => void>();
  const setPending = (value:number|null) => {pending=value;listeners.forEach(fn=>fn());};
  return {
    getPending: () => pending,
    subscribe: (fn:()=>void) => {listeners.add(fn);return ()=>{listeners.delete(fn);};},
    stop: () => {generation++;setPending(null);player.stop();},
    async select(reciter:number,surah:number,name:string,ayah?:number) {
      const request=++generation;
      const key=ayah?`${surah}:${ayah}`:undefined;
      const current=player.get();
      if(current.chapter===surah&&current.reciterId===reciter&&current.audio) {
        setPending(null);
        if(key&&current.pos.key!==key)player.play(key);else player.toggle();
        return;
      }
      setPending(surah);
      try {
        await player.select(reciter,surah,name,false);
        if(request!==generation) {if(player.get().chapter===null)player.stop();return;}
        if(player.get().chapter!==surah)return;
        if(!player.get().audio)throw new Error("This recitation could not be loaded. Please try another reciter in the reader.");
        player.play(key);
      } finally {if(request===generation)setPending(null);}
    },
  };
}