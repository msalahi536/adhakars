import { expect, test } from "bun:test";
import { createHubPlayback } from "./hub-playback";
import type { ChapterAudio } from "@/lib/quran";
test("stopping during a download can never start orphaned audio",async()=>{
  let resolve!:()=>void;let chapter:number|null=1;let audio:ChapterAudio|null=null;let played=0;let autoplay:boolean|undefined;
  const adapter=createHubPlayback({get:()=>({chapter,reciterId:7,audio,pos:{key:null,word:null}}),select:async(_r,_s,_n,auto)=>{autoplay=auto;await new Promise<void>(r=>{resolve=r;});audio={url:"test",timings:[]};},play:()=>{played++;},toggle:()=>{},stop:()=>{chapter=null;audio=null;}});
  const loading=adapter.select(7,1,"Al-Fatihah");
  expect(adapter.getPending()).toBe(1);
  adapter.stop();resolve();await loading;
  expect(autoplay).toBe(false);expect(played).toBe(0);expect(chapter).toBeNull();expect(audio).toBeNull();expect(adapter.getPending()).toBeNull();
});
test("different explicit ayahs in the same surah seek instead of toggling",async()=>{
  let key:string|null="2:142";let toggles=0;let played:string|undefined;
  const adapter=createHubPlayback({get:()=>({chapter:2,reciterId:7,audio:{url:"test",timings:[]},pos:{key,word:null}}),select:async()=>{},play:k=>{played=k;key=k??null;},toggle:()=>{toggles++;},stop:()=>{}});
  await adapter.select(7,2,"Al-Baqarah",253);
  expect(played).toBe("2:253");expect(toggles).toBe(0);
  await adapter.select(7,2,"Al-Baqarah",253);expect(toggles).toBe(1);
});