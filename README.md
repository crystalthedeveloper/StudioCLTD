# StudioCLTD

StudioCLTD is an interactive horror-comedy story gallery built with React, TypeScript, Vite, and React Three Fiber. Pick an episode from **All Stories** to meet a tuxedoed villain who demonstrates a spectacularly bad website decision. Each episode plays out in two shots on the same cinematic stage.

## Run locally

Use Node.js 22.13 or later in the 22.x series and npm. Start the development server from the project root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For deployment, serve the contents of `dist/` at the site root so the absolute asset URLs resolve. Vercel uses the build command and output directory in `vercel.json`.

## Episodes

| Order | Section | Story |
| --- | --- | --- |
| 1 | Quick Fix | The Missing Button |
| 2 | Urgent Fix | Site Offline |
| 3 | Performance | The Giant Hero Image |
| 4 | Accessibility | Invisible Text |
| 5 | Site Improvement | The Missing Redirect |
| 6 | Tips | Make Clicks Confusing |
| 7 | Value | Surprise Fees & Confusion |
| 8 | Offers | Stay Away From Crystal |

## Player controls

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Advance after the shot finishes | Right arrow | Click or tap the right half, or swipe left |
| Return to shot one, or restart it if already there | Left arrow | Click or tap the left half, or swipe right |
| Choose a story, toggle sound, or use an end-screen action | Tab to the control and press Enter | Click or tap the control |

The arrows flank the shot counter above the captions. The right chevron glows yellow when the next shot is available. The last shot finishes automatically. The end screen offers **Replay**, **All Stories**, and the next episode when one exists. Offers ends with the link to Crystal’s offers. The sound preference persists across visits, and every spoken line has a caption. During a story, use the **Dark / Winter** pill in the top HUD to change its stage theme. The choice is saved per story in local storage and applies to replays and future visits.

## How a story plays

- **Gallery and navigation.** `src/App.tsx` renders the cards in episode order, starts a new run for each selection or replay, and keeps the stage mounted when switching stories. `src/stories/StoryPlayer.tsx` handles keyboard, pointer and touch input, captions, and the per-shot clock.
- **Episode definitions.** `src/stories/episodes.ts` holds each story’s ID, title, combined narration and two wall states. Shot one shows the sabotage, then switches to the red result halfway through the recording. Muted playback uses the same timing from the caption duration. Shot two holds that result through the shared finale.
- **Stage and typography.** `StoryStage.tsx`, `StageRoom.tsx` and `StageEffects.tsx` provide the camera, amber and cyan lighting, local night environment, reflections and post-processing. The gallery headings, card titles and end controls use the bundled Trade Winds font through `gallery.css`. `GlassDisplay.tsx` draws code, URLs, headlines and error numbers directly into a canvas texture using the same monospace family as the subtitle captions.
- **Loading and motion.** The gallery loads first. Opening a story loads the shared stage and its Three.js engine, shader and math chunks. The camera follows pointer movement gently and honours reduced-motion preferences. `FinaleFire.tsx` adds smoke, embers and red backlighting during the signature ending.
- **Audio and performance.** `storyAudio.ts` plays the voice MP3 on one media element. During narration, the shot follows the media clock. Muted playback uses the authored caption duration. Wall typing, cursor impacts and warnings trigger quiet Web Audio effects on the frame of the visible action. All use the global sound toggle.
- **Villain animation.** `villainSpeech.ts` blends the GLB’s `idle`, `point`, `talk`, and `iloveit` actions over 0.25 seconds. The villain points at the wall action and talks during narration. The voice analyser and `villainGaze.ts` add head and upper-body emphasis. On shot two, `iloveit.mp3` accompanies “Mwah-ha-ha! LOVE IT!” The player waits for the return to idle before cutting to black.

## Add an episode

1. Add an entry to the ordered `stories` array in `src/stories/episodes.ts`. Supply a stable `id`, section, title, recording filename, exact caption and recording duration in seconds.
2. Save the opening voiceover in `public/audio/` and the poster as `public/stories/<id>.webp`. Each story inherits the same second shot and `iloveit.mp3`.
3. Define the opening wall’s `setup` and `result`. A dashboard card takes a `headline` and `detail`. For custom artwork, extend `Screen` and the renderer in `GlassDisplay.tsx`.
4. Place the entry where it belongs in the sequence. The gallery and Next Story button follow array order. If the offers CTA should remain exclusive to the last episode, move its `endLink` to that entry.
5. Extend the episode expectations in `scripts/check-story-gallery.mjs`, including the card count, next-story chain, captions, audio and final link. Check both voiced and muted playback.

## Stage themes

The saved palettes, lighting, fog, floor material, smoke and optional snow settings live in `src/stories/stageThemes.ts`. Add a named preset there to make it available in the stage selector. The Winter preset also defines `snowCover` for procedural floor frost, snowdrifts, a sculpted snow cap and ice crystals on the display.

To assign a preset to a story, set its optional `theme` field in `src/stories/episodes.ts`. For example, Offers uses `theme: "winter"`. Stories without a theme use `dark-studio`, and a viewer's saved choice takes precedence for that story. Gallery posters show the authored default theme. Both themes share the red smoke and ember finale during `iloveit.mp3`.

## Analytics

The root mounts Vercel Web Analytics and Speed Insights. Enable both for the Vercel project and deploy. The gallery emits `Filter Selected`, `Story Started` and `Story Completed` with readable category and story labels. Starts also identify All Stories, Next Story or Replay.

Set `VITE_SITE_ORIGIN` to the preferred production origin for canonical and social metadata. The default uses Vercel’s production project URL, falling back to `https://studio-cltd.vercel.app` locally.

`src/stories/storyAnalytics.ts` emits `story_start` when an episode is chosen and `story_complete` once when its final shot finishes. Both events include the following fields.

| Field | Meaning |
| --- | --- |
| `story_id` | Stable episode ID from the story definition |
| `start_source` | `all_stories`, `next_story`, or `replay` |
| `run_id` | ID shared by the start and completion of one viewing |

Set `VITE_GA_MEASUREMENT_ID` to a GA4 measurement ID before building to send events to Google Analytics. Without it, events are available in `window.dataLayer` for local inspection. Pair events by `run_id` to measure completions and group starts by `start_source` to distinguish gallery picks from replays.

## Production checks

Run these commands from a clean install to check lint, types and the production bundle, then serve that bundle locally. Leave `VITE_GA_MEASUREMENT_ID` unset in the test build so the suite can inspect local events without recording test traffic in GA4.

```sh
npm run lint
npm run typecheck
npm run build
npm run preview -- --port 4173 --strictPort
```

In a second terminal, run the browser suite against the preview.

```sh
npx playwright install chromium
GAME_TEST_URL=http://127.0.0.1:4173 npm run test:stories
```

Set `CHROME_EXECUTABLE` to use an installed Chrome binary in place of Playwright’s Chromium. Without `GAME_TEST_URL`, the suite targets the development server on port 5173. It opens every episode from All Stories and follows the next-story chain through the final offers link. It checks keyboard navigation, portrait touch and swipes, replay, captions, voice playback, synthesized effects and local analytics events. Set `STORY_QA_OUTPUT` to choose where the screenshots are written.
