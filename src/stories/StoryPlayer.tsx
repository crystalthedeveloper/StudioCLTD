import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Episode } from "./episodes";
import { defaultStageTheme, getStageTheme } from "./stageThemes";
import { BeatVoice, stopAudio, type SpeechState } from "./storyAudio";

const StoryStage = lazy(() => import("./StoryStage"));

export function StoryPlayer({
  episode,
  runId,
  active,
  sound,
  onComplete,
}: {
  episode: Episode;
  runId: string;
  active: boolean;
  sound: boolean;
  onComplete: () => void;
}) {
  const theme = episode.theme ?? defaultStageTheme;
  const [selection, setSelection] = useState({ runId, beat: 0 });
  const beat = selection.runId === runId ? selection.beat : 0;
  const [ready, setReady] = useState(false),
    [canAdvance, setCanAdvance] = useState(false);
  // Each mounted shot keeps its own clock while the 3D renderer switches scenes.
  const elapsed = useMemo(() => ({ current: 0 }), [runId, selection]),
    position = useRef(0),
    unlocked = useRef(false);
  const audible = useRef(sound);
  const speech = useRef<SpeechState>({
    captionTalking: false,
    atRest: true,
    voice: null,
  });
  const shot = episode.shots[beat];
  useLayoutEffect(() => {
    position.current = 0;
    unlocked.current = false;
    setCanAdvance(false);
  }, [runId]);
  const mounted = useCallback(() => setReady(true), []);

  useLayoutEffect(() => {
    audible.current = sound;
    if (!sound) stopAudio();
  }, [sound]);

  const move = useCallback(
    (step: number) => {
      const next = Math.max(0, position.current + step);
      if (
        !active ||
        !ready ||
        next >= episode.shots.length ||
        (step > 0 && !unlocked.current)
      )
        return;
      position.current = next;
      unlocked.current = false;
      setCanAdvance(false);
      stopAudio();
      setSelection({ runId, beat: next });
    },
    [episode, ready, runId, active],
  );

  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        !["ArrowRight", "ArrowLeft"].includes(event.key)
      )
        return;
      event.preventDefault();
      if (!event.repeat) move(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active, move]);

  useEffect(() => {
    if (!active || !ready) return;
    const voice = new BeatVoice(shot.voice, shot.animationClip === "iloveit");
    let frame = 0,
      previous = 0,
      finished = false;
    speech.current = {
      captionTalking: !audible.current,
      atRest: false,
      voice,
    };
    function visibility() {
      previous = 0;
      if (document.hidden) stopAudio();
    }
    function tick(now: number) {
      if (position.current !== beat) return;
      if (!document.hidden) {
        const before = elapsed.current;
        let t = before + (previous ? (now - previous) / 1000 : 0);
        previous = now;
        if (audible.current) {
          if (voice.state === "ready" || voice.state === "paused")
            voice.start(t);
          // Pause the wall clock while buffering, then follow the actual recording.
          if (voice.state === "starting") t = before;
          if (voice.state === "playing") t = voice.time;
        }
        elapsed.current = t;
        const captionTimed = !audible.current || voice.state === "failed";
        speech.current.captionTalking = captionTimed && t < shot.duration;
        const beatDone = captionTimed ? t >= shot.duration : voice.state === "ended";
        // The signature ending cuts to black after the actor settles.
        const settled = beat !== episode.shots.length - 1 || speech.current.atRest;
        if (!finished && beatDone && settled) {
          finished = true;
          if (beat === episode.shots.length - 1) {
            onComplete();
            return;
          }
          unlocked.current = true;
          setCanAdvance(true);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      speech.current = { captionTalking: false, atRest: true, voice: null };
      voice.dispose();
      cancelAnimationFrame(frame);
      stopAudio();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, runId, ready, shot, beat, episode, onComplete, elapsed]);

  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  return (
    <section
      className="stage"
      style={{ visibility: active ? "visible" : "hidden", backgroundColor: getStageTheme(theme).background }}
      data-stage-theme={theme}
      aria-hidden={!active}
      aria-label={episode.section + " · " + episode.title}
    >
      <Suspense fallback={null}>
        <StoryStage
          audible={audible}
          active={active}
          episode={episode}
          theme={theme}
          beat={beat}
          elapsed={elapsed}
          speech={speech}
          onReady={mounted}
        />
      </Suspense>
      {!ready && (
        <div className="loading-story" role="status">
          Loading scene…
        </div>
      )}
      <div
        className="stage-navigation"
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          const start = pointer.current;
          pointer.current = null;
          if (!start || start.id !== e.pointerId) return;
          const dx = e.clientX - start.x,
            dy = e.clientY - start.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3)
            move(dx < 0 ? 1 : -1);
          else if (Math.hypot(dx, dy) < 18)
            move(e.clientX < e.currentTarget.clientWidth / 2 ? -1 : 1);
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
      />
      <div className="stage-footer">
        <nav className="shot-controls" aria-label="Shot navigation">
          <button className="edge back" aria-label={beat === 0 ? "Replay first shot" : "Previous shot"}
            aria-keyshortcuts="ArrowLeft" aria-disabled={!ready} onClick={() => move(-1)}>
            <svg aria-hidden="true" width="12" height="20" viewBox="0 0 18 30">
              <path d="M15 3 3 15l12 12" stroke="currentColor" strokeWidth="2" fill="none" />
            </svg>
          </button>
          <div className="shot-count">SHOT {beat + 1} OF {episode.shots.length}</div>
          <button className="edge next" aria-label="Next shot" aria-keyshortcuts="ArrowRight"
            aria-disabled={!canAdvance} onClick={() => move(1)}>
            <svg aria-hidden="true" width="12" height="20" viewBox="0 0 18 30">
              <path d="M3 3l12 12L3 27" stroke="currentColor" strokeWidth="2" fill="none" />
            </svg>
          </button>
        </nav>
        <div className="subtitles" aria-live="polite">
          {ready && <span>{shot.caption}</span>}
        </div>
      </div>
    </section>
  );
}
