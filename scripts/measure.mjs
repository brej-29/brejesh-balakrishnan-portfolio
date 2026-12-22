/* Measures every poster line so CSS can set it to the full width with no script and no layout shift.
   Run after changing a line in src/bills.ts: npm run measure */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { bills } from "../src/bills.ts";

const font = readFileSync(new URL("../public/fonts/anek-latin.woff2", import.meta.url)).toString("base64");
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "msedge" });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:Anek;src:url(data:font/woff2;base64,${font});font-weight:100 800;font-stretch:75% 125%}
span{font:800 100px/1 Anek;font-stretch:75%;white-space:pre;position:absolute}</style>`);
const out = await page.evaluate(async (lines) => {
  await document.fonts.load("800 100px Anek");
  return Object.fromEntries(lines.map((raw) => {
    const s = document.createElement("span");
    s.textContent = raw.replace(/^[!+]/, "");
    if (raw[0] === "+") s.style.fontStretch = "125%";
    document.body.append(s);
    return [raw, +(s.getBoundingClientRect().width / 100 + (raw[0] === "!" ? 0.36 : 0)).toFixed(3)];
  }));
}, bills.flatMap((b) => b.lines));
await browser.close();
writeFileSync(new URL("../src/fit.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(out);
