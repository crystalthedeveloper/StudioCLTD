import {
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Group, MathUtils, Vector3 } from "three";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyNaturalMaterials } from "../characters/naturalMaterials";
import { StageEffects } from "./StageEffects";
import { StageRoom } from "./StageRoom";
import { GlassDisplay } from "./GlassDisplay";
import { createVillainGaze } from "./villainGaze";
import { createVillainSpeech } from "./villainSpeech";
import type { SpeechState } from "./storyAudio";
import type { Episode } from "./episodes";
import { getStageTheme, type StageThemeId } from "./stageThemes";
import { SnowDrifts } from "./StageFrost";

const restingYaw = -0.56;
// The iloveit shoulder line puts the chest about 1.06 radians left of local +Z.
const finaleChestCorrection = 1.06;

type StageProps = {
  active: boolean;
  audible: RefObject<boolean>;
  episode: Episode;
  theme: StageThemeId;
  beat: number;
  elapsed: RefObject<number>;
  speech: RefObject<SpeechState>;
  onReady: () => void;
};

function Performance({
  episode,
  theme,
  beat,
  elapsed,
  speech,
  active,
  audible,
  onReady,
}: StageProps) {
  const model = useGLTF("/characters/villain.glb?v=talking-jaw");
  const actor = useMemo(() => {
    const clone = cloneRig(model.scene);
    applyNaturalMaterials(clone);
    return clone;
  }, [model.scene]);
  const cameraPosition = useMemo(() => new Vector3(), []);
  const panelPosition = useMemo(() => new Vector3(), []);
  const gaze = useRef<ReturnType<typeof createVillainGaze>>();
  const { size, camera, pointer } = useThree();
  const actorContainer = useRef<Group>(null);
  const finaleWeight = useRef(0);
  const reducedMotion = useRef(false);
  const aspect = size.width / Math.max(1, size.height);
  const portrait = aspect < 0.85;
  const shot = episode.shots[beat];
  const performance = useRef<ReturnType<typeof createVillainSpeech>>();
  const spread = MathUtils.clamp(aspect, 0.42, 2.1);
  const x = 0.09 + spread * 0.28;
  const panelScale = portrait
    ? Math.min(0.65, aspect * 1.03)
    : MathUtils.clamp(aspect * 0.6, 0.65, 1.08);
  const panelX = portrait ? -spread * 0.51 : -spread * 0.43;
  const panelY = portrait ? 2.24 : 1.46;
  const panelZ = -1.55;
  const snowCover = getStageTheme(theme).snowCover;
  const baseY = portrait ? 1.62 : 1.5;
  const targetY = portrait ? 1.56 : 1.29;
  useLayoutEffect(() => {
    camera.position.set(0.33, baseY, portrait ? 3.75 : 3.24);
    camera.lookAt(0, targetY, 0);
    camera.updateMatrixWorld();
  }, [camera, portrait, baseY, targetY, active]);
  useLayoutEffect(() => {
    if (!active) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => { reducedMotion.current = preference.matches; };
    const center = () => { pointer.set(0, 0); };
    // The full-screen navigation layer sits above the canvas and receives the pointer events.
    const track = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return center();
      pointer.set(
        MathUtils.clamp(2 * event.clientX / size.width - 1, -1, 1),
        MathUtils.clamp(1 - 2 * event.clientY / size.height, -1, 1),
      );
    };
    syncPreference();
    preference.addEventListener("change", syncPreference);
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerdown", track, { passive: true });
    document.documentElement.addEventListener("pointerleave", center);
    window.addEventListener("blur", center);
    return () => {
      center();
      preference.removeEventListener("change", syncPreference);
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
      document.documentElement.removeEventListener("pointerleave", center);
      window.removeEventListener("blur", center);
    };
  }, [active, pointer, size.width, size.height]);
  useLayoutEffect(() => {
    if (!active) return;
    const current = createVillainSpeech(actor, model.animations);
    performance.current = current;
    gaze.current = createVillainGaze(actor);
    onReady();
    return () => {
      current.dispose();
      performance.current = undefined;
      gaze.current = undefined;
    };
  }, [active, actor, model.animations, onReady]);
  useFrame((state, dt) => {
    const t = elapsed.current ?? 0;
    if (!performance.current || !speech.current) return;
    const phase = state.clock.elapsedTime * 0.6;
    const dx = reducedMotion.current ? 0 :
      state.pointer.x * (portrait ? 0.14 : 0.32) + 0.018 * Math.sin(phase);
    const dy = reducedMotion.current ? 0 :
      state.pointer.y * (portrait ? 0.09 : 0.18) + 0.012 * Math.sin(phase * 0.8);
    const step = Math.min(dt, 0.1);
    camera.position.x = MathUtils.damp(camera.position.x, 0.33 + dx, 5, step);
    camera.position.y = MathUtils.damp(camera.position.y, baseY + dy, 5, step);
    camera.lookAt(0, targetY, 0);
    camera.updateMatrixWorld();
    const pointing = shot.animationClip === "talk" && t < 1.15;
    const pointPhase = pointing ? t / 1.15 : undefined;
    const emphasis = performance.current.update(
      dt,
      speech.current,
      shot,
      pointPhase,
    );
    finaleWeight.current = performance.current.finaleWeight;
    state.camera.getWorldPosition(cameraPosition);
    const root = actorContainer.current;
    if (root) {
      const cameraYaw = Math.atan2(cameraPosition.x - root.position.x, cameraPosition.z - root.position.z);
      root.rotation.y = MathUtils.lerp(restingYaw, cameraYaw + finaleChestCorrection, finaleWeight.current);
    }
    const panel = panelPosition.set(panelX, panelY, panelZ);
    const glance = pointing
      ? MathUtils.smoothstep(t, 0, 0.2) * (1 - MathUtils.smoothstep(t, 0.7, 1.15))
      : 0;
    gaze.current?.(
      dt,
      cameraPosition,
      panel,
      glance,
      emphasis,
    );
  }, -1);
  return (
    <>
      <StageRoom
        portrait={portrait}
        finale={active && shot.animationClip === "iloveit"}
        actorX={x}
        weight={finaleWeight}
        themeId={theme}
        reducedMotion={reducedMotion}
      />
      {snowCover && (
        <SnowDrifts cover={snowCover} panelX={panelX} panelZ={panelZ} panelScale={panelScale} />
      )}
      <group
        position={[panelX, panelY, panelZ]}
        rotation={[0, 0.43, -0.014]}
        scale={panelScale}
      >
        <GlassDisplay
          audible={audible}
          active={active}
          episode={episode}
          beat={beat}
          elapsed={elapsed}
          speech={speech}
          snowCover={snowCover}
        />
      </group>
      <StageEffects />
      <group ref={actorContainer} position={[x, 0.015, 0.3]} rotation-y={restingYaw}>
        <primitive object={actor} />
      </group>
    </>
  );
}

export default function StoryStage(props: StageProps) {
  return (
    <Canvas
      frameloop={props.active ? "always" : "never"}
      dpr={[1, 1.25]}
      camera={{ fov: 33, near: 0.04, far: 28 }}
      gl={{ antialias: true, alpha: false, powerPreference: "low-power" }}
    >
      <Suspense fallback={null}>
        <Performance {...props} />
      </Suspense>
    </Canvas>
  );
}
