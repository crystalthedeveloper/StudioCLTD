import { CanvasTexture, Color, MathUtils, RepeatWrapping, SRGBColorSpace } from "three";
import type { SnowCover } from "./stageThemes";

export function noise(x: number, y: number, period?: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const hash = (a: number, b: number) => {
    if (period) {
      a %= period;
      b %= period;
    }
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const blend = (v: number) => v * v * (3 - 2 * v),
    u = blend(x - ix),
    v = blend(y - iy);
  return (
    (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) +
    (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v
  );
}

export function createFrostedFloor(cover: SnowCover) {
  const size = 512;
  const surfaces = Array.from({ length: 3 }, () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    return { canvas, context, image: context.createImageData(size, size) };
  });
  const [color, roughness, bump] = surfaces.map(surface => surface.image.data);
  const snow = new Color(cover.snowColor).convertLinearToSRGB();
  const ice = new Color(cover.iceColor).convertLinearToSRGB();
  const snowChannels = [snow.r, snow.g, snow.b];
  const iceChannels = [ice.r, ice.g, ice.b];
  const cutoff = 1 - cover.coverage;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const index = (y * size + x) * 4;
      const texture = noise(u * 96, v * 96, 96);
      const patches =
        0.43 * noise(u * 5, v * 5, 5) +
        0.27 * noise(u * 13, v * 13, 13) +
        0.18 * noise(u * 39, v * 39, 39) +
        0.12 * texture;
      const powder = MathUtils.smoothstep(patches, cutoff + 0.02, cutoff + 0.24);
      const grain = noise(x, y, size);
      const brightness = 0.77 + 0.16 * texture + 0.07 * grain;
      for (let channel = 0; channel < 3; channel++) {
        color[index + channel] = 255 * brightness *
          MathUtils.lerp(iceChannels[channel], snowChannels[channel], powder);
      }
      const rough = 255 * MathUtils.lerp(0.31 + 0.08 * texture, 0.86 + 0.12 * grain, powder);
      roughness[index] = roughness[index + 1] = roughness[index + 2] = rough;
      const height = 255 * (0.12 + 0.58 * powder + 0.11 * texture + 0.06 * grain);
      bump[index] = bump[index + 1] = bump[index + 2] = height;
      color[index + 3] = roughness[index + 3] = bump[index + 3] = 255;
    }
  }
  const textures = surfaces.map(({ canvas, context, image }, i) => {
    context.putImageData(image, 0, 0);
    const texture = new CanvasTexture(canvas);
    if (i === 0) texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(4, 4);
    texture.anisotropy = 4;
    return texture;
  });
  return { color: textures[0], roughness: textures[1], bump: textures[2] };
}

export function createGlassFrost() {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 480;
  const { width, height } = canvas;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = Math.min(x, width - 1 - x);
      const dy = Math.min(y, height - 1 - y);
      const edge = 1 - MathUtils.smoothstep(Math.min(dx, dy), 0, 22);
      const corner = 1 - MathUtils.smoothstep(Math.hypot(dx, dy), 12, 112);
      const clouds = noise(x * 0.045, y * 0.045);
      const grains = noise(x, y);
      const alpha = Math.max(edge * 0.30, corner * 0.48) * (0.35 + 0.65 * clouds) * (0.45 + 0.55 * grains);
      const index = (y * width + x) * 4;
      image.data[index] = image.data[index + 1] = image.data[index + 2] = 255;
      image.data[index + 3] = alpha * 255;
    }
  }
  context.putImageData(image, 0, 0);

  // Small fern-shaped ice crystals grow inward from each corner and fade at the tips.
  for (const sideX of [-1, 1]) {
    for (const sideY of [-1, 1]) {
      context.save();
      context.translate(sideX === 1 ? 0 : width, sideY === 1 ? 0 : height);
      context.scale(sideX, sideY);
      for (let i = 0; i < 4; i++) {
        const originX = 4 + i * 12;
        const originY = 4 + (3 - i) * 10;
        const angle = 0.24 + i * 0.28;
        const length = 24 + noise(i + sideX, 7 + sideY) * 28;
        context.save();
        context.translate(originX, originY);
        context.rotate(angle);
        const gradient = context.createLinearGradient(0, 0, length, 0);
        gradient.addColorStop(0, "rgba(255,255,255,.42)");
        gradient.addColorStop(1, "rgba(255,255,255,.025)");
        context.strokeStyle = gradient;
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(length, 0);
        for (let j = 1; j <= 5; j++) {
          const root = length * j / 7;
          const branch = (1 - j / 7) * 15;
          for (const direction of [-1, 1]) {
            context.moveTo(root, 0);
            context.lineTo(root + branch * 0.65, direction * branch);
            context.lineTo(root + branch * 0.95, direction * branch * 1.12);
          }
        }
        context.stroke();
        context.restore();
      }
      context.restore();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createSnowGrain() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const index = (y * canvas.width + x) * 4;
      const shade = 182 + 37 * noise(x / 8, y / 8, 16) + 36 * noise(x, y, 128);
      image.data[index] = image.data[index + 1] = image.data[index + 2] = shade;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}
