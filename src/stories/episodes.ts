import { defaultStageTheme, type StageThemeId } from "./stageThemes";

export type WallCard = {
  headline: string;
  detail: string;
  alert?: boolean;
  lowContrastButton?: string;
};
export type Screen =
  | WallCard
  | "link"
  | "broken-link"
  | "404"
  | "plugin-update"
  | "skipped-update"
  | "503";
export type Shot = {
  animationClip: "talk" | "iloveit";
  before: Screen;
  after: Screen;
  duration: number;
  caption: string;
  voice: string;
};
export type Episode = {
  id: string;
  section: string;
  title: string;
  poster: string;
  theme?: StageThemeId;
  endLink?: { href: string; label: string };
  shots: readonly [Shot, Shot];
};

type StoryDefinition = Omit<Episode, "shots" | "poster"> & {
  setup: Screen;
  result: Screen;
  recording: string;
  duration: number;
  caption: string;
};

const stories: readonly StoryDefinition[] = [
  {
    id: "missing-button",
    section: "Quick Fix",
    title: "The Missing Button",
    recording: "Quick-Fix.mp3",
    duration: 9.718,
    caption: "Take a look... I changed the URL to 'boook' with three O's—and when users click it, boom, 404. Ha-ha-ha!",
    setup: "link",
    result: "404",
  },
  {
    id: "site-offline",
    section: "Urgent Fix",
    title: "Site Offline",
    recording: "Urgent-Fix.mp3",
    duration: 7.549,
    caption: "See that critical plugin update? Let's ignore it—and boom, 503 Site Offline. Ha-ha-ha!",
    setup: "plugin-update",
    result: "503",
  },
  {
    id: "giant-hero-image",
    section: "Performance",
    title: "The Giant Hero Image",
    recording: "Performance.mp3",
    duration: 8.202,
    caption: "Let's upload a forty-eight megabyte banner image—fourteen seconds to load, and visitors leave before it shows up. Ha-ha-ha!",
    setup: { headline: "HERO-BANNER.PNG", detail: "— 48.6 MB (UNCOMPRESSED)" },
    result: { headline: "LOAD TIME: 14.8s", detail: "· PERFORMANCE SCORE: 12" },
  },
  {
    id: "invisible-text",
    section: "Accessibility",
    title: "Invisible Text",
    recording: "Accessibility.mp3",
    duration: 7.628,
    caption: "Light gray text on a white background with zero alt tags—half your visitors can't read a single word. Ha-ha-ha!",
    setup: {
      headline: "BUTTON CONTRAST: #CCCCCC ON #FFFFFF",
      detail: "· ALT TAGS: 0",
      lowContrastButton: "Menu",
    },
    result: {
      headline: "ACCESSIBILITY AUDIT: FAILED",
      detail: "· SCREEN READERS: BLOCKED",
    },
  },
  {
    id: "missing-redirect",
    section: "Site Improvement",
    title: "The Missing Redirect",
    recording: "Improvement.mp3",
    duration: 7.158,
    caption: "We redesigned the site with zero redirects—so every old Google link hits a dead end. Ha-ha-ha!",
    setup: {
      headline: "REDESIGN DEPLOYED",
      detail: "· 301 REDIRECTS: 0 ACTIVE",
    },
    result: {
      headline: "GOOGLE SEARCH TRAFFIC: -82%",
      detail: "· BROKEN LINKS DETECTED",
    },
  },
  {
    id: "hidden-contact-info",
    section: "Tips",
    title: "Make Clicks Confusing",
    recording: "Tips.mp3",
    duration: 7.889,
    caption: "Make clicks obvious? Nope—let's hide the menu so nobody finds the page and everybody leaves. Ha-ha-ha!",
    setup: { headline: "MENU: HIDDEN", detail: "· MYSTERY BUTTONS" },
    result: { headline: "VISITORS LOST: 94%", detail: "· ZERO CLICKS" },
  },
  {
    id: "diy-shortcut",
    section: "Value",
    title: "Surprise Fees & Confusion",
    recording: "Value.mp3",
    duration: 8.202,
    caption: "No surprises? Let's sneak a surprise fee into checkout—instant confusion, zero trust. Ha-ha-ha!",
    setup: {
      headline: "PRICE: HIDDEN",
      detail: "· SURPRISE FEE AT CHECKOUT",
    },
    result: { headline: "CART ABANDONED", detail: "· TRUST: ZERO" },
  },
  {
    id: "stay-away-from-crystal",
    section: "Offers",
    theme: "winter",
    title: "Stay Away From Crystal",
    recording: "Offers.mp3",
    duration: 9.482,
    caption: "Stay away from crystalthedeveloper.ca—all she's going to do is fix your site and make it work. Totally uncool. Ha-ha-ha!",
    setup: {
      headline: "BLOCKED URL: crystalthedeveloper.ca",
      detail: "· WARNING: SHE FIXES THINGS",
    },
    result: { headline: "SPEED: FIXED · BUGS: GONE", detail: "· UPTIME: 100%" },
    endLink: { href: "https://www.crystalthedeveloper.ca/offers", label: "Visit Crystal’s offers" },
  },
];

export const episodes: readonly Episode[] = stories.map(({ id, section, title, endLink, setup, result, caption, duration, recording, theme = defaultStageTheme }) => {
  const error = typeof result === "object" ? { ...result, alert: true } : result;
  return {
    id, section, title, endLink, theme,
    poster: "/stories/" + id + ".webp",
    shots: [
      { before: setup, after: error, caption, duration, voice: "/audio/" + recording, animationClip: "talk" },
      {
        before: error, after: error, duration: 3.004,
        caption: "Mwah-ha-ha! LOVE IT!", voice: "/audio/iloveit.mp3", animationClip: "iloveit",
      },
    ],
  };
});
