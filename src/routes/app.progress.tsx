import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Sun, Moon, Heart, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderBackButton } from "@/components/HeaderBackButton";
import { getConsistency, getLifetime, getDaysOfRemembrance } from "@/lib/storage";

export const Route = createFileRoute("/app/progress")({
  head: () => ({ meta: [
    { title: "Your Progress, Sahih Al-Adhkar" },
    { name: "description", content: "Your days of remembrance, consistency and lifetime dhikr progress." },
    { property: "og:title", content: "Your Progress, Sahih Al-Adhkar" },
    { property: "og:description", content: "See your real remembrance progress and daily consistency." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Progress,
});

function Progress() {
  const [data, setData] = useState<ReturnType<typeof readProgress> | null>(null);
  useEffect(() => {
    const refresh = () => setData(readProgress());
    refresh();
    window.addEventListener("adhkar:streak-update", refresh);
    window.addEventListener("adhkar:lifetime-update", refresh);
    return () => { window.removeEventListener("adhkar:streak-update", refresh); window.removeEventListener("adhkar:lifetime-update", refresh); };
  }, []);
  return <main className="scroll-area home-progress">
    <div className="mx-auto w-full max-w-md px-6 pt-16">
      <HeaderBackButton fallbackTo="/app"/>
      <h1 className="font-display text-4xl">Your Progress</h1>
      <div className="home-progress-summary"><strong>{data?.days ?? 0}</strong><span>days of remembrance</span></div>
      <div className="grid grid-cols-2 gap-6 border-y border-border py-5">
        <div><strong className="block text-2xl">{data?.consistency.current ?? 0}</strong><span>Current streak</span></div>
        <div><strong className="block text-2xl">{data?.consistency.longest ?? 0}</strong><span>Longest streak</span></div>
      </div>
      <h2 className="mt-8 font-display text-2xl">Last 30 days</h2>
      <div className="home-progress-days">{data?.consistency.days.map(day => <span key={day.date} title={`${day.date}: ${day.status}`} className={day.status === "complete" ? "is-complete" : ""}>{Number(day.date.slice(-2))}</span>)}</div>
      <h2 className="mb-3 mt-8 font-display text-2xl">Lifetime Dhikr</h2>
      {([
        { label: "Morning Adhkar", count: data?.lifetime.morning ?? 0, to: "/app/morning", Icon: Sun },
        { label: "Evening Adhkar", count: data?.lifetime.evening ?? 0, to: "/app/evening", Icon: Moon },
        { label: "After Salah", count: data?.lifetime.salah ?? 0, to: "/app/salah", Icon: Heart },
        { label: "Tasbih", count: data?.lifetime.tasbih ?? 0, to: "/app/tasbih", Icon: CircleDot },
      ] as const).map(item => <Button key={item.to} asChild variant="ghost" className="home-progress-row"><Link to={item.to}><item.Icon /><span>{item.label}</span><strong>{item.count.toLocaleString()}</strong><ChevronRight /></Link></Button>)}
    </div>
  </main>;
}

function readProgress() { return { consistency: getConsistency(), lifetime: getLifetime(), days: getDaysOfRemembrance() }; }