import { createFileRoute } from "@tanstack/react-router";
import { HomeDashboard } from "@/components/home/HomeDashboard";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Home, Sahih Al-Adhkar" },
      { name: "description", content: "Your daily deen: prayer times, Quran, adhkar, duas and today's goals." },
      { property: "og:title", content: "Home, Sahih Al-Adhkar" },
      { property: "og:description", content: "A companion for your daily deen, with Quran, prayer times and remembrance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomeDashboard,
});
