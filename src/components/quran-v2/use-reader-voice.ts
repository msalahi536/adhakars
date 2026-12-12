import {useEffect,useRef,useState} from "react";
import type {CheckResult,Elsewhere,FollowPosition,FollowSession,ListenSession,SearchAnswer} from "@/lib/hifz-ai";
import {captureRecording} from "@/components/recite/recording";
import {quranPlayer} from "@/lib/quran-player";
import {recitationPlayer} from "@/lib/recitation-player";
import {play as feedback} from "@/lib/hifzHaptics";
import {mergeResults} from "@/lib/hifz-ai/replay";

type Range={sura:number;first:number;last:number};
/** Device-saved reader setting; read at call time so page restarts pick up changes. */
// checking level from the reader settings: "beginner" | "standard" | "strict" (older settings only had the strict-harakat switch)
function level():"beginner"|"standard"|"strict"{try{const p=JSON.parse(localStorage.getItem("quran-v2:preferences")??"null");if(p?.level==="beginner"||p?.level==="standard"||p?.level==="strict")return p.level;return p?.strictHarakat===true?"strict":"standard";}catch{return "standard";}}
export function useReaderVoice({update,elsewhere,position,answer}:{update:(r:CheckResult)=>void;elsewhere:(p:Elsewhere)=>void;position:(p:FollowPosition)=>void;answer:(a:SearchAnswer)=>void}) {
  const [phase,setPhase]=useState("idle"),[mode,setMode]=useState<"smart"|"follow"|"search">("smart");
  const [progress,setProgress]=useState(0),[error,setError]=useState("");
  const [stream,setStream]=useState<MediaStream|null>(null),[recording,setRecording]=useState<Blob|null>(null);
  // live madd meter: the long madd being held right now (need 4 / 6 counts, counts so far, fill 0..1), done: true once it ended
  const [maddHold,setMaddHold]=useState<import("@/lib/hifz-ai").MaddHold|null>(null);
  const session=useRef<ListenSession|FollowSession|null>(null),generation=useRef(0),busy=useRef(false),segment=useRef(0);
  const capture=useRef<ReturnType<typeof captureRecording>>(null);
  // One recording spans every page of a mic session, but each page restarts the AI clock at 0.
  const clock=useRef<{start:number;offset:number;prev:CheckResult|null}>({start:0,offset:0,prev:null});
  const merged=(r:CheckResult):CheckResult=>({...mergeResults(clock.current.prev,r,clock.current.offset),openers:r.openers??clock.current.prev?.openers});
  const intent=useRef<{mode:"smart"|"follow"|"search";ranges:Range[];file?:Blob}>({mode:"smart",ranges:[]});
  // "Check a recording": the file is played (silently) into the same checker the mic uses, then stopped at its end
  const fileAudio=useRef<{ctx:AudioContext;src:AudioBufferSourceNode}|null>(null);
  const [fromFile,setFromFile]=useState(false);
  const closeFile=()=>{const f=fileAudio.current;fileAudio.current=null;if(f){f.src.onended=null;try{f.src.stop();}catch{/* not started */}void f.ctx.close().catch(()=>undefined);}};
  const callbacks=useRef({update,elsewhere,position,answer});callbacks.current={update,elsewhere,position,answer};
  const release=()=>{closeFile();const s=session.current;session.current=null;if(s){s.stream.getTracks().forEach(t=>t.stop());void s.stop().catch(()=>undefined);}capture.current?.discard();capture.current=null;};
  useEffect(()=>()=>{generation.current++;release();},[]);
  function cancel(){generation.current++;release();busy.current=false;setStream(null);setPhase("idle");setRecording(null);setMaddHold(null);}
  async function begin(){
    if(busy.current)return;busy.current=true;const id=++generation.current,part=++segment.current;
    clock.current={start:performance.now(),offset:0,prev:null};
    release();setRecording(null);setPhase("loading");setError("");setMode(intent.current.mode);quranPlayer.pause();recitationPlayer.pause();
    try{
      const engine=await import("@/lib/hifz-ai");await engine.prepareChecker(p=>{if(id===generation.current)setProgress(p);});
      if(id!==generation.current)return;
      const failure=(e:unknown)=>{if(id!==generation.current)return;release();setStream(null);setPhase("error");setError(e instanceof Error&&e.name==="NotAllowedError"?"Allow microphone access in your browser or phone settings, then retry.":"Couldn’t start listening. Please try again.");};
      let fileStream:MediaStream|undefined;
      if(intent.current.mode==="smart"&&intent.current.file){
        const ctx=new AudioContext();const buffer=await ctx.decodeAudioData(await intent.current.file.arrayBuffer());
        const dest=ctx.createMediaStreamDestination(),src=ctx.createBufferSource();src.buffer=buffer;src.connect(dest);
        fileAudio.current={ctx,src};fileStream=dest.stream;
      }
      const current=intent.current.mode==="smart"?await engine.startSmartRecite({passages:intent.current.ranges,level:level(),keepStream:true,stream:fileStream,onHold:h=>{if(id===generation.current)setMaddHold(h);},onUpdate:r=>{if(id===generation.current&&part===segment.current)callbacks.current.update(merged(r));},onElsewhere:p=>{if(id===generation.current&&part===segment.current)callbacks.current.elsewhere(p);},onError:failure}):intent.current.mode==="follow"?await engine.startFollowing({onPosition:p=>{if(id===generation.current)callbacks.current.position(p);},onError:failure}):await engine.startVoiceSearch({maxSeconds:15,onError:failure,onAnswer:a=>{if(id===generation.current){session.current=null;setStream(null);setPhase("idle");callbacks.current.answer(a);}}});
      if(id!==generation.current){current.stream.getTracks().forEach(t=>t.stop());await current.stop();return;}
      session.current=current;setStream(current.stream);setPhase("active");feedback("micStart");
      const file=fileAudio.current;if(file){file.src.onended=()=>{if(id===generation.current)setTimeout(()=>void stop(),900);};file.src.start();}
      if(intent.current.mode==="smart"){capture.current=captureRecording(current.stream);clock.current={start:performance.now(),offset:0,prev:null};}
    }catch(e){if(id===generation.current){const wasFile=!!intent.current.file;release();setPhase("error");setError(wasFile?"This audio file couldn’t be read. Try an mp3, m4a or wav recording.":e instanceof Error&&e.name==="NotAllowedError"?"Microphone access is off. Allow it, then retry.":"Couldn’t start listening. Check your connection and retry.");}}
    finally{if(id===generation.current)busy.current=false;}
  }
  async function request(mode:"smart"|"follow"|"search",ranges:Range[]=[],file?:Blob){
    if(busy.current)return;intent.current={mode,ranges,file};setMode(mode);setFromFile(!!file);
    const {checkerDownloaded}=await import("@/lib/hifz-ai/assets");
    if(await checkerDownloaded())await begin();else setPhase("consent");
  }
  async function stop(){
    if(busy.current)return;busy.current=true;setPhase("finishing");const id=generation.current;feedback("micStop");
    const current=session.current;session.current=null;
    const blob=capture.current?.finish();capture.current=null;
    try{const result=await current?.stop();if(id===generation.current){if(result)callbacks.current.update(mode==="smart"?merged(result):result);setRecording(await blob??null);current?.stream.getTracks().forEach(t=>t.stop());setStream(null);setPhase("idle");}}
    catch {if(id===generation.current){current?.stream.getTracks().forEach(t=>t.stop());setStream(null);setError("Couldn’t finish this recording. Tap the mic to retry.");setPhase("error");}}
    finally{if(id===generation.current)busy.current=false;}
  }
  async function continueAt(ranges:Range[],fresh=false){
    const current=session.current;if(!current||mode!=="smart"||busy.current)return false;
    busy.current=true;const id=generation.current,part=++segment.current;const held=current.stream;
    // Keep the same permission/track while settling the old page's audio context.
    held.getTracks().forEach(t=>t.enabled=false);
    try{
      const last=await current.stop();
      if(id!==generation.current)return;
      // keep the finished page: its mistakes and their timings stay in the result
      // fresh (reset mistakes): forget everything recited so far in this session
      clock.current.prev=fresh?null:last?merged(last):clock.current.prev;
      const engine=await import("@/lib/hifz-ai");
      clock.current.offset=(performance.now()-clock.current.start)/1000;
      const next=await engine.startSmartRecite({passages:ranges,level:level(),stream:held,keepStream:true,onHold:h=>{if(id===generation.current)setMaddHold(h);},onUpdate:r=>{if(id===generation.current&&part===segment.current)callbacks.current.update(merged(r));},onElsewhere:p=>{if(id===generation.current&&part===segment.current)callbacks.current.elsewhere(p);}});
      if(id!==generation.current){next.stream.getTracks().forEach(t=>t.stop());await next.stop();return;}
      // the new page's AI clock started as its mic opened, just now
      session.current=next;held.getTracks().forEach(t=>t.enabled=true);intent.current.ranges=ranges;
      return true;
    }catch{cancel();setError("Listening stopped. Tap the mic to continue.");setPhase("error");}finally{busy.current=false;}
  }
  /** Reset mistakes: clear the session's results; if the mic is on, keep listening from scratch on the same page(s). */
  async function resetMistakes(){
    if(busy.current)return false;
    discardRecording();
    clock.current.prev=null;
    if(session.current&&mode==="smart")await continueAt(intent.current.ranges,true);
    clock.current={start:performance.now(),offset:0,prev:null};
    if(session.current&&mode==="smart")capture.current=captureRecording(session.current.stream);
    return true;
  }
  function discardRecording(){capture.current?.discard();capture.current=null;setRecording(null);}
  return {phase,mode,progress,error,stream,recording,maddHold,fromFile,request,begin,stop,cancel,continueAt,resetMistakes,discardRecording};
}