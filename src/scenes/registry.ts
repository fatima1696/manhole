import type React from "react";
import { CometCorners, CometHook, CometPressure, CometStress, CometTank, CometToday } from "./CometScenes";
import { DioramaDemoScene } from "./DioramaDemoScene";
import { GlowDemoScene } from "./GlowDemoScene";
import type { SceneProps } from "./types";

/** Add your own scenes here, then reference the key in script.json as {"component": "YourScene"}. */
export const REGISTRY: Record<string, React.FC<SceneProps>> = {
  DioramaDemo: DioramaDemoScene,
  GlowDemo: GlowDemoScene,
  CometHook,
  CometPressure,
  CometCorners,
  CometTank,
  CometStress,
  CometToday,
};
