import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import { playWallSound, type SpeechState } from "./storyAudio";
import type { Episode, Screen, Shot, WallCard } from "./episodes";
import type { SnowCover } from "./stageThemes";
import { GlassFrost } from "./StageFrost";

const width = 1024,
  height = 640;
const cyan = "#a8efff",
  white = "#e8fbff",
  gold = "#ffdb62";
type Context = CanvasRenderingContext2D;

function label(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight = 500,
) {
  ctx.font = weight + " " + size + "px monospace";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function glassTemplate(section: string) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const glass = c.createLinearGradient(0, 0, width, height);
  glass.addColorStop(0, "#16313e");
  glass.addColorStop(0.29, "#091c26");
  glass.addColorStop(0.76, "#102631");
  glass.addColorStop(1, "#18353f");
  c.fillStyle = glass;
  c.fillRect(0, 0, width, height);
  c.strokeStyle = "#8acedd0d";
  c.lineWidth = 1;
  for (let x = 36; x < width; x += 108) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, height);
    c.stroke();
  }
  for (let y = 47; y < height; y += 95) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(width, y);
    c.stroke();
  }
  const code = [
    "if (link) {",
    "  href = path;",
    "}",
    "// route",
    "GET /",
    "await site();",
    "status.code",
    "return res;",
  ];
  c.save();
  c.beginPath();
  c.rect(15, 97, 97, 493);
  c.clip();
  for (let i = 0; i < 36; i++)
    label(
      c,
      code[(i * 3) % code.length],
      18 + (i % 3) * 4,
      105 + i * 15,
      11,
      i % 9 === 0 ? "#ba5e896b" : "#62bbcc5b",
    );
  c.restore();
  for (const [i, color] of ["#d27b78", "#e2b05f", "#82c9af"].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(30 + i * 20, 25, 5, 0, 2 * Math.PI);
    c.fill();
  }
  c.textAlign = "right";
  label(c, section.toUpperCase(), width - 34, 34, 20, "#96c9d2");
  c.textAlign = "left";
  c.fillStyle = "#b8f6ff43";
  c.fillRect(19, 52, width - 38, 1);
  for (let y = 0; y < height; y += 5) {
    c.fillStyle = "#07141b30";
    c.fillRect(0, y, width, 1);
  }
  return canvas;
}

function statusCard(
  c: Context,
  card: WallCard,
  portrait: boolean,
  flash: number,
  headline: string,
) {
  c.save();
  const top = portrait ? 75 : 147;
  const height = portrait ? 218 : 280;
  const center = 514;
  const accent = card.alert ? "#ff7970" : gold;
  c.beginPath();
  c.roundRect(114, top, 800, height, 17);
  c.fillStyle = card.alert ? "#381c25" : "#0b212c";
  c.fill();
  if (flash > 0) {
    c.fillStyle = "rgba(255, 67, 56, " + flash * 0.52 + ")";
    c.fill();
  }
  c.lineWidth = 3;
  c.strokeStyle = card.alert ? "#ff5955" : "#66c8dc";
  c.stroke();
  c.textAlign = "center";
  c.font = "700 58px monospace";
  const size = (text: string, maxWidth = 746) =>
    Math.min(58, Math.floor((58 * maxWidth) / c.measureText(text).width));
  const headlineSize = size(card.headline);
  const detailSize = size(card.detail, card.lowContrastButton ? 390 : 746);
  label(c, headline, center, top + height * 0.42, headlineSize, white, 700);
  c.fillStyle = card.alert ? "#cf5458" : "#426578";
  c.fillRect(144, top + height * 0.56, 740, 2);
  label(
    c,
    card.detail,
    card.lowContrastButton ? 345 : center,
    top + height * 0.83,
    detailSize,
    accent,
    700,
  );
  if (card.lowContrastButton) {
    const y = top + height * 0.62;
    const h = height * 0.31;
    c.beginPath();
    c.roundRect(566, y, 302, h, 10);
    c.fillStyle = "#FFFFFF";
    c.fill();
    c.textBaseline = "middle";
    label(c, card.lowContrastButton, 717, y + h / 2, 44, "#CCCCCC", 600);
  }
  c.restore();
}

// Visuals and audio both sample this shot clock, including on rewind and replay.
const keyInterval = 0.075;
const cursorApproach = 0.65;
function wallFrame(shot: Shot, t: number, duration: number) {
  const opening = shot.animationClip === "talk";
  const crashAt = duration / 2;
  const impact = opening && t >= crashAt;
  const setup = shot.before;
  let input = "";
  if (opening && setup === "link") input = "/boook";
  if (opening && typeof setup === "object") input = setup.headline;
  const start = 0.24;
  const interval = Math.min(keyInterval, crashAt * 0.68 / Math.max(1, input.length));
  const characters = Math.min(input.length, Math.max(0, Math.floor((t - start) / interval)));
  const edited = setup === "link" && characters === input.length;
  const skipped = opening && setup === "plugin-update" && t >= crashAt * 0.4;
  let state = setup;
  if (impact) state = shot.after;
  else if (edited) state = "broken-link";
  else if (skipped) state = "skipped-update";
  const typed = input && !impact && (setup !== "link" || t >= start)
    ? input.slice(0, characters) : undefined;
  const cursor = opening && t >= crashAt - cursorApproach && t < crashAt + 0.16;
  return { state, characters, typed, impact, cursor, skipped, crashAt };
}

function drawCursor(c: Context, shot: Shot, sinceImpact: number, portrait: boolean) {
  let x = 678,
    y = 389;
  if (typeof shot.before === "object") {
    x = shot.before.lowContrastButton ? 715 : 737;
    y = portrait ? 252 : 365;
  } else if (
    shot.before === "plugin-update" ||
    shot.before === "skipped-update"
  ) {
    x = 733;
    y = portrait ? 230 : 391;
  }
  const approach = Math.max(0, Math.min(1, -sinceImpact / cursorApproach));
  c.save();
  c.translate(x + approach * 124, y + approach * 85);
  if (sinceImpact >= 0) {
    c.strokeStyle = gold;
    c.globalAlpha = 1 - sinceImpact / 0.16;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 6 + sinceImpact * 105, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = gold;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(8, 46);
  c.lineTo(19, 31);
  c.lineTo(40, 26);
  c.closePath();
  c.fill();
  c.restore();
}

function draw(
  canvas: HTMLCanvasElement,
  template: HTMLCanvasElement,
  shot: Shot,
  frame: ReturnType<typeof wallFrame>,
  t: number,
  portrait: boolean,
) {
  const c = canvas.getContext("2d")!;
  c.drawImage(template, 0, 0);
  const { state, typed } = frame;
  if (typeof state !== "string") {
    const sinceChange = t - frame.crashAt;
    const flash =
      shot.before !== shot.after && sinceChange >= 0
        ? Math.max(0, 1 - sinceChange / 0.45)
        : 0;
    statusCard(c, state, portrait, flash, typed ?? state.headline);
    return;
  }
  const link = ["link", "broken-link", "404"].includes(state);
  const updateCard = state === "plugin-update" || state === "skipped-update";
  c.save();
  if (updateCard && portrait) c.translate(0, -42);
  c.strokeStyle = "#78d8edb0";
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(145, 102, 744, 108, 20);
  c.stroke();
  c.textAlign = "center";
  if (link) {
    label(c, "/book", 345, 173, 51, white, 650);
    label(c, "→", 494, 173, 52, cyan);
    label(
      c,
      typed ?? (state === "link" ? "/book" : "/boook"),
      695,
      173,
      51,
      gold,
      650,
    );
  } else {
    label(c, "CRITICAL PLUGIN UPDATE", 544, 170, 43, white, 700);
    c.beginPath();
    c.moveTo(198, 127);
    c.lineTo(228, 181);
    c.lineTo(168, 181);
    c.closePath();
    c.fillStyle = "#ffbc54";
    c.fill();
    label(c, "!", 198, 171, 34, "#35180c", 800);
  }
  c.restore();
  c.textAlign = "center";
  if (state === "404" || state === "503") {
    // Keep the error and subtitle left of the actor's head in portrait.
    const errorX = portrait ? 416 : 519;
    c.fillStyle = "#360e19";
    c.fillRect(142, 243, 744, 315);
    // Stagger the colour channels and a few narrow image slices around a crisp core.
    for (const [offset, color] of [
      [-6, "#ff3b9e"],
      [6, "#35eaff"],
      [0, "#ff777a"],
    ] as const)
      label(c, state, errorX + offset, 445, 212, color, 800);
    for (const [y, dx] of [
      [318, -10],
      [352, 8],
      [411, -13],
    ]) {
      c.drawImage(canvas, 170, y, 692, 4, 170 + dx, y, 692, 4);
    }
    label(
      c,
      state === "404" ? "PAGE NOT FOUND" : "SITE OFFLINE",
      errorX,
      529,
      46,
      white,
      650,
    );
    if (
      frame.impact && t - frame.crashAt < 0.27
    ) {
      const y = 260 + (Math.floor(t * 43) % 11) * 16;
      c.drawImage(canvas, 100, y, 800, 14, 122, y, 800, 14);
    }
  } else if (link) {
    label(c, "Book Now", 518, 394, 100, white, 650);
    label(
      c,
      "LINK EDITOR",
      518,
      503,
      31,
      cyan,
    );
  } else {
    const skipped = state === "skipped-update";
    // On narrow stages the actor crosses the lower right of the glass.
    // Keep the full status badge immediately under the heading.
    c.save();
    if (portrait) c.translate(0, -159);
    c.fillStyle = "#09141b";
    c.strokeStyle = "#415864";
    c.beginPath();
    c.roundRect(145, portrait ? 333 : 239, 744, portrait ? 121 : 250, 16);
    c.fill();
    c.stroke();
    c.textAlign = "left";
    if (!portrait) label(c, "> plugin.status", 178, 305, 32, cyan);
    c.textAlign = "center";
    c.save();
    c.shadowColor = skipped ? "#ff5128" : "#f7ac39";
    c.shadowBlur = skipped ? 21 : 7;
    c.strokeStyle = skipped ? "#ff8444" : "#987746";
    c.fillStyle = skipped ? "#54251f" : "#29291d";
    c.beginPath();
    c.roundRect(171, 343, 692, 95, 10);
    c.fill();
    c.stroke();
    c.restore();
    label(
      c,
      skipped ? "SKIPPED — v1.0.2 (UNPATCHED)" : "v1.0.2 UPDATE AVAILABLE",
      517,
      402,
      38,
      skipped ? "#ffd473" : white,
      700,
    );
    c.restore();
  }
  c.textAlign = "left";
  const sheen = c.createLinearGradient(0, 0, width, 80);
  sheen.addColorStop(0, "#e5ffff0a");
  sheen.addColorStop(0.32, "#dcffff00");
  sheen.addColorStop(0.74, "#dcffff09");
  sheen.addColorStop(1, "#dcffff00");
  c.fillStyle = sheen;
  c.fillRect(0, 0, width, height);
}

export function GlassDisplay({
  audible,
  active,
  episode,
  beat,
  elapsed,
  speech,
  snowCover,
}: {
  audible: RefObject<boolean>;
  active: boolean;
  episode: Episode;
  beat: number;
  elapsed: RefObject<number>;
  speech: RefObject<SpeechState>;
  snowCover?: SnowCover;
}) {
  const portrait = useThree(
    (state) => state.size.width / state.size.height < 0.85,
  );
  const template = useMemo(
    () => glassTemplate(episode.section),
    [episode.section],
  );
  const display = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, texture };
  }, []);
  const previous = useRef("");
  const shown = useRef<Screen>();
  const played = useRef({ characters: 0, impact: false, skipped: false });
  useLayoutEffect(() => {
    played.current = { characters: 0, impact: false, skipped: false };
    shown.current = undefined;
    previous.current = "";
  }, [active, elapsed]);
  useEffect(() => () => display.texture.dispose(), [display]);
  useFrame(() => {
    if (!active || document.hidden) return;
    const t = elapsed.current ?? 0,
      shot = episode.shots[beat];
    const duration = speech.current?.voice?.duration || shot.duration;
    const frame = wallFrame(shot, t, duration);
    const key = [
      frame.characters,
      frame.typed === undefined,
      episode.id,
      portrait,
      beat,
      Math.floor(Math.min(t, frame.crashAt + 0.72) * 16),
    ].join("/");
    const state = frame.state;
    if (key === previous.current && shown.current === state) return;
    shown.current = state;
    previous.current = key;
    draw(display.canvas, template, shot, frame, t, portrait);
    if (frame.cursor)
      drawCursor(display.canvas.getContext("2d")!, shot, t - frame.crashAt, portrait);
    const last = played.current;
    const added = frame.characters - last.characters;
    if (audible.current) {
      // Group characters revealed in the same render without stacking transients.
      for (let i = 0; i < added; i++) playWallSound("key", (i / added) * 0.018);
      if (frame.skipped && !last.skipped) playWallSound("click");
      if (frame.impact && !last.impact) {
        playWallSound("click");
        playWallSound("alert");
      }
    }
    last.characters = Math.max(last.characters, frame.characters);
    last.impact ||= frame.impact;
    last.skipped ||= frame.skipped;
    display.texture.needsUpdate = true;
  });
  const w = 2.65,
    h = 1.66;
  return (
    <group name="Holographic glass">
      <mesh position-z={-0.054}>
        <boxGeometry args={[w + 0.095, h + 0.095, 0.087]} />
        <meshStandardMaterial
          color="#263742"
          metalness={0.57}
          roughness={0.29}
        />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={display.texture} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[(side * (w + 0.015)) / 2, 0, 0.003]}>
            <boxGeometry args={[0.012, h + 0.035, 0.022]} />
            <meshBasicMaterial color={[0.47, 1.65, 2.25]} />
          </mesh>
          <mesh position={[0, (side * (h + 0.015)) / 2, 0.003]}>
            <boxGeometry args={[w + 0.025, 0.012, 0.022]} />
            <meshBasicMaterial color={[0.47, 1.65, 2.25]} />
          </mesh>
        </group>
      ))}
      <mesh position-z={0.017}>
        <boxGeometry args={[w + 0.036, h + 0.036, 0.018]} />
        <meshPhysicalMaterial
          color="#b2e6fa"
          transparent
          opacity={0.045}
          metalness={0.08}
          roughness={0.55}
          depthWrite={false}
        />
      </mesh>
      {snowCover && <GlassFrost width={w} height={h} cover={snowCover} />}
    </group>
  );
}
