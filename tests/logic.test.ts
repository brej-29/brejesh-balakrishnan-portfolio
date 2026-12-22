// Run with: npm run test:logic
import assert from "node:assert/strict";
import { test } from "node:test";
import { bills, paper } from "../src/bills.ts";
import fit from "../src/fit.json" with { type: "json" };
import { calls, solve, stops } from "../src/puzzles.ts";
import { renderCells, renderContact } from "../scripts/page.ts";
import content from "../src/content/content.json" with { type: "json" };

const html = renderCells() + renderContact();

test("every project in the workbook is on the wall", () => {
  for (const p of content.Projects) assert.ok(bills.some((b) => `proj-${b.id}` === p.id), p.id);
});

test("every poster line has a measured width, so nothing overflows", () => {
  for (const b of bills) for (const l of b.lines) assert.ok((fit as Record<string, number>)[l] > 0, `run npm run measure: ${l}`);
});

test("no dashes, gaps or job-hunting in the copy", () => {
  assert.doesNotMatch(html, /[\u2013\u2014]|undefined|null|NaN/);
  assert.doesNotMatch(html, /open to roles|available immediately|looking for (a )?(job|role|work)|hire me|notice period/i);
});

test("figures on the posters are figures in the workbook", () => {
  const seen: Record<string, string[]> = {
    "agent-govbench": ["94.7", "0.4", "45%"],
    "toolcall-guard": ["35%", "98%"],
    "compliance-workbench": ["13 of 14", "0 of 50", "0.847"],
    "otaku-oracle": ["38.7"],
    "safetyops-copilot": ["0.88", "0.16"],
    "feasible-day": ["2 feasible days out of 576", "94.8", "95%"],
    mozhi: ["2.2 ms", "0.82 and 0.81", "0.85"],
    kindred: ["0.217", "0.142"],
    "gambit-realms": ["1 alarm in 3"],
    "outside-weather": ["3,000 of 3,000"],
    "analytics-copilot": ["97.5", "76%"],
    "customer-churn": ["0.87", "0.72 to 0.90"],
    "inventory-classifier": ["22%"],
    "visual-navigation": ["450 ms"],
  };
  for (const [id, figures] of Object.entries(seen)) {
    const p = JSON.stringify(content.Projects.find((q) => q.id === `proj-${id}`));
    for (const f of figures) assert.ok(p.includes(f), `${id}: ${f}`);
  }
});

test("ink on every paper colour is readable", () => {
  const lum = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const [n, p] of Object.entries(paper)) {
    assert.ok(ratio(p.bg, p.ink) >= 7, `${n} ink`);
    assert.ok(ratio(p.bg, p.pop) >= 3, `${n} pop`); // only behind very large letters
  }
});

test("the day puzzle is solvable but not easy", () => {
  assert.equal(stops.length, 5); // 120 orders, quoted in the toy
  const n = solve().length;
  assert.ok(n >= 1 && n <= 6, `${n} solutions`);
});

test("the guard round is balanced", () => assert.equal(calls.filter((c) => c.bad).length, calls.length / 2));
