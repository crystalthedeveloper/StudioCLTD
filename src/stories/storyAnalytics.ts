import { track } from "@vercel/analytics";
import type { Episode } from "./episodes";

export type StartSource = "all_stories" | "next_story" | "replay";
type EventName = "story_start" | "story_complete";
declare global { interface Window {dataLayer?: unknown[]; gtag?: (...args: unknown[])=>void;} }
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID;
const sourceLabels: Record<StartSource, string> = {
  all_stories: "All Stories", next_story: "Next Story", replay: "Replay",
};

export function trackFilter(category: string) {
  track("Filter Selected", { category });
}

export function trackStory(event: EventName, episode: Episode, start_source: StartSource, run_id: string) {
  const story_id = episode.id;
  const details = { story: episode.section + " · " + episode.title, category: episode.section };
  if (event === "story_start") track("Story Started", { ...details, source: sourceLabels[start_source] });
  else track("Story Completed", details);
  const data={story_id,start_source,run_id};
  const layer=window.dataLayer ??= [];
  if (measurementId && /^G-[A-Z0-9]+$/.test(measurementId)) {
    if (!window.gtag) {
      // eslint-disable-next-line prefer-rest-params -- gtag queues Arguments objects in the data layer.
      window.gtag=function(){layer.push(arguments);};
      const tag=document.createElement("script");
      tag.async=true; tag.src="https://www.googletagmanager.com/gtag/js?id="+measurementId;
      document.head.append(tag);
      window.gtag("js",new Date());
      window.gtag("config",measurementId);
    }
    window.gtag("event",event,{...data,send_to:measurementId});
  } else layer.push({event,...data});
}
