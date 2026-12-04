import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("seven islands frame landmarks quietly without popup walls and complete the passport", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");

  // Calm arrival: no modal, no toast, full-bleed canvas
  await expect(page.locator("#welcome")).not.toBeVisible();
  await expect(page.locator("#toast")).not.toHaveClass(/show/);
  await expect(page.locator("#world canvas")).toBeVisible();
  await expect(page.locator("#stamp-count")).toHaveText("0 / 7");

  // Selecting an island frames it with a compact single-line capsule, NOT a reading panel or toast
  for (let i = 0; i < 5; i++) {
    await page.locator(`[data-place="${i}"]`).click();
    await expect(page.locator("#stamp-count")).toHaveText(`${i + 1} / 7`);
    await expect(page.locator("#toast")).not.toHaveClass(/show/);
    await expect(page.locator("#island-bar")).toBeVisible();
    await expect(page.locator("#island-primary")).toHaveText("Projects (3)");
    await expect(page.locator("#island-lab")).toBeVisible();

    if (i === 0) {
      await page.locator("#room-contraption").click();
      await expect(page.locator("#toast")).not.toHaveClass(/show/);
      await page.locator("#island-primary").click();
      await expect(page.locator("#catalog")).toBeVisible();
      await expect(page.locator(".project-row")).toHaveCount(3);
      await page.keyboard.press("Escape");
    }
    await page.locator("#leave-island").click();
  }

  // Journey Station -> Career (6), Medal Observatory -> Credentials (10)
  await page.locator('[data-place="5"]').click();
  await expect(page.locator("#island-primary")).toHaveText("Career (6)");
  await page.locator("#island-primary").click();
  await expect(page.locator(".history-entry")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await page.locator("#leave-island").click();

  await page.locator('[data-place="6"]').click();
  await expect(page.locator("#island-primary")).toHaveText("Credentials (10)");
  await page.locator("#island-primary").click();
  await expect(page.locator(".credential")).toHaveCount(10);
  await page.keyboard.press("Escape");
  await page.locator("#leave-island").click();

  await expect(page.locator("#stamp-count")).toHaveText("7 / 7");
  await expect(page.locator("#open-passport")).toHaveClass(/complete/);

  // 4 sky moods switch quietly without toast popups
  for (const mood of ["sunset", "evening", "aurora", "day"] as const) {
    await page.locator(`[data-mood="${mood}"]`).click();
    await expect(page.locator(".elsewhere")).toHaveClass(
      new RegExp(`mood-${mood}`),
    );
    await expect(page.locator("#toast")).not.toHaveClass(/show/);
  }

  // Diegetic planting without toast or bloom badge
  await page.locator("#plant").click();
  await expect(page.locator("#world")).toHaveAttribute("data-flowers", "1");
  await expect(page.locator("#toast")).not.toHaveClass(/show/);

  await page.locator("#sound").click();
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#sound").click();
  expect(errors).toEqual([]);
});

test("dragging, scenic airship tour, and WASD live piloting move the world cleanly", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const label = page.locator('[data-place="0"]');
  await expect(label).toBeVisible();
  await page.waitForTimeout(450);
  const before = await label.getAttribute("style");
  await page.mouse.move(650, 520);
  await page.mouse.down();
  await page.mouse.move(870, 555, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  expect(await label.getAttribute("style")).not.toBe(before);

  // WASD live manual airship piloting
  await page.keyboard.down("w");
  await page.waitForTimeout(450);
  await page.keyboard.up("w");
  await expect(page.locator("#world")).toHaveAttribute(
    "data-flight",
    "piloting",
  );
  await expect(page.locator("#flight-inline")).toBeVisible();
  await page.locator("#hud-boost").click();
  await page.locator("#home").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");

  await page.locator("#ride").click();
  const flight = await label.getAttribute("style");
  await page.waitForTimeout(800);
  expect(await label.getAttribute("style")).not.toBe(flight);
  await page.locator("#motion").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#motion")).toHaveAccessibleName("Resume motion");
});

test("reading in the field guide stays decoupled from 3D world state and preserves labs & evidence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");

  // Opening a project via Ctrl+K must NOT stamp passport or enter an island behind the dialog
  await page.keyboard.press("Control+k");
  await expect(page.locator("#palette")).toBeVisible();
  await page.locator("#palette-input").fill("Mozhi");
  await page.keyboard.press("Enter");
  await expect(page.locator(".dossier h2")).toHaveText("Mozhi");
  await expect(page.locator("#stamp-count")).toHaveText("0 / 7");
  await expect(page.locator("#world")).toHaveAttribute("data-destination", "map");

  const checkNoEmDashes = async () => {
    const text = await page.locator("body").innerText();
    expect(text).not.toContain("—");
    expect(text).not.toContain("–");
  };
  await checkNoEmDashes();

  // Dedicated Labs tab with progressive disclosure & focus retention
  await page.locator("#dossier-open-lab").click();
  await expect(page.locator("#dedicated-lab-mount .mini-lab")).toBeVisible();
  await page.locator(".lab-tab").nth(1).click();
  await expect(page.locator(".lab-tab").nth(1)).toBeFocused();
  await page.locator(".lab-compare summary").click();
  await expect(page.locator(".lab-row").first()).toBeVisible();

  // Explicit Visit in 3D preserves focus on island title rather than restoring dialog opener
  await page.locator("#lab-visit-3d").click();
  await expect(page.locator("#catalog")).not.toBeVisible();
  await expect(page.locator("#room-title")).toBeFocused();
  await page.locator("#leave-island").click();
  await page.locator("#open-catalog").click();

  await page.locator('[data-tab="projects"]').click();
  await expect(page.locator(".project-row")).toHaveCount(15);
  await page.locator("#search").fill("zzz-no-match");
  await expect(page.locator(".empty")).toBeVisible();
  await page.locator("#search").fill("Toolcall Guard");
  await expect(page.locator(".project-row")).toHaveCount(1);

  await page.locator('[data-tab="evidence"]').click();
  await expect(page.locator(".stat-card")).toHaveCount(12);
  await expect(page.locator(".miss-card")).toHaveCount(5);
  await checkNoEmDashes();

  await page.locator('[data-tab="about"]').click();
  await expect(page.locator("#catalog-content")).toContainText("8.54/10");
  await checkNoEmDashes();

  await page.locator('[data-tab="contact"]').click();
  await expect(page.locator(".email")).toHaveAttribute(
    "href",
    "mailto:brejesh.bala@gmail.com",
  );
  expect((await page.request.get("/resume.pdf")).status()).toBe(200);
});

test("desktop, laptop, tablet and phone retain calm, uncluttered layouts and capture visuals", async ({
  page,
}) => {
  test.setTimeout(75000);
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
    await page.waitForTimeout(650);
    await page.locator("#motion").click();
    await page.waitForTimeout(200);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const selector of ["#open-catalog", "#ride", "#open-passport"]) {
      await expect(page.locator(selector)).toBeInViewport();
    }
    await page.screenshot({ path: `test-results/elsewhere/${name}.png` });

    if (name === "desktop") {
      await page.locator('[data-mood="sunset"]').click();
      await page.waitForTimeout(900);
      await page.screenshot({
        path: `test-results/elsewhere/desktop-sunset.png`,
      });

      await page.locator('[data-mood="aurora"]').click();
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: `test-results/elsewhere/desktop-aurora.png`,
      });

      await page.locator('[data-mood="day"]').click();
      await page.waitForTimeout(400);
    }

    await page.locator('[data-place="0"]').click();
    await expect(page.locator("#room-title")).toHaveText("The Watchtower");
    await expect(page.locator("#leave-island")).toBeInViewport();
    await page.waitForTimeout(650);
    await page.screenshot({
      path: `test-results/elsewhere/${name}-interior.png`,
    });

    if (name === "desktop") {
      await page.locator("#island-lab").click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: `test-results/elsewhere/desktop-lab.png`,
      });
      await page.keyboard.press("Escape");
    }

    await page.locator("#island-primary").click();
    await page.locator(".project-row").first().click();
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
  await expect(page.locator("#motion")).toHaveAccessibleName("Resume motion");
  // Pressing Fly from an island under reduced motion keeps the island bar intact!
  await page.locator('[data-place="0"]').click();
  await expect(page.locator("#island-bar")).toBeVisible();
  await page.locator("#ride").click();
  await expect(page.locator("#ride")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#island-bar")).toBeVisible();
  await expect(page.locator("#toast")).toContainText("Reduced motion");

  await page.evaluate(() =>
    document
      .querySelector("canvas")!
      .dispatchEvent(
        new Event("webglcontextlost", { bubbles: true, cancelable: true }),
      ),
  );
  await expect(page.locator(".elsewhere")).toHaveClass(/unavailable/);
  await page.locator('[data-fallback-place="2"]').click();
  await page.locator("#island-primary").click();
  await page.locator(".project-row").first().click();
  await expect(page.locator(".dossier h2")).toHaveText("Toonforge");

  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(page.locator("#world")).toHaveClass(/lost/);
  await page.locator("#open-catalog").click();
  await expect(page.locator(".project-row")).toHaveCount(15);
});

test("all 15 exhibits expose real dossiers and stable deep links without moving the world", async ({
  page,
}) => {
  await page.goto("/");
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
  await expect(page.locator("#stamp-count")).toHaveText("0 / 7");
});

test("controls dialog, real airship flight, diegetic planting and vCard download", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#instructions").click();
  await expect(page.locator("#welcome")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#instructions")).toBeFocused();

  await page.locator("#ride").click();
  await expect(page.locator("#world")).toHaveAttribute(
    "data-flight",
    "taking-off",
  );
  await page.waitForTimeout(900);
  const start = (await page
    .locator("#world")
    .getAttribute("data-balloon-position"))!
    .split(",")
    .map(Number);
  await page.waitForTimeout(2200);
  const end = (await page
    .locator("#world")
    .getAttribute("data-balloon-position"))!
    .split(",")
    .map(Number);
  expect(Math.abs(end[0] - start[0])).toBeGreaterThan(1);
  await page.locator("#ride").click();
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
  }
  expect(colors.size).toBe(6);

  await page.locator("#open-catalog").click();
  await page.locator('[data-tab="contact"]').click();
  const downloadEvent = page.waitForEvent("download");
  await page.locator(".download-contact").click();
  expect((await downloadEvent).suggestedFilename()).toBe(
    "Brejesh-Balakrishnan.vcf",
  );
});

test("touch visitors can select an island, open its filtered projects and return", async ({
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
  await page.locator('[data-place="0"]').tap();
  await expect(page.locator("#world")).toHaveAttribute("data-destination", "0");
  await page.locator("#island-primary").tap();
  await page.locator(".project-row").nth(2).tap();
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
