import {createFileRoute} from "@tanstack/react-router";
import {PracticeEntry} from "@/components/hifz/PracticeEntry";
export const Route=createFileRoute("/app/hifz/order")({head:()=>({meta:[{title:"Line order quiz, Sahih Al-Adhkar"},{name:"description",content:"Put lines from your memorized pages back in mushaf order."}]}),component:()=> <PracticeEntry mode="order"/>});
