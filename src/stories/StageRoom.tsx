import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type RefObject } from "react";
import { Environment, MeshReflectorMaterial } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

import { FinaleFire } from "./FinaleFire";
import { StageSnow } from "./StageSnow";
import { createFrostedFloor, noise } from "./stageTextures";
import { getStageTheme, type StageThemeId } from "./stageThemes";

function surfaceTexture(mist: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = mist ? 128 : 256;
  const ctx = canvas.getContext("2d")!,
    image = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width,
        v = y / canvas.height,
        i = (y * canvas.width + x) * 4;
      const clouds =
        0.56 * noise(u * 8, v * 5) +
        0.29 * noise(u * 21, v * 14) +
        0.15 * noise(u * 62, v * 47);
      const shade = mist ? 255 : 85 + clouds * 108 + noise(x, y) * 27;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = shade;
      const envelope = Math.pow(
        Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
        1.65,
      );
      image.data[i + 3] = mist
        ? Math.round(255 * envelope * Math.max(0, (clouds - 0.33) * 2.2))
        : 255;
    }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!mist) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(6, 5);
  }
  return texture;
}

const crimsonMist = new Color("#dc2626");
const smokeLayers = [
  {
    position: [-0.65, 0.26, -1.91],
    size: [6.7, 0.85],
  },
  {
    position: [1.1, 0.46, -1.29],
    size: [3.7, 1.12],
  },
  {
    position: [0.71, 2.65, -0.95],
    size: [1.28, 3.1],
  },
] as const;

const floorBlur: [number, number] = [36, 16];

export function StageRoom({
  portrait,
  finale,
  actorX,
  weight,
  themeId,
  reducedMotion,
}: {
  portrait: boolean;
  finale: boolean;
  actorX: number;
  weight: RefObject<number>;
  themeId: StageThemeId;
  reducedMotion: RefObject<boolean>;
}) {
  const theme = getStageTheme(themeId);
  const layers = useMemo(() => smokeLayers.map((layer, i) => ({
    ...layer,
    ...theme.smoke[i],
    color: new Color(theme.smoke[i].color),
  })), [theme]);
  const concrete = useMemo(() => surfaceTexture(false), []);
  const smoke = useMemo(() => surfaceTexture(true), []);
  const snowCover = theme.snowCover;
  const frostedFloor = useMemo(
    () => snowCover ? createFrostedFloor(snowCover) : null,
    [snowCover],
  );
  const floorMaterial = useRef<ComponentRef<typeof MeshReflectorMaterial>>(null);
  useLayoutEffect(() => {
    if (floorMaterial.current) floorMaterial.current.needsUpdate = true;
  }, [frostedFloor]);
  useEffect(() => () => {
    if (frostedFloor) {
      frostedFloor.color.dispose();
      frostedFloor.roughness.dispose();
      frostedFloor.bump.dispose();
    }
  }, [frostedFloor]);
  const mist = useRef<Group>(null);
  useEffect(
    () => () => {
      concrete.dispose();
      smoke.dispose();
    },
    [concrete, smoke],
  );
  useFrame(({ clock }) => {
    if (!mist.current) return;
    mist.current.position.x = 0.14 * Math.sin(clock.elapsedTime * 0.14);
    const strength = finale ? (weight.current ?? 0) : 0;
    mist.current.children.forEach((child, i) => {
      const layer = layers[i];
      const sheet = child as Mesh<PlaneGeometry, MeshBasicMaterial>;
      sheet.material.color.lerpColors(
        layer.color,
        crimsonMist,
        strength * layer.tint,
      );
    });
  });
  return (
    <>
      {finale && <FinaleFire x={actorX} smoke={smoke} weight={weight} />}
      <color attach="background" args={[theme.background]} />
      <fogExp2 attach="fog" args={[theme.background, theme.fogDensity]} />
      {/* Serve Drei's Dikhololo Night HDR with the scene, including offline previews. */}
      <Environment
        files="/stories/dikhololo_night_1k.hdr"
        environmentIntensity={theme.environmentIntensity}
      />
      <spotLight
        position={[1.2, 4.1, -0.65]}
        {...theme.rimLight}
        angle={0.6}
        penumbra={0.84}
      />
      <directionalLight
        position={[1.45, 2.6, 3.6]}
        {...theme.keyLight}
      />
      <pointLight
        position={[-1.15, 1.7, -0.65]}
        {...theme.screenLight}
        distance={7}
      />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[24, 22]} />
        <MeshReflectorMaterial
          ref={floorMaterial}
          resolution={portrait ? 128 : 256}
          blur={floorBlur}
          {...theme.floor}
          map={frostedFloor?.color ?? concrete}
          roughnessMap={frostedFloor?.roughness ?? null}
          bumpMap={frostedFloor?.bump ?? concrete}
        />
      </mesh>
      <group>
        <mesh position={[0, 2.35, -3.0]}>
          <boxGeometry args={[13, 4.7, 0.18]} />
          <meshStandardMaterial
            map={concrete}
            bumpMap={concrete}
            bumpScale={0.04}
            color={theme.wall.color}
            roughness={0.91}
          />
        </mesh>
        {[-4, -2.75, 0.7, 2.7, 4.3].map((x) => (
          <group key={x} position={[x, 2.15, -2.75]}>
            <mesh>
              <boxGeometry args={[0.13, 4.3, 0.28]} />
              <meshStandardMaterial
                color={theme.wall.beam}
                roughness={0.66}
                metalness={0.3}
              />
            </mesh>
            <mesh position={[0.11, 0, 0]}>
              <boxGeometry args={[0.055, 4.3, 0.12]} />
              <meshStandardMaterial map={concrete} color={theme.wall.trim} />
            </mesh>
          </group>
        ))}
        {[0.24, 3.02, 3.5].map((y) => (
          <mesh key={y} position={[0, y, -2.83]}>
            <boxGeometry args={[13, 0.085, 0.18]} />
            <meshStandardMaterial
              color={theme.wall.rail}
              metalness={0.32}
              roughness={0.62}
            />
          </mesh>
        ))}
      </group>
      {theme.snow && (
        <StageSnow {...theme.snow} finale={finale} weight={weight} reducedMotion={reducedMotion} />
      )}
      <group name="Ground haze" ref={mist}>
        {layers.map((layer) => (
          <mesh key={layer.position[1]} position={layer.position}>
            <planeGeometry args={[...layer.size]} />
            <meshBasicMaterial
              map={smoke}
              color={layer.color}
              transparent
              opacity={layer.opacity}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
