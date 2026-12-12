import {createFileRoute} from "@tanstack/react-router";
import {PracticeEntry} from "@/components/hifz/PracticeEntry";
export const Route=createFileRoute("/app/hifz/order")({head:()=>({meta:[{title:"Line order quiz, Sahih Al-Adhkar"},{name:"description",content:"Put lines from your memorized pages back in mushaf order."}]}),validateSearch:(s:Record<string,unknown>):{from?:number;to?:number}=>({from:Number(s.from)||undefined,to:Number(s.to)||undefined}),component:function Entry(){const {from,to}=Route.useSearch();return <PracticeEntry mode="order" range={from&&to?[from,to]:undefined}/>;}});
