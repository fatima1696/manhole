import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { CamKey3D } from "../lib/camera";
import { mark, pulse, ramp } from "../lib/timing";
import { Fuselage, PressureArrows, SkinPlate, Tank } from "../three/Fuselage";
import { GlowSprite } from "../three/Glow";
import { Plinth } from "../three/Plinth";
import { ThreeStage } from "../three/ThreeStage";
import type { SceneProps } from "./types";

// Worked example: "Why airliner windows are rounded" (the de Havilland Comet story).
// Six scenes, each aimed at the sentences listed in src/data/comet.json. Camera key times come from
// params.marks (scene-local start of each sentence), so re-timing to the real voice moves the camera too.

const R = 1.1;
const L = 6.2;
const Y0 = R + 0.38; // fuselage axis height above the plinth

const Cradle: React.FC<{ x: number; z?: number; len?: number }> = ({ x, z = 0, len = L }) => (
  <>
    {[-0.3, 0.3].map((k, i) => (
      <mesh key={i} position={[x + k * len, 0.19, z]} castShadow receiveShadow>
        <boxGeometry args={[0.55, 0.38, R * 1.25]} />
        <meshStandardMaterial color="#7a4a2a" roughness={0.6} />
      </mesh>
    ))}
  </>
);

const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

/* ---------------------------------------------------------------- 1. hook: rounded vs squarish */
export const CometHook: React.FC<SceneProps> = ({ meta, params }) => {
  const m1 = mark(params.marks, 1, 2.4);
  const m2 = mark(params.marks, 2, 5.4);
  const keys: CamKey3D[] = [
    { t: 0, pos: [-15, 7, 16], look: [0, 1.6, 0], fov: 34 },
    { t: m1 * 0.6, pos: [-5.5, 3.4, 6], look: [-2.8, 2.0, -2.4], fov: 30 },
    { t: m1, pos: [0, 3.2, 8], look: [1.8, 2.0, 1.6], fov: 32 },
    { t: m2, pos: [3.4, 2.7, 5.4], look: [2.8, 2.0, 2.8], fov: 26 },
    { t: m2 + 1, pos: [4.2, 2.8, 5.0], look: [3.2, 2.0, 2.8], fov: 25 },
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <Cradle x={-2.8} z={-2.4} />
        <Fuselage position={[-2.8, Y0, -2.4]} shape="rounded" windows={9} />
        <Cradle x={2.0} z={1.6} />
        <Fuselage position={[2.0, Y0, 1.6]} shape="squarish" windows={9} />
      </ThreeStage>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 2. pressure: cabin breathes, then twice */
// sentences: "It flew higher ... pumped up" | "But, that air pushes ... six tonnes" | "So, ... twice the normal pressure"
export const CometPressure: React.FC<SceneProps> = ({ meta, params }) => {
  const t = useT();
  const m1 = mark(params.marks, 1, 5.5);
  const m2 = mark(params.marks, 2, 10);
  const m3 = mark(params.marks, 3, 14);
  const level = t < m2 ? 1 : 1 + ramp(t, m2, m2 + 1.2); // normal pressure first, then double
  const swell = t < 1.5 ? ramp(t, 0.2, 1.5) : 1; // the cabin is "pumped up" in the first sentence
  const p = pulse(t, 1.6) * level * swell;
  const keys: CamKey3D[] = [
    { t: 0, pos: [-9, 3.4, 11], look: [0, 1.7, 0], fov: 34 },
    { t: m1, pos: [-3, 2.6, 6.4], look: [-0.8, 1.9, 0], fov: 30 },
    { t: m2, pos: [5.5, 3.2, 8.4], look: [0, 1.8, 0], fov: 33 },
    { t: m3, pos: [10, 6.8, 13.5], look: [0, 1.4, 0], fov: 38 },
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <Cradle x={0} />
        <Fuselage position={[0, Y0, 0]} shape="squarish" windows={9} pressure={p} />
        <group position={[0, Y0, 0]}>
          <PressureArrows x={-1.8} radius={R} level={p} />
          <PressureArrows x={1.8} radius={R} level={p} />
        </group>
      </ThreeStage>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 3. corners, two breakups, patching */
export const CometCorners: React.FC<SceneProps> = ({ meta, params }) => {
  const t = useT();
  const m = (i: number, f: number) => mark(params.marks, i, f);
  const m1 = m(1, 6);
  const m2 = m(2, 11);
  const m3 = m(3, 15);
  const m4 = m(4, 19);
  const m5 = m(5, 22);
  // split 0 = whole, 1 = broken apart
  const split = ramp(t, m1 + 0.8, m1 + 2.6) * (1 - ramp(t, m2 + 0.4, m2 + 2.0)) + ramp(t, m3 + 0.4, m3 + 2.2);
  const s = Math.min(1, split);
  const heat = 1 - ramp(t, 1.0, m1 - 0.5); // glow fades as the metal is "toughened"
  const cold = ramp(t, 1.0, m1 - 0.5);
  const glowColor = cold < 0.5 ? "#ff7a3d" : "#9fd0ff";
  const keys: CamKey3D[] = [
    { t: 0, pos: [-1.6, 2.4, 4.2], look: [-0.4, 1.8, 1.05], fov: 24 },
    { t: m1 * 0.8, pos: [-0.9, 2.2, 3.6], look: [-0.4, 1.78, 1.05], fov: 20 },
    { t: m1 + 0.6, pos: [-4, 3.6, 8.5], look: [0, 1.8, 0], fov: 32 },
    { t: m2, pos: [6, 4.2, 10], look: [0, 1.6, 0], fov: 36 },
    { t: m3, pos: [-6, 3.4, 9], look: [0, 1.7, 0], fov: 34 },
    { t: m4, pos: [5, 4.6, 11], look: [0, 1.4, 0], fov: 36 },
    { t: m5, pos: [-3, 5, 13], look: [0, 1.0, 0], fov: 38 },
  ];
  const drop = (k: number) => k * s;
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <Cradle x={0} />
        {/* left half */}
        <group position={[-L / 4 - 0.9 * s, Y0 - drop(0.5), 0]} rotation={[0, 0.25 * s, 0.28 * s]}>
          <Fuselage length={L / 2} windows={5} shape="squarish" cut="left" stress={{ window: 4, intensity: Math.max(heat, cold * 0.9) * (1 - ramp(t, m1, m1 + 1)), color: glowColor }} />
        </group>
        {/* right half */}
        <group position={[L / 4 + 0.9 * s, Y0 + drop(0.1), 0]} rotation={[0, -0.2 * s, -0.22 * s]}>
          <Fuselage length={L / 2} windows={4} shape="squarish" cut="right" />
        </group>
        {s > 0.1 ? <GlowSprite color="#ffd9a0" size={4} opacity={0.25 * s} position={[0, Y0, 0.3]} /> : null}
      </ThreeStage>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 4. the water tank */
export const CometTank: React.FC<SceneProps> = ({ meta, params }) => {
  const t = useT();
  const m = (i: number, f: number) => mark(params.marks, i, f);
  const m1 = m(1, 4);
  const m2 = m(2, 11);
  const m3 = m(3, 16);
  const level = ramp(t, 0.3, m1 - 0.2);
  const lower = ramp(t, m1, m1 + 1.8); // fuselage is lowered into the tank
  const y = Y0 + 3.2 * (1 - lower) + 0.2;
  const pumping = t > m1 + 1.8 ? pulse(t, 0.9) : 0;
  const crackP = ramp(t, m2 - 0.2, m3 - 0.4);
  const keys: CamKey3D[] = [
    { t: 0, pos: [-8, 4.2, 12], look: [0, 2.2, 0], fov: 34 },
    { t: m1, pos: [4, 4, 11], look: [0, 2.4, 0], fov: 33 },
    { t: m2 - 0.5, pos: [-2.5, 3.4, 7.5], look: [0.6, 2.2, 0.4], fov: 30 },
    { t: m3 - 1.2, pos: [3.8, 3.0, 4.6], look: [2.6, 2.4, 1.2], fov: 24 },
    { t: m3, pos: [3.9, 3.0, 4.2], look: [2.7, 2.5, 1.3], fov: 22 },
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <Tank position={[0, 2.1, 0]} level={level} t={t} />
        <Fuselage
          position={[0, y, 0]}
          shape="squarish"
          windows={9}
          hatch
          pressure={pumping}
          stress={crackP > 0.02 ? { window: -1, intensity: 0.5 + 0.5 * crackP, color: "#ff7a3d" } : null}
          crack={crackP > 0.02 ? { window: -1, progress: crackP } : null}
        />
      </ThreeStage>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 5. stress piles up at corners */
export const CometStress: React.FC<SceneProps> = ({ meta, params }) => {
  const t = useT();
  const m = (i: number, f: number) => mark(params.marks, i, f);
  const m1 = m(1, 5);
  const m2 = m(2, 9);
  const m3 = m(3, 12);
  const roundGlow = ramp(t, 0.5, 1.5);
  const squareGlow = ramp(t, m1 * 0.45, m1 * 0.45 + 1.2);
  const crackP = ramp(t, m1 + 0.2, m2 - 0.2);
  const pull = pulse(t, 1.4);
  const roundPts = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [-2.1 + Math.cos(a) * 0.8, 2.5 + Math.sin(a) * 0.8, 0.14] as [number, number, number];
  });
  const sq: [number, number, number][] = [
    [2.1 - 0.8, 2.5 - 0.8, 0.14],
    [2.1 + 0.8, 2.5 - 0.8, 0.14],
    [2.1 + 0.8, 2.5 + 0.8, 0.14],
    [2.1 - 0.8, 2.5 + 0.8, 0.14],
  ];
  const keys: CamKey3D[] = [
    { t: 0, pos: [-1.5, 3.2, 8], look: [-1.8, 2.5, 0], fov: 32 },
    { t: m1 * 0.45, pos: [-2.4, 2.8, 4.2], look: [-2.1, 2.5, 0], fov: 26 },
    { t: m1 * 0.45 + 1.4, pos: [2.6, 2.9, 4.4], look: [2.1, 2.5, 0], fov: 26 },
    { t: m2, pos: [3.0, 3.0, 3.4], look: [2.9, 3.3, 0], fov: 20 },
    { t: m3, pos: [0, 4.5, 14], look: [0, 2.4, 0], fov: 38 },
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <SkinPlate position={[0, 2.5, 0]} />
        {[-3.2, 3.2].map((x) => (
          <mesh key={x} position={[x, 0.15, 0]} castShadow>
            <boxGeometry args={[0.45, 0.3, 0.55]} />
            <meshStandardMaterial color="#7a4a2a" roughness={0.6} />
          </mesh>
        ))}
        {/* pull arrows left and right of the plate */}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * (4.2 + 0.6 + 0.35 * pull), 2.5, 0]} rotation={[0, 0, -k * (Math.PI / 2)]}>
            <coneGeometry args={[0.28, 0.9, 16]} />
            <meshStandardMaterial color="#ffb347" emissive="#ff8a1f" emissiveIntensity={0.6} />
          </mesh>
        ))}
        {roundPts.map((p, i) => (
          <GlowSprite key={`r${i}`} color="#ffb067" size={0.8} opacity={0.4 * roundGlow} position={p} />
        ))}
        {sq.map((p, i) => (
          <GlowSprite key={`s${i}`} color="#ff5a2a" size={1.5} opacity={0.95 * squareGlow} position={p} />
        ))}
        {crackP > 0.02
          ? [0, 1, 2].map((i) => {
              const seg = Math.min(1, Math.max(0, crackP * 3 - i));
              if (seg <= 0) return null;
              const len = 0.42 * seg;
              return (
                <mesh key={i} position={[2.9 + i * 0.4 + len / 2, 3.3 + i * 0.16, 0.14]} rotation={[0, 0, [0.5, -0.1, 0.45][i]]}>
                  <boxGeometry args={[len, 0.03, 0.02]} />
                  <meshBasicMaterial color="#120a08" />
                </mesh>
              );
            })
          : null}
      </ThreeStage>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 6. today: rounded, stress flows around */
export const CometToday: React.FC<SceneProps> = ({ meta, params }) => {
  const t = useT();
  const end = mark(params.marks, 1, 7);
  const keys: CamKey3D[] = [
    { t: 0, pos: [-1.5, 2.3, 3.4], look: [-0.56, 1.8, 1.05], fov: 22 },
    { t: end * 0.45, pos: [-3.5, 3.2, 8], look: [-0.5, 1.8, 0], fov: 30 },
    { t: end, pos: [-12, 8.5, 20], look: [0, 1.2, 0], fov: 38 },
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">
        <Plinth plaque={meta.plaque} />
        <Cradle x={0} />
        <Fuselage position={[0, Y0, 0]} shape="rounded" windows={9} stress={{ window: 3, intensity: 0.5 + 0.2 * pulse(t, 2), color: "#ffb067" }} />
      </ThreeStage>
    </AbsoluteFill>
  );
};
