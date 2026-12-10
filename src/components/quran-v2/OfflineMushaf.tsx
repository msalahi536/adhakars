import {useEffect,useRef,useState} from "react";
import {Check,Download} from "lucide-react";
import {Button} from "@/components/ui/button";
import {downloadMushaf,mushafDownloaded,mushafDownloading,onDownloadProgress,savedPageCount,MUSHAF_PAGES,type OfflineProgress} from "@/lib/recite/offline";

/** Settings row: save all 604 pages for offline reading. Pages you open are saved automatically too. */
export function OfflineMushaf(){
  const [done,setDone]=useState<boolean|null>(null);
  const [saved,setSaved]=useState(0);
  const [progress,setProgress]=useState<OfflineProgress|null>(null);
  const [error,setError]=useState<string|null>(null);
  const alive=useRef(true);
  useEffect(()=>{
    alive.current=true;
    void mushafDownloaded().then(d=>{if(!alive.current)return;setDone(d);if(!d)void savedPageCount().then(n=>{if(alive.current)setSaved(n);});});
    const off=onDownloadProgress(p=>{if(alive.current)setProgress(p);});
    if(mushafDownloading())setProgress({done:0,total:MUSHAF_PAGES,failed:0});
    return()=>{alive.current=false;off();};
  },[]);
  const start=async()=>{
    setError(null);setProgress({done:0,total:MUSHAF_PAGES,failed:0});
    const result=await downloadMushaf(p=>{if(alive.current)setProgress(p);});
    if(!alive.current)return;
    setProgress(null);
    if(result.failed){setError(`${result.failed} pages didn’t download. Check your connection and tap again; saved pages are kept.`);setSaved(await savedPageCount());}
    else setDone(true);
  };
  const percent=progress?Math.round(progress.done/progress.total*100):0;
  return <div className="q2-offline">
    <div className="q2-setting-row"><span>Offline Quran<small className="q2-setting-hint">{done?"All 604 pages are saved on this device.":progress?`Saving pages… ${progress.done} / ${progress.total}`:`Read without internet. ${saved?`${saved} of 604 pages saved. `:""}Uses about 50–80 MB.`}</small></span>
      {done?<span className="q2-offline-done"><Check size={16}/>Saved</span>:<Button size="sm" variant="outline" disabled={!!progress||done===null} onClick={()=>void start()}><Download size={14}/>{saved?"Finish":"Download"}</Button>}
    </div>
    {progress&&<div className="q2-offline-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{width:`${percent}%`}}/></div>}
    {error&&<p className="q2-setting-hint" role="alert">{error}</p>}
  </div>;
}
