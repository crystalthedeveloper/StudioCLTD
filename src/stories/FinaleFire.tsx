import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  PointLight,
  Sprite,
  Texture,
} from "three";

// Stable offsets keep the plume continuous across renders and replays.
function seeds(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    phase: (i * 0.618034 + 0.13) % 1,
    angle: i * 2.39996,
    speed: 0.17 + ((i * 0.137) % 0.17),
  }));
}
const clouds = seeds(12);
const sparks = seeds(40);

export function FinaleFire({
  smoke,
  x,
  weight,
}: {
  smoke: Texture;
  x: number;
  weight: RefObject<number>;
}) {
  const root = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  const cloudGroup = useRef<Group>(null);
  const emberGroup = useRef<Group>(null);
  const age = useRef(0);
  const emberShape = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "white");
    glow.addColorStop(0.3, "rgba(255,255,255,.9)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 32, 32);
    return new CanvasTexture(canvas);
  }, []);

  useEffect(() => () => emberShape.dispose(), [emberShape]);

  useFrame((_, dt) => {
    const strength = weight.current ?? 0;
    root.current!.visible = strength > 0;
    if (!strength) {
      age.current = 0;
      return;
    }
    age.current += Math.min(dt, 0.1);
    const t = age.current;
    light.current!.intensity = strength * (8 + 2 * Math.sin(t * 2.2));
    clouds.forEach(({ phase, angle, speed }, i) => {
      const life = (phase + t * speed) % 1;
      const puff = cloudGroup.current!.children[i] as Sprite;
      puff.position.set(
        Math.cos(angle) * (0.31 + life * 0.35) + 0.09 * Math.sin(t + angle),
        0.25 + life * 2.35,
        -0.2 + 0.13 * Math.sin(angle),
      );
      puff.scale.setScalar(0.7 + life * 0.85);
      puff.material.rotation = angle + 0.13 * t;
      puff.material.opacity = 0.69 * strength * Math.sin(Math.PI * life);
    });
    sparks.forEach(({ phase, angle, speed }, i) => {
      const life = (phase + t * speed * 1.65) % 1;
      const ember = emberGroup.current!.children[i] as Sprite;
      ember.position.set(
        Math.cos(angle) * (0.35 + life * 0.42) +
          0.045 * Math.sin(t * 2 + angle),
        0.2 + life * 2.48,
        0.1 * Math.sin(angle),
      );
      ember.material.opacity = strength * Math.sin(Math.PI * life);
    });
  });
  return (
    <group
      ref={root}
      name="Finale fire"
      position={[x, 0, -0.24]}
      visible={false}
    >
      <pointLight
        ref={light}
        color="#ff3621"
        position={[0.34, 1.38, 0.05]}
        intensity={0}
        distance={4}
      />
      <group ref={cloudGroup}>
        {clouds.map((_, i) => (
          <sprite key={i}>
            <spriteMaterial
              map={smoke}
              color={i % 2 ? "#dc2626" : "#7f1d1d"}
              transparent
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>
      <group ref={emberGroup}>
        {sparks.map((_, i) => (
          <sprite key={i} scale={[0.02, 0.044, 1]}>
            <spriteMaterial
              map={emberShape}
              color={i % 3 ? "#f97316" : "#ef4444"}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
    </group>
  );
}
