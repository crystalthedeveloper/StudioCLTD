export type StartSource = "all_stories" | "next_story" | "replay";
type EventName = "story_start" | "story_complete";
declare global { interface Window {dataLayer?: unknown[]; gtag?: (...args: unknown[])=>void;} }
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID;
export function trackStory(event: EventName, story_id: string, start_source: StartSource, run_id: string) {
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
