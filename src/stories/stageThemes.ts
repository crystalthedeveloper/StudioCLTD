type SmokeStyle = {
  color: string;
  opacity: number;
  tint: number;
};

export type SnowCover = {
  snowColor: string;
  iceColor: string;
  frostColor: string;
  coverage: number;
};

type StageTheme = {
  label: string;
  background: string;
  fogDensity: number;
  environmentIntensity: number;
  rimLight: { color: string; intensity: number };
  keyLight: { color: string; intensity: number };
  screenLight: { color: string; intensity: number };
  floor: {
    color: string;
    mixBlur: number;
    mirror: number;
    mixStrength: number;
    roughness: number;
    metalness: number;
    bumpScale: number;
  };
  wall: { color: string; beam: string; trim: string; rail: string };
  smoke: readonly [SmokeStyle, SmokeStyle, SmokeStyle];
  snow?: { count: number; color: string; size: number; opacity: number };
  snowCover?: SnowCover;
};

export const stageThemes = {
  "dark-studio": {
    label: "Dark",
    background: "#05070a",
    fogDensity: 0.095,
    environmentIntensity: 0.24,
    rimLight: { color: "#ffaa44", intensity: 82 },
    keyLight: { color: "#ffe4c4", intensity: 2.15 },
    screenLight: { color: "#38bdf8", intensity: 9 },
    floor: {
      color: "#44515a",
      mixBlur: 0.85,
      mirror: 0.48,
      mixStrength: 1.25,
      roughness: 0.7,
      metalness: 0.19,
      bumpScale: 0.018,
    },
    wall: { color: "#36414a", beam: "#29333b", trim: "#303942", rail: "#242d32" },
    smoke: [
      { color: "#82b1bc", opacity: 0.18, tint: 0.55 },
      { color: "#aaa193", opacity: 0.17, tint: 0.55 },
      { color: "#d2a775", opacity: 0.29, tint: 0 },
    ],
  },
  winter: {
    label: "Winter",
    background: "#060d18",
    fogDensity: 0.095,
    environmentIntensity: 0.24,
    rimLight: { color: "#bae6fd", intensity: 82 },
    keyLight: { color: "#dcefff", intensity: 2.15 },
    screenLight: { color: "#7dd3fc", intensity: 9 },
    floor: {
      color: "#bae6fd",
      mixBlur: 0.88,
      mirror: 0.18,
      mixStrength: 0.57,
      roughness: 1,
      metalness: 0.07,
      bumpScale: 0.024,
    },
    wall: { color: "#283c52", beam: "#223447", trim: "#304961", rail: "#233849" },
    smoke: [
      { color: "#b3dce9", opacity: 0.23, tint: 0.8 },
      { color: "#8eb8d6", opacity: 0.2, tint: 0.8 },
      { color: "#bde8ff", opacity: 0.29, tint: 0.6 },
    ],
    snow: { count: 360, color: "#e0f2fe", size: 0.036, opacity: 0.8 },
    snowCover: {
      snowColor: "#e5edf3",
      iceColor: "#70818e",
      frostColor: "#def2ff",
      coverage: 0.72,
    },
  },
} satisfies Record<string, StageTheme>;

export type StageThemeId = keyof typeof stageThemes;
export const defaultStageTheme: StageThemeId = "dark-studio";

export function getStageTheme(id: StageThemeId): StageTheme {
  return stageThemes[id];
}

export function isStageTheme(value: string | null): value is StageThemeId {
  return value !== null && Object.prototype.hasOwnProperty.call(stageThemes, value);
}
