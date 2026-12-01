import React, { useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";
import type { Vec3 } from "../lib/camera";
import { GlowSprite } from "./Glow";

export type WindowShape = "rounded" | "squarish";

/** Rounded rectangle outline; r = 0.5 * min(w, h) gives a stadium (the modern airliner window look). */
export const roundedRect = (w: number, h: number, r: number): THREE.Shape => {
  const rr = Math.min(r, w / 2, h / 2);
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rr);
  s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + h);
  s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr);
  s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
};

const PHI = (14 * Math.PI) / 180; // window row sits 14 degrees above the equator, facing the camera side (+z)

export interface FuselageLayout {
  xs: number[]; // window centres along the length
  w: number;
  h: number;
  hatchX: number;
  hatchW: number;
  hatchH: number;
}

export const fuselageLayout = (length: number, radius: number, windows: number): FuselageLayout => {
  const margin = length * 0.14;
  const span = length - 2 * margin;
  const xs = Array.from({ length: windows }, (_, i) => -length / 2 + margin + (windows === 1 ? span / 2 : (span * i) / (windows - 1)));
  return { xs, w: radius * 0.32, h: radius * 0.42, hatchX: length / 2 - margin * 0.55, hatchW: radius * 0.46, hatchH: radius * 0.56 };
};

/** Point on the skin: x along the fuselage, (dx, dy) in the plane of the skin around the window row. */
const skinPoint = (radius: number, x: number, dx: number, dy: number, lift = 0.004): Vec3 => [
  x + dx,
  (radius + lift) * Math.sin(PHI) + dy * Math.cos(PHI),
  (radius + lift) * Math.cos(PHI) - dy * Math.sin(PHI),
];

/** Corner (squarish) or perimeter (rounded) hot-spot positions of a window, in fuselage-local coordinates. */
export const stressPoints = (radius: number, cx: number, w: number, h: number, shape: WindowShape): Vec3[] => {
  if (shape === "squarish")
    return [
      skinPoint(radius, cx, -w / 2, -h / 2),
      skinPoint(radius, cx, w / 2, -h / 2),
      skinPoint(radius, cx, w / 2, h / 2),
      skinPoint(radius, cx, -w / 2, h / 2),
    ];
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return skinPoint(radius, cx, (Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2);
  });
};

const WindowDecal: React.FC<{ shape: WindowShape; w: number; h: number; radius: number; x: number }> = ({ shape, w, h, radius, x }) => {
  const r = shape === "rounded" ? 0.5 * Math.min(w, h) : 0.03 * Math.min(w, h);
  const glass = useMemo(() => new THREE.ShapeGeometry(roundedRect(w, h, r)), [w, h, r]);
  const frame = useMemo(() => new THREE.ShapeGeometry(roundedRect(w * 1.22, h * 1.16, r * 1.15)), [w, h, r]);
  const p = skinPoint(radius, x, 0, 0, 0.003);
  const q = skinPoint(radius, x, 0, 0, 0.007);
  return (
    <group>
      <mesh geometry={frame} position={p} rotation={[-PHI, 0, 0]}>
        <meshStandardMaterial color="#c9ccd1" roughness={0.5} />
      </mesh>
      <mesh geometry={glass} position={q} rotation={[-PHI, 0, 0]}>
        <meshStandardMaterial color="#1d3350" roughness={0.12} metalness={0.2} />
      </mesh>
    </group>
  );
};

export interface FuselageProps {
  length?: number;
  radius?: number;
  windows?: number;
  shape?: WindowShape;
  /** 0 = relaxed, 1 = normal cabin pressure, 2 = double. Swells the skin a few percent. */
  pressure?: number;
  position?: Vec3;
  rotation?: Vec3;
  color?: string;
  /** add the larger squarish escape-hatch opening near the right end */
  hatch?: boolean;
  /** highlight a window's corners: index into the row, or -1 for the hatch */
  stress?: { window: number; intensity: number; color?: string } | null;
  /** crack growing from the top-right corner of a window (or the hatch with -1), progress 0..1 */
  crack?: { window: number; progress: number } | null;
  cut?: "none" | "left" | "right"; // which end shows a cutaway ring (for split halves)
}

/** Toy airliner fuselage section lying along X, windows facing +z (towards the camera).
 *  Windows are decals, so the same section shows rounded or squarish openings. */
export const Fuselage: React.FC<FuselageProps> = ({
  length = 6.2,
  radius = 1.1,
  windows = 9,
  shape = "rounded",
  pressure = 0,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = "#f2f0ea",
  hatch = false,
  stress = null,
  crack = null,
  cut = "none",
}) => {
  const lay = useMemo(() => fuselageLayout(length, radius, windows), [length, radius, windows]);
  const s = 1 + 0.035 * pressure;
  const stressTarget = stress
    ? stress.window < 0
      ? { x: lay.hatchX, w: lay.hatchW, h: lay.hatchH, shape: "squarish" as WindowShape }
      : { x: lay.xs[stress.window] ?? 0, w: lay.w, h: lay.h, shape }
    : null;
  const pts = stressTarget ? stressPoints(radius, stressTarget.x, stressTarget.w, stressTarget.h, stressTarget.shape) : [];
  const crackBase = crack
    ? crack.window < 0
      ? skinPoint(radius, lay.hatchX, lay.hatchW / 2, lay.hatchH / 2, 0.012)
      : skinPoint(radius, lay.xs[crack.window] ?? 0, lay.w / 2, lay.h / 2, 0.012)
    : null;

  return (
    <group position={position} rotation={rotation}>
      <group scale={[1, s, s]}>
        {/* skin */}
        <mesh rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius, length, 72, 1, true]} />
          <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} side={THREE.DoubleSide} />
        </mesh>
        {/* cutaway rings at the section ends */}
        {cut !== "right" ? (
          <mesh position={[-length / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[radius * 0.93, radius * 1.002, 72]} />
            <meshStandardMaterial color="#8d949c" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        ) : null}
        {cut !== "left" ? (
          <mesh position={[length / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[radius * 0.93, radius * 1.002, 72]} />
            <meshStandardMaterial color="#8d949c" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        ) : null}
        {/* windows */}
        {lay.xs.map((x, i) => (
          <WindowDecal key={i} shape={shape} w={lay.w} h={lay.h} radius={radius} x={x} />
        ))}
        {hatch ? <WindowDecal shape="squarish" w={lay.hatchW} h={lay.hatchH} radius={radius} x={lay.hatchX} /> : null}
        {/* stress hot spots */}
        {stress && stressTarget
          ? pts.map((p, i) => (
              <GlowSprite
                key={i}
                color={stress.color ?? "#ff7a3d"}
                size={stressTarget.shape === "squarish" ? 0.95 * radius : 0.55 * radius}
                opacity={Math.min(1, stress.intensity * (stressTarget.shape === "squarish" ? 1 : 0.4))}
                position={[p[0], p[1], p[2] + 0.02]}
              />
            ))
          : null}
        {/* crack: three jagged segments that lengthen with progress */}
        {crack && crackBase
          ? [0, 1, 2].map((i) => {
              const seg = Math.min(1, Math.max(0, crack.progress * 3 - i));
              if (seg <= 0) return null;
              const len = 0.32 * seg;
              const ang = [0.5, -0.1, 0.45][i];
              const off = [0, 0.3, 0.55][i];
              return (
                <mesh key={i} position={[crackBase[0] + off + len / 2, crackBase[1] + off * 0.35, crackBase[2]]} rotation={[-PHI, 0, ang]}>
                  <boxGeometry args={[len, 0.022, 0.012]} />
                  <meshBasicMaterial color="#120a08" />
                </mesh>
              );
            })
          : null}
      </group>
    </group>
  );
};

/** Ring of outward arrows around the fuselage cross-section: the cabin pushing on its skin. */
export const PressureArrows: React.FC<{ x?: number; radius?: number; level?: number; count?: number }> = ({
  x = 0,
  radius = 1.1,
  level = 1,
  count = 14,
}) => {
  const r = radius * (1.18 + 0.12 * level);
  const len = radius * (0.22 + 0.18 * level);
  return (
    <group position={[x, 0, 0]}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        return (
          <mesh key={i} position={[0, Math.sin(a) * r, Math.cos(a) * r]} rotation={[Math.PI / 2 - a, 0, 0]}>
            <coneGeometry args={[radius * 0.09, len, 14]} />
            <meshStandardMaterial color="#ffb347" emissive="#ff8a1f" emissiveIntensity={0.55} />
          </mesh>
        );
      })}
    </group>
  );
};

const DEFAULT_TANK: Vec3 = [8.8, 3.8, 3.8];
const DEFAULT_PLATE: [number, number] = [8.4, 4.4];

/** Translucent water tank with a rising water level and seeded bubbles. */
export const Tank: React.FC<{ position?: Vec3; size?: Vec3; level?: number; t?: number }> = ({
  position = [0, 2, 0],
  size = DEFAULT_TANK,
  level = 1,
  t = 0,
}) => {
  const box = useMemo(() => new THREE.BoxGeometry(size[0], size[1], size[2]), [size]);
  const bubbles = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        x: (random(`bx-${i}`) - 0.5) * (size[0] - 0.6),
        z: (random(`bz-${i}`) - 0.5) * (size[2] - 0.6),
        speed: 0.25 + random(`bs-${i}`) * 0.5,
        phase: random(`bp-${i}`),
        r: 0.03 + random(`br-${i}`) * 0.05,
      })),
    [size],
  );
  const wh = size[1] * Math.max(0.001, level);
  return (
    <group position={position}>
      <lineSegments>
        <edgesGeometry args={[box]} />
        <lineBasicMaterial color="#cfeaff" transparent opacity={0.85} />
      </lineSegments>
      <mesh position={[0, -size[1] / 2 + wh / 2, 0]}>
        <boxGeometry args={[size[0] - 0.04, wh, size[2] - 0.04]} />
        <meshPhysicalMaterial color="#6fb7ee" transparent opacity={0.26} roughness={0.08} depthWrite={false} />
      </mesh>
      {level > 0.3
        ? bubbles.map((b, i) => {
            const u = (b.phase + t * b.speed) % 1;
            return (
              <mesh key={i} position={[b.x, -size[1] / 2 + u * wh, b.z]}>
                <sphereGeometry args={[b.r, 10, 10]} />
                <meshBasicMaterial color="#e8f6ff" transparent opacity={0.55} />
              </mesh>
            );
          })
        : null}
    </group>
  );
};

/** Upright steel skin panel with one round and one squarish hole, to show how stress piles up. Faces +z. */
export const SkinPlate: React.FC<{
  position?: Vec3;
  size?: [number, number];
  roundX?: number;
  squareX?: number;
  holeR?: number;
}> = ({ position = [0, 2.5, 0], size = DEFAULT_PLATE, roundX = -2.1, squareX = 2.1, holeR = 0.8 }) => {
  const geo = useMemo(() => {
    const [w, h] = size;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(w / 2, h / 2);
    shape.lineTo(-w / 2, h / 2);
    shape.closePath();
    const round = new THREE.Path();
    round.absarc(roundX, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(round);
    const sq = roundedRect(holeR * 2, holeR * 2, 0.04);
    const path = new THREE.Path(sq.getPoints(8).reverse().map((p: THREE.Vector2) => new THREE.Vector2(p.x + squareX, p.y)));
    shape.holes.push(path);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    g.translate(0, 0, -0.08);
    return g;
  }, [size, roundX, squareX, holeR]);
  return (
    <mesh geometry={geo} position={position} castShadow receiveShadow>
      <meshStandardMaterial color="#aeb6bf" metalness={0.55} roughness={0.38} />
    </mesh>
  );
};
