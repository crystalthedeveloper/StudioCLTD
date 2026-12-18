import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, SphereGeometry } from "three";
import { createGlassFrost, createSnowGrain, noise } from "./stageTextures";
import type { SnowCover } from "./stageThemes";

const backDrifts = [
  { x: -4.1, z: -2.52, scale: [0.9, 0.22, 0.48], yaw: 0.21 },
  { x: -2.7, z: -2.56, scale: [0.71, 0.25, 0.40], yaw: -0.3 },
  { x: -1.72, z: -2.69, scale: [0.55, 0.13, 0.34], yaw: 0.1 },
  { x: -0.2, z: -2.56, scale: [0.91, 0.19, 0.43], yaw: 0.34 },
  { x: 1.45, z: -2.55, scale: [0.72, 0.23, 0.38], yaw: -0.2 },
  { x: 2.78, z: -2.52, scale: [0.93, 0.29, 0.48], yaw: 0.18 },
  { x: 4.1, z: -2.64, scale: [0.69, 0.16, 0.35], yaw: -0.18 },
] as const;

const panelDrifts = [
  { x: -1.03, z: -0.13, scale: [0.55, 0.18, 0.34], yaw: 0.29 },
  { x: -0.35, z: -0.17, scale: [0.44, 0.10, 0.29], yaw: -0.12 },
  { x: 0.48, z: -0.26, scale: [0.63, 0.19, 0.32], yaw: 0.38 },
] as const;

function driftGeometry() {
  const geometry = new SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const variation = noise((x + 1) * 2.6, (z + 1) * 2.6);
    const spread = 0.87 + variation * 0.25;
    positions.setXYZ(i, x * spread, Math.pow(y, 1.65) * (0.72 + variation * 0.48), z * spread);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function SnowDrifts({
  cover,
  panelX,
  panelZ,
  panelScale,
}: {
  cover: SnowCover;
  panelX: number;
  panelZ: number;
  panelScale: number;
}) {
  const geometry = useMemo(driftGeometry, []);
  const grain = useMemo(createSnowGrain, []);
  const material = useMemo(() => new MeshStandardMaterial({
    color: cover.snowColor,
    roughness: 0.92,
    metalness: 0.02,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.016,
  }), [cover.snowColor, grain]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => grain.dispose(), [grain]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <group name="Accumulated snow">
      {backDrifts.map(drift => (
        <mesh
          key={drift.x}
          geometry={geometry}
          material={material}
          position={[drift.x, -0.005, drift.z]}
          rotation-y={drift.yaw}
          scale={drift.scale}
        />
      ))}
      <group position={[panelX, 0, panelZ]} rotation-y={0.43}>
        {panelDrifts.map(drift => (
          <mesh
            key={drift.x}
            geometry={geometry}
            material={material}
            position={[drift.x * panelScale, -0.005, drift.z]}
            rotation-y={drift.yaw}
            scale={drift.scale}
          />
        ))}
      </group>
    </group>
  );
}

function snowCapGeometry(width: number, height: number) {
  const geometry = new BufferGeometry();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const segments = 46;
  const sides = 12;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = (t - 0.5) * (width + 0.12);
    const taper = Math.min(1, Math.sin(t * Math.PI) * 8);
    const ridge = 0.026 + 0.017 * noise(t * 13, 1.2);
    const depth = 0.075 + 0.018 * noise(t * 17, 4.3);
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * Math.PI * 2;
      vertices.push(
        x,
        height / 2 + 0.043 + 0.012 * Math.sin(t * 36) + Math.cos(angle) * ridge * taper,
        -0.025 + Math.sin(angle) * depth * taper,
      );
      uvs.push(t, j / sides);
      if (i < segments && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function GlassFrost({
  width,
  height,
  cover,
}: {
  width: number;
  height: number;
  cover: SnowCover;
}) {
  const cap = useMemo(() => snowCapGeometry(width, height), [width, height]);
  const frost = useMemo(createGlassFrost, []);
  const grain = useMemo(createSnowGrain, []);
  useEffect(() => () => cap.dispose(), [cap]);
  useEffect(() => () => frost.dispose(), [frost]);
  useEffect(() => () => grain.dispose(), [grain]);
  return (
    <group name="Frozen display frame">
      <mesh geometry={cap}>
        <meshStandardMaterial
          color={cover.snowColor}
          roughness={0.91}
          metalness={0.02}
          map={grain}
          bumpMap={grain}
          bumpScale={0.006}
        />
      </mesh>
      <mesh position-z={0.031}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={frost}
          color={cover.frostColor}
          roughness={0.88}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
