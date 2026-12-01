# short-studio: Remotion + Three.js template

Renders 45-75 s vertical science shorts (720x1280, 30 fps; `--scale=1.5` gives 1080x1920) in two looks:
**diorama** (3D toy set on a plinth, tilt-shift, sentence-case captions) and **explainer** (glowing spheres, bokeh,
caps captions with colour-coded words, pills, big numbers, loop-back title card).

Status: the pure logic (camera paths, caption chunking, gear meshing) is unit-tested (`npm run selftest`) and the project
type-checks against stand-in type definitions. It could **not be rendered where it was written** (no network, so Remotion and
Three were not installable). Expect to fix small things on the first render; see "If something breaks".

## Install (two routes)

Needs Node 18 or newer. For caption generation and voice prep you also want ffmpeg (Remotion bundles one: `npx remotion ffmpeg`).

**Route A, safest**: let Remotion pick matching versions.
```bash
npx create-video@latest --blank short-studio     # answer the prompts, TypeScript, no Tailwind
cd short-studio
npm i three @react-three/fiber mediabunny
npm i -D @types/three tsx
npx remotion add @remotion/three @remotion/captions @remotion/media @remotion/google-fonts @remotion/install-whisper-cpp
```
Then copy `src/`, `scripts/`, `public/README.md`, `remotion.config.ts` and `tsconfig.json` from this folder over the new
project (replace what is there) and merge the `scripts` block of `package.json`.

**Route B**: use this folder as is.
```bash
npm install
```
If npm reports a Remotion version that does not exist, set every `remotion` and `@remotion/*` version in `package.json`
to the same current version (they must all match exactly), or use Route A.

## Run

```bash
npm run dev                  # Remotion Studio: pick Comet, GlowDemo, DioramaDemo or Short
npm run render:comet         # out/comet.mp4, the worked example (hand-timed captions, no audio needed)
npm run render:glow-demo     # out/glow-demo.mp4, no media needed
npm run render:diorama-demo  # out/diorama-demo.mp4
npm run render               # your video: composition "Short" -> out/short.mp4
npm run render:hd            # 1080x1920
npm run selftest             # camera/caption/gear logic checks, no browser
```

## Worked example: the `Comet` composition

"Why airliner windows are rounded" (diorama family, about 74 s): six Three.js scenes (`src/scenes/CometScenes.tsx`) on a
plinth with a toy fuselage, water tank, steel plate with round and squarish holes. Narration in `script.txt`, plan in
`src/data/comet.plan.json`, built into `src/data/comet.json`. The research brief with the fact check is separate
(`comet-windows-research-brief.md`). It renders without any audio using estimated timings.

Everything is **anchored to sentences**, not seconds: scenes and overlays say "sentences 5 to 9", and the file carries
`sentenceTimes`. To fit your real voice:

```bash
npm run voice && bash scripts/prepare-voice.sh public/voice-raw.mp3 public/voice.mp3 1.0
npm run captions                                        # public/captions.json
node scripts/retime.mjs src/data/comet.json public/captions.json   # rewrites sentenceTimes; scenes, overlays and camera marks follow
# then set meta.voiceFile "voice.mp3" and meta.captionsFile "captions.json" in comet.json
npm run render:comet
```
To make your own video the same way: write `script.txt`, write a plan JSON (meta, scenes with `sentences`, overlays with
`sentence`), then `node scripts/build-script-json.mjs script.txt your.plan.json src/data/script.json 70`.

## Making a video

1. Write and lint the script (skill: `scripts/script_lint.py`), save the narration as `script.txt`.
2. **Voice**: `ELEVENLABS_API_KEY=... VOICE_ID=... npm run voice` (or any TTS, or record yourself), then
   `bash scripts/prepare-voice.sh public/voice-raw.mp3 public/voice.mp3 1.0`. The voice should start on frame 1, run at about
   3.0 words per second over the whole video, with pauses of 0.3-0.45 s. Check with the skill's `analyze_voice.py`.
3. **Captions**: `npm run captions` writes `public/captions.json` with word timings (first run downloads Whisper.cpp and a
   model). Check the first and last words.
4. **Data**: edit `src/data/script.json` (copy of the explainer demo to start). Set `meta.voiceFile` = `"voice.mp3"` and
   `meta.captionsFile` = `"captions.json"`; the video length then follows the voice file.
5. **Scenes**: add a component under `src/scenes/`, register it in `src/scenes/registry.ts`, reference it in `scenes[]`.
6. **Overlays**: `title`, `pill`, `bigNumber`, `counter` entries with `from`/`to` seconds (see `src/lib/types.ts`).
7. Preview in the Studio, then render.

### `script.json` in one screen

```json
{
  "meta": { "id": "my-video", "title": "...", "family": "explainer", "fps": 30, "width": 720, "height": 1280,
            "durationSec": 55, "voiceFile": "voice.mp3", "captionsFile": "captions.json",
            "bedFile": "bed.mp3", "bedVolume": 0.14, "plaque": "" },
  "accents": [ { "match": "red", "color": "#fd695e" } ],
  "scenes":  [ { "id": "s1", "component": "MyScene", "from": 0, "to": 12, "xf": 0.3, "props": {} } ],
  "overlays":[ { "type": "title", "from": 0, "to": 3, "line1": "Water is clear.", "line2": "So why is the ocean blue?",
                 "accent": { "word": "clear", "color": "#bfe6ff" }, "again": [[48.5, 49.8]] } ]
}
```
`accents` colour a caption word wherever it is spoken (explainer captions only). `again` brings the title card back so the last
frame matches the first. `chunks` (hand-timed captions) are only used while there is no `captions.json`.

### A new 3D scene (the pattern)

```tsx
export const MyScene: React.FC<SceneProps> = ({ meta, params }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;                           // scene-local seconds
  const keys: CamKey3D[] = [                       // camera flight, never stops between keys
    { t: 0, pos: [-9, 8, 16], look: [0, 1.5, 0], fov: 34 },
    { t: 4, pos: [ 0, 3,  6], look: [0, 1.5, 0], fov: 28 },   // dive in
    { t: 9, pos: [ 8, 7, 18], look: [0, 1.0, 0], fov: 38 },   // pull back
  ];
  return (
    <AbsoluteFill>
      <ThreeStage keys={keys} lights="toy">          {/* "glow" for the explainer look */}
        <Plinth plaque={meta.plaque} />
        {/* meshes whose motion depends ONLY on t or frame */}
      </ThreeStage>
    </AbsoluteFill>
  );
};
```
Rules that keep renders correct: drive everything from `useCurrentFrame()`; never `useFrame()`, `Date.now()`, `Math.random()`
(use Remotion's `random("seed")`) or CSS transitions; no `Sequence` inside `ThreeCanvas`; camera key times are scene-local.

For flat 2D scenes use plain DOM/SVG plus `Camera2D` with `movesToKeys([{ at: 0, dur: 2, kind: "dive" }, ...])`.

## Files

```
src/Root.tsx             registers Short (your video), DioramaDemo, GlowDemo
src/Short.tsx            data-driven composition: backdrop, scenes, overlays, captions, audio, metadata from the voice length
src/lib/camera.ts        2D moves, 3D Hermite camera path, orbit helper, gear meshing (pure, tested)
src/lib/captions.ts      whisper tokens -> words -> 2-4 word chunks, accent lookup (pure, tested)
src/components/          Captions, TitleCard, Pill, BigNumber, Counter, TiltShift, Bokeh, Camera2D
src/three/               ThreeStage, CameraRig, Plinth, Gear, Glow (sphere, ring, arrow, glow sprite), textures
src/scenes/              CometScenes (worked example), DioramaDemoScene, GlowDemoScene, registry
src/three/Fuselage.tsx   toy fuselage with decal windows, stress glows, crack, pressure arrows, water tank, steel plate
src/lib/timing.ts        sentence-anchored times, scene-local marks, ramp/pulse helpers (pure, tested)
src/data/                script.json (yours), comet.json + comet.plan.json, demo-glow.json, demo-diorama.json
scripts/                 make-captions.mjs, retime.mjs, build-script-json.mjs, tts-elevenlabs.mjs, prepare-voice.sh, selftest.ts
```

## If something breaks

| Symptom | Try |
|---|---|
| Black or empty Three frames, or a GPU crash | in `remotion.config.ts` change `"angle"` to `"swangle"`, or `"egl"` on Linux with a GPU |
| Render very slow | `--concurrency=2`; lower `shadow-mapSize` in `ThreeStage.tsx` to 1024; reduce the bokeh `count` |
| Shadows look blocky | raise `shadow-mapSize`, tighten the `shadow-camera-*` box around the plinth |
| Camera does not move in the render | keep `CameraRig` inside `ThreeCanvas`; the layout effect calls `invalidate()` each frame |
| Flicker between frames | something uses real time or true randomness; route it through the frame or `random(seed)` |
| `Module not found: @remotion/google-fonts/Jost` | check the exact font module name in the Remotion docs, or swap for another geometric sans in `theme.ts` |
| Captions missing | `meta.captionsFile` points at a file that does not exist; the hand-timed `chunks` then take over |
| `meshedAngle` gears clash visually | tooth profile in `Gear.tsx` and `toothCentre` (0.3) in `camera.ts` must stay in step |
| Version errors | all `remotion` and `@remotion/*` packages must be the same exact version |
| Backdrop blur not showing (diorama) | `TiltShift` uses CSS `backdrop-filter`; if your Chrome build disables it, replace with a pre-blurred gradient image |

## Brand note

`Plinth` accepts `meta.plaque` text. Use your own channel name or leave it empty. The reference videos carry their own
channel's name on the plaque; do not copy it.
