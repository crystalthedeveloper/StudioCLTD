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
  | "booking"
  | "404"
  | "plugin-update"
  | "skipped-update"
  | "503";
export type Shot = {
  animationClip?: "talk" | "iloveit";
  gesture: "type" | "click" | "skip" | "look";
  before: Screen;
  after: Screen;
  changeAt: number;
  duration: number;
  caption: string;
  voice?: string;
  voiceAt?: number;
};
export type Episode = {
  id: string;
  section: string;
  title: string;
  poster: string;
  endLink?: { href: string; label: string };
  shots: readonly [Shot, Shot, Shot];
};

type StoryDefinition = Omit<Episode, "shots"> & {
  shots: readonly [Shot, Shot];
};

type DashboardStory = {
  id: string;
  section: string;
  title: string;
  audioPrefix: string;
  setup: WallCard;
  result: WallCard;
  captions: [string, string];
  durations: [number, number];
  endLink?: Episode["endLink"];
};

// Discover delivered recordings at build time. Dropping in a numbered MP3
// enables it on the next build, while unreleased lines use the caption clock.
declare const __STORY_VOICE_FILES__: string[];
const recordings = new Set(__STORY_VOICE_FILES__);
function dashboardStory(story: DashboardStory): StoryDefinition {
  const { setup, captions, durations } = story;
  const result = { ...story.result, alert: true };
  function voice(beat: number) {
    const filename = story.audioPrefix + "-" + beat + ".mp3";
    return recordings.has(filename) ? "/audio/" + filename : undefined;
  }
  return {
    id: story.id,
    section: story.section,
    title: story.title,
    poster: "/stories/" + story.id + ".webp",
    endLink: story.endLink,
    shots: [
      {
        gesture: "type",
        before: setup,
        after: setup,
        changeAt: 0.8,
        caption: captions[0],
        duration: durations[0],
        voice: voice(1),
      },
      {
        gesture: "click",
        before: setup,
        after: result,
        changeAt: 0.4,
        caption: captions[1],
        duration: durations[1],
        voice: voice(2),
      },
    ],
  };
}

const stories: readonly StoryDefinition[] = [
  {
    id: "missing-button",
    section: "Quick Fix",
    title: "The Missing Button",
    poster: "/stories/missing-button.webp",
    shots: [
      {
        gesture: "type",
        before: "link",
        after: "broken-link",
        changeAt: 2.7,
        duration: 6.75,
        caption:
          "Take a look... I just changed the URL to 'boook.' With three O's.",
        voice: "/audio/Quick-Fix-1.mp3",
      },
      {
        gesture: "click",
        before: "booking",
        after: "404",
        changeAt: 2.28,
        duration: 4.85,
        caption: "I love when users click this and get a 404. Ha-ha-ha!",
        voice: "/audio/Quick-Fix-2.mp3",
      },
    ],
  },
  {
    id: "site-offline",
    section: "Urgent Fix",
    title: "Site Offline",
    poster: "/stories/site-offline.webp",
    shots: [
      {
        gesture: "skip",
        before: "plugin-update",
        after: "skipped-update",
        changeAt: 2.0,
        duration: 3.7,
        caption: "See that critical plugin update? Let's just ignore it.",
        voice: "/audio/Urgent-Fix-1.mp3",
      },
      {
        gesture: "click",
        before: "skipped-update",
        after: "503",
        changeAt: 1.15,
        duration: 5.41,
        caption: "And boom—503, Site Offline. Ha-ha!",
        voice: "/audio/Urgent-Fix-2.mp3",
      },
    ],
  },
  dashboardStory({
    id: "giant-hero-image",
    section: "Performance",
    title: "The Giant Hero Image",
    audioPrefix: "Performance",
    setup: { headline: "HERO-BANNER.PNG", detail: "— 48.6 MB (UNCOMPRESSED)" },
    result: { headline: "LOAD TIME: 14.8s", detail: "· PERFORMANCE SCORE: 12" },
    captions: [
      "Look at this hero image—forty-eight megabytes uncompressed. Let's upload it straight to the homepage.",
      "Fourteen seconds to load on mobile. Users leave before the logo even shows up. Ha-ha-ha!",
    ],
    durations: [7.01, 6.43],
  }),
  dashboardStory({
    id: "missing-redirect",
    section: "Site Improvement",
    title: "The Missing Redirect",
    audioPrefix: "Improvement",
    setup: {
      headline: "REDESIGN DEPLOYED",
      detail: "· 301 REDIRECTS: 0 ACTIVE",
    },
    result: {
      headline: "GOOGLE SEARCH TRAFFIC: -82%",
      detail: "· BROKEN LINKS DETECTED",
    },
    captions: [
      "We redesigned the whole site and changed every page URL... without adding a single redirect.",
      "Every old Google link leads straight to a dead end. Ha-ha-ha!",
    ],
    durations: [6.4, 4.7],
  }),
  dashboardStory({
    id: "hidden-contact-info",
    section: "Tips",
    title: "Make Clicks Confusing",
    audioPrefix: "Tips",
    setup: { headline: "MENU: HIDDEN", detail: "· MYSTERY BUTTONS" },
    result: { headline: "VISITORS LOST: 94%", detail: "· ZERO CLICKS" },
    captions: [
      "Make clicks obvious? Nope—let's hide the menu.",
      "Nobody finds the page, everybody leaves. Ha-ha-ha!",
    ],
    durations: [3.71, 4.52],
  }),
  dashboardStory({
    id: "diy-shortcut",
    section: "Value",
    title: "Surprise Fees & Confusion",
    audioPrefix: "Value",
    setup: {
      headline: "PRICE: HIDDEN",
      detail: "· SURPRISE FEE AT CHECKOUT",
    },
    result: { headline: "CART ABANDONED", detail: "· TRUST: ZERO" },
    captions: [
      "No surprises? Let's sneak in a surprise fee at checkout.",
      "Instant confusion, zero trust. Ha-ha-ha!",
    ],
    durations: [4.05, 4.28],
  }),
  dashboardStory({
    id: "stay-away-from-crystal",
    section: "Offers",
    title: "Stay Away From Crystal",
    audioPrefix: "Offers",
    setup: {
      headline: "BLOCKED URL: crystalthedeveloper.ca",
      detail: "· WARNING: SHE FIXES THINGS",
    },
    result: { headline: "SPEED: FIXED · BUGS: GONE", detail: "· UPTIME: 100%" },
    captions: [
      "Whatever you do, stay away from crystalthedeveloper.ca. We like broken websites around here.",
      "All she's going to do is fix your site, speed it up, and make it work. Totally uncool. Ha-ha-ha!",
    ],
    durations: [6.5, 7.1],
  }),
  dashboardStory({
    id: "invisible-text",
    section: "Accessibility",
    title: "Invisible Text",
    audioPrefix: "Accessibility",
    setup: {
      headline: "BUTTON CONTRAST: #CCCCCC ON #FFFFFF",
      detail: "· ALT TAGS: 0",
      lowContrastButton: "Menu",
    },
    result: {
      headline: "ACCESSIBILITY AUDIT: FAILED",
      detail: "· SCREEN READERS: BLOCKED",
    },
    captions: [
      "Let's make the text light gray on a white background and skip every image alt tag.",
      "Half your visitors can't read a single word or click the menu. Ha-ha-ha!",
    ],
    durations: [5.41, 5.33],
    endLink: {
      href: "https://www.crystalthedeveloper.ca/offers",
      label: "Visit Crystal’s offers",
    },
  }),
];

// Authors supply the first two shots. Every episode ends on its last wall image.
export const episodes: readonly Episode[] = stories.map((story) => {
  const wall = story.shots[1].after;
  const ending: Shot = {
    gesture: "look",
    animationClip: "iloveit",
    before: wall,
    after: wall,
    changeAt: 0,
    duration: 3.0,
    voice: "/audio/iloveit.mp3",
    caption: "Mwah-ha-ha! LOVE IT!",
  };
  return { ...story, shots: [...story.shots, ending] };
});
