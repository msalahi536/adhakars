import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { readTajweedProfile } from "@/lib/tajweed-beta";
import { supabase } from "@/integrations/supabase/client";
import { useHomeDemo } from "./design-gate";
import { firstName, profileInitial } from "./page-header-rules";
import "./page-header.css";

function useHeaderName() {
  const demo = useHomeDemo();
  const [name, setName] = useState("");
  useEffect(() => {
    let alive = true;
    let onboardingName = "";
    try { onboardingName = localStorage.getItem("husn:name") ?? ""; } catch { /* storage blocked */ }
    setName(firstName(onboardingName) || firstName(readTajweedProfile()?.name));
    void supabase.auth.getUser().then(({ data }) => {
      const full = data.user?.user_metadata?.["full_name"] ?? data.user?.user_metadata?.["name"];
      if (alive && firstName(full)) setName(firstName(full));
    }).catch(() => { /* Keep the existing device profile when account lookup is unavailable. */ });
    return () => { alive = false; };
  }, []);
  return demo ? "Ahmed" : name;
}

export function PageHeader({ title, subtitle, caption, children, showName = false, arabicSubtitle = false }: {
  title: string; subtitle?: string; caption?: string; showName?: boolean; arabicSubtitle?: boolean;
  children?: ReactNode;
}) {
  const name = useHeaderName();
  const initial = profileInitial(name);
  // no name yet: greet warmly anyway
  const secondLine = showName ? (name ? name.charAt(0).toUpperCase() + name.slice(1) : "Friend") : subtitle;
  return <header className="dv-page-header" data-testid="new-design-page-header">
    <h1>{title}</h1>
    {secondLine && <p className={arabicSubtitle ? "dv-header-arabic" : "dv-header-name"} {...(arabicSubtitle ? { lang: "ar", dir: "rtl" as const } : {})}>{secondLine}</p>}
    {caption && !secondLine && <p className="dv-header-caption">{caption}</p>}
    {children}
    <Link to="/app/settings" aria-label="Settings" className="dv-profile-avatar">
      {initial ? <span aria-hidden="true">{initial}</span> : <UserRound size={21} strokeWidth={1.5} aria-hidden="true"/>}
    </Link>
  </header>;
}