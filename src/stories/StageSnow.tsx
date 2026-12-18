import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Points } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, PointsMaterial } from "three";

export function StageSnow({
  count,
  color,
  size,
  opacity,
  finale,
  weight,
  reducedMotion,
}: {
  count: number;
  color: string;
  size: number;
  opacity: number;
  finale: boolean;
  weight: RefObject<number>;
  reducedMotion: RefObject<boolean>;
}) {
  const material = useRef<PointsMaterial>(null);
  const { flakes, positions } = useMemo(() => {
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * 8 - 4,
      y: Math.random() * 4.7,
      z: Math.random() * 4 - 2.6,
      speed: 0.16 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
    }));
    return {
      flakes,
      positions: new Float32Array(flakes.flatMap(({ x, y, z }) => [x, y, z])),
    };
  }, [count]);
  const shape = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(0.45, "rgba(255,255,255,.85)");
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => shape.dispose(), [shape]);
  const age = useRef(0);

  useFrame((_, dt) => {
    if (!reducedMotion.current) age.current += Math.min(dt, 0.1);
    const t = age.current;
    flakes.forEach((flake, i) => {
      positions[i * 3] = flake.x + 0.12 * Math.sin(t * 0.7 + flake.phase);
      positions[i * 3 + 1] = 4.7 - ((4.7 - flake.y + t * flake.speed) % 4.7);
    });
    if (material.current)
      material.current.opacity = opacity * (1 - (finale ? weight.current ?? 0 : 0));
  });

  return (
    <Points name="Falling snow" positions={positions} frustumCulled={false}>
      <pointsMaterial
        ref={material}
        map={shape}
        color={color}
        size={size}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </Points>
  );
}
