export type SkyMood = "day" | "sunset" | "evening" | "aurora";

export const places = [
  {
    name: "The Watchtower",
    short: "Watchtower",
    subtitle: "Agent guardrails & safety",
    glyph: "✦",
    projects: [0, 1, 5],
    note: "Some ideas need a sharp lookout before they run.",
    x: -19.5,
    y: 3.1,
    z: 3.2,
    color: "#d96244",
    cameraYaw: -0.78,
    contraptionLabel: "Pulse guardrail shield",
    labId: "guardrail",
  },
  {
    name: "The Paper Library",
    short: "Library",
    subtitle: "Retrieval, citations & verification",
    glyph: "▤",
    projects: [2, 3, 6],
    note: "Quote the record, check every claim, decline the rest.",
    x: -11.4,
    y: 0.85,
    z: 13.8,
    color: "#cf8b28",
    cameraYaw: -0.35,
    contraptionLabel: "Swirl citation scrolls",
    labId: "rag-gate",
  },
  {
    name: "The Dream Studio",
    short: "Studio",
    subtitle: "Creative worlds, chess & taste",
    glyph: "✿",
    projects: [7, 8, 12],
    note: "A serious workshop for playful engines.",
    x: 6.8,
    y: -0.85,
    z: 13.4,
    color: "#c85a8e",
    cameraYaw: 0.32,
    contraptionLabel: "Leap the stage knight",
    labId: "studio-bench",
  },
  {
    name: "The Forecast Garden",
    short: "Garden",
    subtitle: "Constraint planning & sensing",
    glyph: "❋",
    projects: [4, 11, 14],
    note: "Check every hour and footpath before calling it a plan.",
    x: 19.8,
    y: 0.95,
    z: 2.2,
    color: "#2d7f6a",
    cameraYaw: 1.04,
    contraptionLabel: "Summon sunshower bloom",
    labId: "planner-check",
  },
  {
    name: "The Number Mill",
    short: "Mill",
    subtitle: "Fine-tuned SQL, MLOps & vision",
    glyph: "✳",
    projects: [9, 10, 13],
    note: "A little wind, clean schemas, and honest baselines.",
    x: 1.8,
    y: 2.55,
    z: -13.8,
    color: "#c4623a",
    cameraYaw: 2.45,
    contraptionLabel: "Overdrive mill gears",
    labId: "sql-ast",
  },
  {
    name: "The Journey Station",
    short: "Journey",
    subtitle: "Six chapters of engineering",
    glyph: "↝",
    projects: [] as number[],
    note: "From hardware labs and Java APIs to agent governance.",
    x: -13.2,
    y: 1.85,
    z: -10.4,
    color: "#4a7a6c",
    cameraYaw: -1.88,
    contraptionLabel: "Signal express departure",
    labId: null,
  },
  {
    name: "The Medal Observatory",
    short: "Credentials",
    subtitle: "Ten milestones & accreditations",
    glyph: "✧",
    projects: [] as number[],
    note: "Small milestones under a sky full of things to test.",
    x: 15.6,
    y: 4.85,
    z: -11.6,
    color: "#6b60a6",
    cameraYaw: 1.9,
    contraptionLabel: "Launch meteor shower",
    labId: null,
  },
] as const;

/** Verified headline metric callout for each of the 15 ordered projects. */
export const projectCallouts: Record<string, { metric: string; detail: string }> = {
  "proj-agent-govbench": {
    metric: "999 scenarios · 94.7% Flash",
    detail: "45% benign lookalikes, deterministic log check",
  },
  "proj-toolcall-guard": {
    metric: "62% local · 29% cheaper cascade",
    detail: "1,566 real agent calls, honest sole-gate limits",
  },
  "proj-compliance-workbench": {
    metric: "0.847 Recall@6 · 13/14 declined",
    detail: "3,946 EU & NIST provisions, 0 false gap verdicts",
  },
  "proj-otaku-oracle": {
    metric: "+38.7 pts grounded accuracy",
    detail: "744 pre-registered pairs per model vs AniList",
  },
  "proj-feasible-day": {
    metric: "94.8% OSRM · 2/576 pure LLM",
    detail: "96 pre-registered test days across 12 cities",
  },
  "proj-safetyops-copilot": {
    metric: "0.78 macro-F1 vs 0.34 rules",
    detail: "1,605 held-out MSHA reports, read-only MCP",
  },
  "proj-mozhi": {
    metric: "2.2 ms · 0.941 macro-F1",
    detail: "23 MB int8 ONNX router vs 3,333 ms V1 prompt",
  },
  "proj-toonforge": {
    metric: "127 edge contrast · local CV",
    detail: "Browser Web Worker comic studio + local MCP",
  },
  "proj-kindred": {
    metric: "0.217 NDCG@10 · 12,809 titles",
    detail: "+53% over best baseline, 5 MB in-browser index",
  },
  "proj-analytics-copilot": {
    metric: "97.5% AST schema · 100% parse",
    detail: "Mistral-7B QLoRA (<1% params) + sqlglot harness",
  },
  "proj-customer-churn": {
    metric: "0.85 ROC-AUC · 0.90 faithfulness",
    detail: "Public IBM Telco sample (7,043 rows), SHAP + MLOps",
  },
  "proj-outside-weather": {
    metric: "3,000 / 3,000 exact rankings",
    detail: "Zero constraint violations vs exhaustive reference",
  },
  "proj-gambit-realms": {
    metric: "3,560 games · 3 of 5 targets",
    detail: "8 Stockfish WASM tiers + rule coach, misses shown",
  },
  "proj-inventory-classifier": {
    metric: "+22% macro-F1 · SageMaker",
    detail: "ResNet-50 on 10,000+ warehouse bin images",
  },
  "proj-visual-navigation": {
    metric: "0.96 accuracy · 450 ms Pi 4",
    detail: "SSD + CBAM + DIoU + ultrasonic wearable aid",
  },
};

export function placeForProject(index: number) {
  return places.findIndex((p) =>
    (p.projects as readonly number[]).includes(index),
  );
}
