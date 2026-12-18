import { useCallback, useEffect, useRef, useState } from "react";
import { episodes, type Episode } from "./stories/episodes";
import { defaultStageTheme, isStageTheme, stageThemes, type StageThemeId } from "./stories/stageThemes";
import { prepareAudio, stopAudio } from "./stories/storyAudio";
import { trackFilter, trackStory, type StartSource } from "./stories/storyAnalytics";
import "./stories/gallery.css";

import { StoryPlayer } from "./stories/StoryPlayer";
type Run = { episode: Episode; source: StartSource; id: string };
function PlayMark() {
  return <span className="play-mark" aria-hidden="true" />;
}
function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d="M3 9h4l5-4v14l-5-4H3z" />
      {on ? (
        <path d="M15 8q4 4 0 8m3-11q7 7 0 14" />
      ) : (
        <path d="m16 9 6 6m0-6-6 6" />
      )}
    </svg>
  );
}
const themeStorageKey = (id: string) => "studiocltd.stageTheme." + id;
const themeIds = Object.keys(stageThemes).filter(isStageTheme);
const categories = ["All", ...new Set(episodes.map(ep => ep.section))];

export default function App() {
  const [category, setCategory] = useState("All");
  const visibleEpisodes = category === "All" ? episodes : episodes.filter(ep => ep.section === category);
  const [run, setRun] = useState<Run | null>(null);
  const [inGallery, setInGallery] = useState(true);
  const [ended, setEnded] = useState(false);
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem("studiocltd.storySound") !== "off";
    } catch {
      return true;
    }
  });
  const [themeChoices, setThemeChoices] = useState<Partial<Record<string, StageThemeId>>>(() => {
    const choices: Partial<Record<string, StageThemeId>> = {};
    try {
      for (const ep of episodes) {
        const saved = localStorage.getItem(themeStorageKey(ep.id));
        if (isStageTheme(saved)) choices[ep.id] = saved;
      }
    } catch { /* The story defaults apply when storage is unavailable. */ }
    return choices;
  });
  const completed = useRef(false),
    lastCard = useRef<string | null>(null);
  const episode = run?.episode;
  const theme = (episode && (themeChoices[episode.id] ?? episode.theme)) ?? defaultStageTheme;
  const chooseTheme = (choice: StageThemeId) => {
    if (!episode) return;
    setThemeChoices(previous => ({ ...previous, [episode.id]: choice }));
    try {
      localStorage.setItem(themeStorageKey(episode.id), choice);
    } catch { /* The preference still applies for this session. */ }
  };
  const next = episode && episodes[episodes.indexOf(episode) + 1];
  const start = (ep: Episode, source: StartSource) => {
    stopAudio();
    if (sound) prepareAudio();
    const id =
      globalThis.crypto?.randomUUID?.() ??
      Date.now().toString(36) + Math.random().toString(36).slice(2);
    completed.current = false;
    lastCard.current = ep.id;
    setEnded(false);
    setInGallery(false);
    setRun({ episode: ep, source, id });
    trackStory("story_start", ep, source, id);
  };
  const gallery = () => {
    stopAudio();
    setCategory("All");
    setInGallery(true);
    setEnded(false);
    requestAnimationFrame(() =>
      document.getElementById("pick-" + lastCard.current)?.focus(),
    );
  };
  const finish = useCallback(() => {
    if (!run || completed.current) return;
    completed.current = true;
    setEnded(true);
    trackStory("story_complete", run.episode, run.source, run.id);
  }, [run]);
  const toggleSound = () => {
    if (sound) stopAudio();
    else prepareAudio();
    setSound(!sound);
    try {
      localStorage.setItem("studiocltd.storySound", sound ? "off" : "on");
    } catch { /* The preference still applies when storage is unavailable. */ }
  };
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stopAudio();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stopAudio();
    };
  }, []);
  return (
    <main className={inGallery ? "story-site" : "story-site in-stage"}>
      <header className="mast">
        <button
          className="wordmark"
          aria-label="StudioCLTD — All Stories"
          onClick={gallery}
        >
          <span className="studio-icon" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          Studio<span>CLTD</span>
        </button>
        <div className="mast-tools">
          {!inGallery && !ended && episode && (
            <div className="theme-control" role="group" aria-label="Stage theme">
              {themeIds.map(id => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === theme}
                  onClick={() => chooseTheme(id)}
                >
                  {stageThemes[id].label}
                </button>
              ))}
            </div>
          )}
          <button
            className="all-link"
            onClick={gallery}
            aria-current={inGallery ? "page" : undefined}
          >
            All Stories
          </button>
          <button
            className="sound-control"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Mute sound" : "Enable sound"}
          >
            <SoundIcon on={sound} />
            <span>Sound {sound ? "on" : "off"}</span>
          </button>
        </div>
      </header>
      {inGallery && (
        <section className="gallery">
          <div className="gallery-intro">
            <div className="genre">
              <i />
              Interactive horror-comedy
            </div>
            <h1>
              All Stories<span>.</span>
            </h1>
            <div className="category-filters" role="group" aria-label="Filter stories by category">
              {categories.map(name => (
                <button key={name} type="button" aria-pressed={category === name}
                  aria-controls="story-grid" aria-label={name === "All" ? "Show all stories" : "Show " + name + " stories"}
                  onClick={() => { setCategory(name); trackFilter(name); }}>
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="stories" id="story-grid">
            {visibleEpisodes.map((ep) => (
              <button
                className="story-card"
                id={"pick-" + ep.id}
                key={ep.id}
                onClick={() => start(ep, "all_stories")}
                aria-label={"Play " + ep.section + " · " + ep.title}
              >
                <div className="poster">
                  <img src={ep.poster} alt="" />
                  <span className="poster-play">
                    <PlayMark />
                  </span>
                </div>
                <div className="card-body">
                  <div className="section-name">{ep.section}</div>
                  <h2>{ep.title}</h2>
                  <span className="card-arrow" aria-hidden="true">
                    ↗
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      {inGallery && (
        <footer className="gallery-footer">
          <span>© 2026 Crystal The Developer Inc. · Stories by Crystal Lewis</span>
          <a href="https://www.crystalthedeveloper.ca/" target="_blank" rel="noopener noreferrer">
            crystalthedeveloper.ca ↗
          </a>
        </footer>
      )}
      {run && (
        <StoryPlayer
          runId={run.id}
          active={!ended && !inGallery}
          episode={run.episode}
          theme={theme}
          sound={sound}
          onComplete={finish}
        />
      )}
      {ended && !inGallery && (
        <section className="stage end-frame" aria-label={episode!.title}>
          <div className="credits">
            <div className="section-name">The end</div>
            <h2>{episode!.title}</h2>
            <div className="end-actions">
              {next && (
                <button
                  className="yellow"
                  onClick={() => start(next, "next_story")}
                >
                  <PlayMark />
                  Play {next.section}
                </button>
              )}
              {episode?.endLink && (
                <a className="yellow" href={episode.endLink.href}>
                  {episode.endLink.label}
                </a>
              )}
              <button
                className={next || episode?.endLink ? "secondary" : "yellow"}
                onClick={() => start(episode!, "replay")}
              >
                Replay
              </button>
              <button className="secondary" onClick={gallery}>
                All Stories
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
