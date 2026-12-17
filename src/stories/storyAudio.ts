const effects = new Set<AudioBufferSourceNode>();
let context: AudioContext | undefined;
let media: HTMLAudioElement | undefined;
let analyser: AnalyserNode | undefined;
let currentVoice: BeatVoice | undefined;

// First play on this element happens inside the user's gesture, including on iOS.
// A silent PCM sample unlocks it before the stage and the first MP3 are ready.
const silentSample =
  "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQIAAAAAAA==";

export function prepareAudio() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
    if (!media) {
      media = new Audio();
      media.preload = "auto";
      media.volume = 0.93;
      analyser = context.createAnalyser();
      analyser.fftSize = 256;
      context
        .createMediaElementSource(media)
        .connect(analyser)
        .connect(context.destination);
      media.src = silentSample;
      void media.play().catch(() => {});
    }
  } catch {
    /* Timed captions support playback without Web Audio. */
  }
}

export type SpeechState = {
  captionTalking: boolean;
  atRest: boolean;
  voice: BeatVoice | null;
};

// A low, filtered noise bed with a little bass and sparse crackle. Keep it
// outside the speech analyser so it cannot drive the actor's facial emphasis.
let fireNoise: AudioBuffer | undefined;
function startFire(audio: AudioContext) {
  if (!fireNoise) {
    const rate = audio.sampleRate;
    fireNoise = audio.createBuffer(1, rate * 2, rate);
    const samples = fireNoise.getChannelData(0);
    let low = 0,
      crackle = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = Math.random() * 2 - 1;
      low += 0.018 * (noise - low);
      crackle = Math.random() < 3 / rate ? 0.08 : crackle * 0.993;
      const t = i / rate;
      samples[i] =
        (low * 1.3 + 0.15 * Math.sin(2 * Math.PI * 63 * t) + noise * crackle) *
        (0.75 + 0.25 * Math.sin(Math.PI * t));
    }
  }
  const source = audio.createBufferSource();
  const level = audio.createGain();
  source.buffer = fireNoise;
  source.loop = true;
  source.connect(level).connect(audio.destination);
  const now = audio.currentTime;
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(0.22, now + 0.24);
  source.start();
  source.onended = () => {
    effects.delete(source);
    source.disconnect();
    level.disconnect();
  };
  return (fade: boolean) => {
    // A mute or navigation during the release must also silence its tail.
    effects.add(source);
    const end = audio.currentTime;
    level.gain.cancelScheduledValues(end);
    level.gain.setValueAtTime(Math.min(1, (end - now) / 0.24) * 0.22, end);
    level.gain.linearRampToValueAtTime(0, end + (fade ? 0.24 : 0.008));
    source.stop(end + (fade ? 0.24 : 0.008));
  };
}

export class BeatVoice {
  state: "ready" | "starting" | "playing" | "paused" | "ended" | "failed" =
    "ready";
  private listeners?: AbortController;
  private attempt = 0;
  private releaseFire?: (fade: boolean) => void;
  constructor(
    readonly url: string,
    private readonly finale = false,
  ) {}

  private stopFire(fade = false) {
    this.releaseFire?.(fade);
    this.releaseFire = undefined;
  }

  get analyser() {
    return this.state === "playing" && currentVoice === this
      ? analyser
      : undefined;
  }
  get time() {
    return currentVoice === this ? (media?.currentTime ?? 0) : 0;
  }
  get duration() {
    const d =
      currentVoice === this && media && media.currentSrc === media.src
        ? media.duration
        : 0;
    return d && Number.isFinite(d) ? d : 0;
  }

  start(offset: number) {
    const audio = media;
    if (!audio) {
      this.state = "failed";
      return;
    }
    if (currentVoice !== this) {
      currentVoice?.dispose();
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- the shared media element has one playback owner.
      currentVoice = this;
      this.listeners = new AbortController();
      const options = { signal: this.listeners.signal };
      audio.addEventListener(
        "playing",
        () => {
          if (!audio.paused && this.state !== "ended") {
            this.state = "playing";
            if (this.finale && context && !document.hidden)
              this.releaseFire ??= startFire(context);
          }
        },
        options,
      );
      audio.addEventListener(
        "waiting",
        () => {
          if (!audio.paused) {
            this.state = "starting";
            this.stopFire();
          }
        },
        options,
      );
      audio.addEventListener(
        "pause",
        () => {
          if (audio.paused && !audio.ended && this.state === "playing") {
            this.state = "paused";
            this.stopFire();
          }
        },
        options,
      );
      audio.addEventListener(
        "ended",
        () => {
          if (audio.ended) {
            this.state = "ended";
            this.stopFire(true);
          }
        },
        options,
      );
      audio.addEventListener(
        "error",
        () => {
          this.state = "failed";
          this.stopFire();
        },
        options,
      );
      audio.src = this.url;
    }
    if (this.duration && offset >= this.duration) {
      this.state = "ended";
      return;
    }
    const attempt = ++this.attempt;
    this.state = "starting";
    audio.currentTime = Math.max(0, offset);
    void audio.play().catch(() => {
      if (attempt === this.attempt && currentVoice === this)
        this.state = "failed";
    });
  }
  pause() {
    this.stopFire();
    if (
      currentVoice !== this ||
      this.state === "ended" ||
      this.state === "failed"
    )
      return;
    this.attempt++;
    media?.pause();
    this.state = "paused";
  }
  dispose() {
    this.stopFire();
    this.listeners?.abort();
    this.attempt++;
    if (currentVoice === this) {
      media?.pause();
      currentVoice = undefined;
    }
  }
}

type WallSound = "key" | "click" | "alert";
const buffers = new Map<WallSound, AudioBuffer>();

// Short mono transients, mixed quietly on a separate path from the voice analyser.
function synthesize(audio: AudioContext, kind: WallSound) {
  const duration = { key: 0.029, click: 0.041, alert: 0.18 }[kind];
  const buffer = audio.createBuffer(
    1,
    Math.ceil(duration * audio.sampleRate),
    audio.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let previousNoise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / audio.sampleRate;
    const noise = Math.random() * 2 - 1;
    const snap = (noise - previousNoise) * 0.5;
    previousNoise = noise;
    let signal: number;
    if (kind === "key") {
      signal =
        (0.045 * Math.sin(2 * Math.PI * 1530 * t) + 0.038 * snap) *
        Math.exp(-t * 175);
    } else if (kind === "click") {
      const bounce = Math.max(0, t - 0.009);
      signal =
        snap *
        (0.22 * Math.exp(-t * 440) +
          (t >= 0.009 ? 0.1 * Math.exp(-bounce * 260) : 0));
    } else {
      const phase = 2 * Math.PI * (158 * t - 155 * t * t);
      signal =
        (0.069 * Math.tanh(2.6 * Math.sin(phase)) + 0.035 * snap) *
        (0.75 + 0.25 * Math.cos(t * 155)) *
        Math.exp(-t * 17);
    }
    samples[i] = signal * Math.min(1, t / 0.001, (duration - t) / 0.004);
  }
  return buffer;
}

export function playWallSound(kind: WallSound, delay = 0) {
  if (!context || context.state !== "running" || document.hidden) return;
  let buffer = buffers.get(kind);
  if (!buffer) {
    buffer = synthesize(context, kind);
    buffers.set(kind, buffer);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  effects.add(source);
  source.onended = () => {
    effects.delete(source);
    source.disconnect();
  };
  source.start(context.currentTime + delay);
}

export function stopAudio() {
  for (const source of effects) source.stop();
  effects.clear();
  currentVoice?.pause();
}
