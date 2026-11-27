import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("the seven places form a complete playable passport", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  await expect(page.locator("#world canvas")).toBeVisible();
  await expect(page.locator("#world")).not.toHaveClass(/lost/);
  await expect(page.locator("#stamp-count")).toHaveText("0 / 7");
  for (let i = 0; i < 5; i++) {
    await page.locator(`[data-stamp="${i}"]`).click();
    await expect(page.locator("#stamp-count")).toHaveText(`${i + 1} / 7`);
    await expect(page.locator(`[data-stamp="${i}"]`)).toHaveClass(/stamped/);
    await expect(page.locator(".room-object")).toHaveCount(3);
    await page.locator(".room-object").nth(2).click();
    await expect(page.locator(".evidence li").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("#leave-island").click();
  }
  for (const i of [5, 6]) {
    await page.locator(`[data-stamp="${i}"]`).click();
    await expect(page.locator(".room-object")).toHaveCount(i === 5 ? 6 : 10);
    await page.locator(".room-object").first().click();
    await expect(
      page.locator(i === 5 ? ".history-entry" : ".credential"),
    ).toHaveCount(i === 5 ? 6 : 10);
    await page.keyboard.press("Escape");
    await page.locator("#leave-island").click();
  }
  await expect(page.locator("#passport-note")).toHaveText(
    "Officially, wonderfully lost.",
  );
  await page.locator('[data-stamp="0"]').click();
  await expect(page.locator("#stamp-count")).toHaveText("7 / 7");
  await page.locator("#plant").click();
  await expect(page.locator("#toast")).toContainText("Keep planting");
  await page.locator("#daylight").click();
  await expect(page.locator(".elsewhere")).toHaveClass(/evening/);
  await expect(page.locator("#daylight")).toHaveAccessibleName(
    "Make it afternoon",
  );
  await page.locator("#ride").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#home").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#sound").click();
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#sound").click();
  expect(errors).toEqual([]);
});

test("dragging and balloon flight move the world, while reset restores it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  const label = page.locator('[data-place="0"]');
  await expect(label).toBeVisible();
  await page.waitForTimeout(350);
  const before = await label.getAttribute("style");
  await page.mouse.move(650, 520);
  await page.mouse.down();
  await page.mouse.move(850, 550, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  expect(await label.getAttribute("style")).not.toBe(before);
  await expect(page.locator("#catalog")).not.toBeVisible();
  await page.locator("#ride").click();
  const flight = await label.getAttribute("style");
  await page.waitForTimeout(800);
  expect(await label.getAttribute("style")).not.toBe(flight);
  await page.locator("#motion").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#motion")).toHaveAccessibleName("Resume motion");
});

test("field guide keeps evidence, career, contact and focus intact", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#project-title")).toHaveText("Toolcall Guard");
  await page.keyboard.press("ArrowLeft");
  await page.locator(".room-object").first().click();
  await expect(page.locator(".dossier")).toContainText(
    "999 synthetic scenarios",
  );
  await expect(page.locator(".dossier")).toContainText("not tested");
  await page.keyboard.press("Escape");
  await expect(page.locator(".room-object").first()).toBeFocused();
  await page.locator("#open-catalog").click();
  await expect(page.locator(".project-row")).toHaveCount(15);
  await page.locator("#search").fill("zzz-no-match");
  await expect(page.locator(".empty")).toBeVisible();
  await page.locator("#search").fill("Mozhi");
  await expect(page.locator(".project-row")).toHaveCount(1);
  await page.locator(".project-row").click();
  await expect(page.locator(".dossier h2")).toHaveText("Mozhi");
  await page.locator("#back").click();
  await expect(page.locator("#catalog-content")).toBeFocused();
  await page.locator('[data-tab="experience"]').click();
  await expect(page.locator(".history-entry")).toHaveCount(6);
  await expect(page.locator("#catalog-content")).toContainText("Cloud202");
  await page.locator('[data-tab="credentials"]').click();
  await expect(page.locator(".credential")).toHaveCount(10);
  await page.locator('[data-tab="about"]').click();
  await expect(page.locator("#catalog-content")).toContainText("8.54/10");
  await page.locator('[data-tab="contact"]').click();
  await expect(page.locator(".email")).toHaveAttribute(
    "href",
    "mailto:brejesh.bala@gmail.com",
  );
  expect((await page.request.get("/resume.pdf")).status()).toBe(200);
});

test("desktop, tablet and phone retain usable worlds and readable field notes", async ({
  page,
}) => {
  test.setTimeout(60000);
  await mkdir("test-results/elsewhere", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["laptop", 1366, 768],
    ["mobile", 390, 844],
    ["tablet", 768, 1024],
    ["small", 360, 780],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    if (name === "desktop") {
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/elsewhere/desktop-welcome.png` });
    }
    await page.locator("#begin-wandering").click();
    await page.locator("#motion").click();
    await page.waitForTimeout(250);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const selector of [
      "#open-catalog",
      "#inspect",
      "#ride",
      "#plant",
      "#daylight",
      "#home",
      "#prev",
      "#next",
    ])
      if (width > 650 || !["#inspect", "#prev", "#next"].includes(selector))
        await expect(page.locator(selector)).toBeInViewport();
    await page.screenshot({ path: `test-results/elsewhere/${name}.png` });
    if (name === "desktop") {
      await page.locator("#daylight").click();
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `test-results/elsewhere/desktop-evening.png` });
      await page.locator("#daylight").click();
      await page.waitForTimeout(300);
    }
    await page.locator('[data-stamp="3"]').click();
    await expect(page.locator("#room-title")).toHaveText("The Forecast Garden");
    await expect(page.locator("#leave-island")).toBeInViewport();
    await page.locator(".room-object").nth(2).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: `test-results/elsewhere/${name}-interior.png`,
    });
    await page.locator(".room-object").nth(2).click();
    await expect(page.locator('[data-tab="contact"]')).toBeInViewport();
    await expect(page.locator("#close")).toBeInViewport();
    expect(
      await page
        .locator("#catalog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await page.screenshot({ path: `test-results/elsewhere/${name}-notes.png` });
  }
});

test("reduced motion and WebGL loss retain every discovery", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  await expect(page.locator("#motion")).toHaveAccessibleName("Resume motion");
  await page.locator("#ride").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#toast")).toContainText("reduced motion");
  await page.evaluate(() =>
    document
      .querySelector("canvas")!
      .dispatchEvent(
        new Event("webglcontextlost", { bubbles: true, cancelable: true }),
      ),
  );
  await expect(page.locator(".elsewhere")).toHaveClass(/unavailable/);
  await expect(page.locator("#ride")).toBeHidden();
  await page.locator('[data-stamp="2"]').click();
  await page.locator(".room-object").first().click();
  await expect(page.locator(".dossier h2")).toHaveText("Toonforge");
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  await expect(page.locator("#world")).toHaveClass(/lost/);
  await page.locator("#open-catalog").click();
  await expect(page.locator(".project-row")).toHaveCount(15);
});

test("all exhibits expose real dossiers and stable deep links", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#begin-wandering").click();
  await page.locator("#open-catalog").click();
  for (let i = 0; i < 15; i++) {
    await page.locator(`[data-project="${i}"]`).click();
    await expect(page.locator(".dossier .standfirst")).not.toBeEmpty();
    await expect(page.locator(".evidence li").first()).toBeVisible();
    await page.locator("#back").click();
  }
  await page.goto("/#proj-toolcall-guard");
  await expect(page.locator("#catalog")).toBeVisible();
  await expect(page.locator(".dossier h2")).toHaveText("Toolcall Guard");
});

test("arrival guide, real balloon travel, colorful planting and calling card", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#welcome")).toBeVisible();
  await page.locator("#begin-wandering").click();
  await page.locator("#instructions").click();
  await expect(page.locator("#welcome")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#instructions")).toBeFocused();
  await page.locator("#ride").click();
  await expect(page.locator("#world")).toHaveAttribute(
    "data-flight",
    "taking-off",
  );
  await page.waitForTimeout(1000);
  const start = (await page
    .locator("#world")
    .getAttribute("data-balloon-position"))!
    .split(",")
    .map(Number);
  await page.waitForTimeout(2500);
  const end = (await page
    .locator("#world")
    .getAttribute("data-balloon-position"))!
    .split(",")
    .map(Number);
  expect(Math.abs(end[0] - start[0])).toBeGreaterThan(1);
  expect(end[1]).toBeGreaterThan(start[1]);
  await page.locator("#ride").click();
  await expect(page.locator("#world")).toHaveAttribute(
    "data-flight",
    "landing",
  );
  await expect(page.locator("#world")).toHaveAttribute(
    "data-flight",
    "docked",
    { timeout: 8000 },
  );
  const colors = new Set();
  for (let i = 0; i < 6; i++) {
    await page.locator("#plant").click();
    await expect(page.locator("#world")).toHaveAttribute(
      "data-flowers",
      String(i + 1),
    );
    colors.add(await page.locator("#world").getAttribute("data-flower-color"));
    await expect(page.locator(".bloom-marker")).toBeVisible();
  }
  expect(colors.size).toBe(6);
  await page.locator("#calling-card").click();
  await expect(page.locator(".contact h2")).toContainText("Brejesh");
  const downloadEvent = page.waitForEvent("download");
  await page.locator(".download-contact").click();
  expect((await downloadEvent).suggestedFilename()).toBe(
    "Brejesh-Balakrishnan.vcf",
  );
  const card = await page.request.get("/brejesh-balakrishnan.vcf");
  expect(await card.text()).toContain(
    "EMAIL;TYPE=INTERNET:brejesh.bala@gmail.com",
  );
});

test("touch visitors can enter, swipe discoveries and return", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });
  const page = await context.newPage();
  await page.goto(process.env.PW_BASE_URL || "http://127.0.0.1:5178/");
  await page.locator("#begin-wandering").tap();
  await page.locator('[data-stamp="0"]').tap();
  await expect(page.locator("#world")).toHaveAttribute("data-destination", "0");
  await page.locator(".room-object").nth(2).scrollIntoViewIfNeeded();
  await page.locator(".room-object").nth(2).tap();
  await expect(page.locator(".dossier h2")).toHaveText("SafetyOps Copilot");
  await page.locator("#close").tap();
  await page.locator("#leave-island").tap();
  await expect(page.locator("#world")).toHaveAttribute(
    "data-destination",
    "map",
  );
  const ratio = await page
    .locator("canvas")
    .evaluate((c) => c.width / c.clientWidth);
  expect(ratio).toBeLessThanOrEqual(1.26);
  await context.close();
});
