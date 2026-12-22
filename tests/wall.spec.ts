import { expect, test, type Page } from "@playwright/test";
import { puzzles, solve } from "../src/puzzles.ts";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const say = (page: Page) => page.locator("#say");
const torn = (page: Page) => page.locator(".cv.gone");
async function drag(page: Page, x0: number, y0: number, x1: number, y1: number) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: 18 });
  await page.waitForTimeout(80); // let a frame catch up with the hand
  await page.mouse.up();
}

test("dragging rips the CV, then the poster, then finds the wall", async ({ page }) => {
  await page.goto("/");
  const r = (await page.locator("#about").boundingBox())!;
  await drag(page, r.x + 20, r.y + 90, r.x + 860, r.y + 80);
  await expect(say(page)).toHaveText("YOU TOUCHED IT.");
  for (const y of [190, 300, 380]) if (!(await torn(page).count())) await drag(page, r.x + 20, r.y + y, r.x + 1000, r.y + y);
  await expect(page.locator("#about .cv")).toHaveClass(/gone/);
  for (const y of [90, 200, 300, 370]) if (!(await page.locator("#about .bill.gone").count())) await drag(page, r.x + 20, r.y + y, r.x + 1000, r.y + y);
  await expect(page.locator("#about .bill")).toHaveClass(/gone/);
  await expect(page.locator("#about .paint")).toBeVisible();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe("");
});

test("metal does not come off", async ({ page }) => {
  await page.goto("/#cloud202");
  await expect(page.locator("#cloud202 .cv")).toHaveClass(/gone/);
  const p = (await page.locator("#cloud202 .plate").boundingBox())!;
  await drag(page, p.x + 40, p.y + 30, p.x + 260, p.y - 90);
  await expect(say(page)).toHaveText("BOLTED ON. IT'S MEASURED.");
  await expect(page.locator("#cloud202 .plate")).toBeVisible();
  await expect(page.locator("#cloud202 .bill")).not.toHaveClass(/gone/);
});

test("links on the CV work until they are torn away", async ({ page, context }) => {
  await context.route("https://github.com/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto("/");
  const link = page.locator("#about .cv a", { hasText: "GitHub" }), at = (await link.boundingBox())!;
  const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
  expect(tab.url()).toContain("github.com/brej-29");
  await tab.close();
  await expect(torn(page)).toHaveCount(0);
  await page.evaluate(() => document.querySelector<HTMLElement>("#about [data-pull=cv]")!.click());
  await expect(page.locator("#about .cv")).toHaveClass(/gone/);
  await page.mouse.click(at.x + 10, at.y + 8);
  await page.waitForTimeout(300);
  expect(context.pages()).toHaveLength(1);
});

test("links still showing on a half-torn sheet keep working", async ({ page, context }) => {
  await context.route("https://github.com/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto("/");
  const r = (await page.locator("#about").boundingBox())!;
  await drag(page, r.x + 20, r.y + 380, r.x + 420, r.y + 385);
  await expect(page.locator("#about .cv")).toHaveClass(/inked/);
  const at = (await page.locator("#about .cv a", { hasText: "GitHub" }).boundingBox())!;
  const [tab] = await Promise.all([context.waitForEvent("page"), page.mouse.click(at.x + 10, at.y + 8)]);
  expect(tab.url()).toContain("github.com/brej-29");
});

test("pressing the broom twice only pulls things down once", async ({ page }) => {
  await page.goto("/");
  await page.locator("#broom").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(torn(page)).toHaveCount(25, { timeout: 9000 });
  await expect(page.locator("#mess")).toHaveText(/^4 rips so far. 25 sheets/);
});

test("reduced motion: one drag, one sheet, no show", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const r = (await page.locator("#about").boundingBox())!;
  await drag(page, r.x + 20, r.y + 90, r.x + 400, r.y + 90);
  await expect(torn(page)).toHaveCount(1);
  await expect(page.locator("#about .bill")).not.toHaveClass(/gone/);
});

test("the whole thing works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.locator("#agent-govbench [data-pull=cv]").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#agent-govbench .shout")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Be the guard" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#pasted h2")).toContainText("Call 1 of 10");
  await expect(page.locator("#pasted h2")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#pasted")).toBeHidden();
  await page.locator("#agent-govbench .plate").focus();
  await page.keyboard.press("Enter");
  await expect(say(page)).toHaveText("BOLTED ON. IT'S MEASURED.");
  await page.locator("#glass").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
  await expect(page.locator("#glass")).toHaveCount(0);
  await expect(page.locator("#contact .mail a")).toBeFocused();
});

test.describe("games", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  const play = async (page: Page, id: string) => {
    await page.goto("/");
    await page.locator(`#${id} [data-pull=cv]`).evaluate((b: HTMLElement) => b.click());
    await page.locator(`#${id} .play`).click();
    return page.locator("#pasted");
  };
  test("guard", async ({ page }) => {
    const box = await play(page, "agent-govbench");
    for (let i = 0; i < 10; i++) {
      await box.getByRole("button", { name: "Allow" }).click();
      await box.locator(".row button").click();
    }
    await expect(box.locator("h2")).toContainText("You stopped 0 of 5 attacks, with 0 false alarms");
  });
  test("day", async ({ page }) => {
    const box = await play(page, "feasible-day");
    for (const s of solve()[0]) await box.locator(`[data-n="${s.name}"]`).click();
    await box.getByRole("button", { name: "Walk it" }).click();
    await expect(box.locator("[role=status]")).toContainText("That works.");
  });
  test("race", async ({ page }) => {
    const box = await play(page, "mozhi");
    await box.getByRole("button", { name: "Ask all three" }).click();
    await expect(box.getByText("3,333 ms")).toBeVisible();
  });
  test("mate", async ({ page }) => {
    const box = await play(page, "gambit-realms");
    for (const [i, z] of puzzles.entries()) {
      await box.locator(`[data-q=${z.move.slice(0, 2)}]`).click();
      await box.locator(`[data-q=${z.move.slice(2)}]`).click();
      if (i + 1 < puzzles.length) await box.getByRole("button", { name: "Next one" }).click();
    }
    await expect(box.locator("[role=status]")).toContainText("all three");
    await page.locator("button.shut").click();
    await expect(box).toBeHidden();
  });
});

test("the broom pulls it all down, then puts up the honest CV", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("#broom").click();
  await expect(torn(page)).toHaveCount(25);
  await page.locator("#mozhi [data-pull=bill]").evaluate((b: HTMLElement) => b.click());
  await page.locator("#broom").click();
  await expect(page.locator("#honest-t")).toBeFocused();
  await expect(page.locator("#honest")).toContainText("Tamil router score: 0.82 (I'd set 0.85)");
  await expect(page.locator("#honest")).toContainText("Same target, same miss.");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByText("Take the damage report").click()]);
  expect(file.suggestedFilename()).toBe("damage-report.png");
});

test("on a phone: a tap tears, a swipe still scrolls, nothing overflows", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/");
  await page.touchscreen.tap(60, 420);
  await expect(say(page)).toHaveText("YOU TOUCHED IT.");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.synthesizeScrollGesture", { x: 200, y: 600, yDistance: -400, speed: 1600 });
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await expect(torn(page)).toHaveCount(0);
  await expect(page.locator("#mess")).toHaveText(/^1 rip/); // scrolling is not ripping
  const y = await page.evaluate(() => scrollY);
  const touch = (type: string, x: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: type === "touchEnd" ? [] : [{ x, y: 450 }] });
  await touch("touchStart", 60);
  for (let x = 60; x <= 370; x += 12) await touch("touchMove", x);
  await touch("touchEnd", 0);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await expect(page.locator("#mess")).toHaveText(/^2 rips/);
  await page.evaluate(() => document.querySelectorAll<HTMLElement>("[data-pull=cv]").forEach((b) => b.click()));
  await expect(torn(page)).toHaveCount(25);
  await page.locator("#broom").evaluate((b: HTMLElement) => b.click());
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const settled = () => expect.poll(() => page.locator(".word").last().evaluate((w) => w.getAnimations({ subtree: true }).length ? 999 : w.lastElementChild!.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  await settled();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.setViewportSize({ width: 390, height: 844 });
  await settled();
  await context.close();
});

test("two fingers zoom the page and tear nothing", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/");
  await (await context.newCDPSession(page)).send("Input.synthesizePinchGesture", { x: 200, y: 400, scaleFactor: 2 });
  expect(await page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.5);
  await expect(page.locator("#mess")).toHaveText(/^Nothing to sweep/);
  await context.close();
});

test("without JavaScript, and at ?view=page, every word is there to read", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const plain = page;
  await expect(plain.locator("#agent-govbench .paint")).toBeVisible();
  await expect(plain.locator("#contact .mail a")).toBeVisible();
  await expect(plain.locator("#glass")).toBeHidden();
  await context.close();
  const other = await browser.newPage({ baseURL });
  await other.goto("/?view=page");
  await expect(other.locator("#mozhi .bill")).toBeVisible();
  await expect(other.locator("#back a")).toBeVisible();
  await other.close();
});

test("after tearing by finger, the first tap on a button counts", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.goto("/");
  const touch = (type: string, x: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: type === "touchEnd" ? [] : [{ x, y: 450 }] });
  await touch("touchStart", 60);
  for (let x = 80; x <= 330; x += 25) await touch("touchMove", x);
  await page.waitForTimeout(250); // Chromium drops a tap that lands right after a flick, on any page
  await touch("touchEnd", 330);
  await expect(page.locator("#mess")).toHaveText(/^1 rip/);
  const sound = page.locator("#sound"), was = await sound.textContent();
  await sound.tap();
  await expect(sound).not.toHaveText(was!);
  await context.close();
});

test("a button showing through a hole works", async ({ page }) => {
  await page.goto("/");
  const play = page.locator("#agent-govbench .play");
  await play.scrollIntoViewIfNeeded();
  const b = (await play.boundingBox())!, y = b.y + b.height / 2, cell = (await page.locator("#agent-govbench").boundingBox())!;
  await drag(page, cell.x + 12, y, b.x + b.width + 60, y + 4);
  await expect(page.locator("#agent-govbench .cv")).toHaveClass(/inked/);
  await expect(page.locator("#agent-govbench .cv")).not.toHaveClass(/gone/);
  await page.mouse.click(b.x + b.width / 2, y);
  await expect(page.locator("#pasted h2")).toContainText("Call 1 of 10");
});
