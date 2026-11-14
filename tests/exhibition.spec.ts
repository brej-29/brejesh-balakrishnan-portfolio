import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("review corrections preserve mobile selection, focus and fallback", async ({
  page,
}) => {
  await mkdir(".impeccable/review", { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("#prev").click();
  const marker = page.locator('[data-select="14"]');
  await expect(marker).toHaveAttribute("aria-pressed", "true");
  expect(
    await marker.evaluate((el) => {
      const a = el.getBoundingClientRect(),
        b = el.parentElement!.getBoundingClientRect();
      return a.left >= b.left && a.right <= b.right + 1;
    }),
  ).toBe(true);
  await page.locator("#motion").click();
  await page.screenshot({
    path: ".impeccable/review/mobile-last-exhibit.png",
    fullPage: true,
  });
  await page.locator("#inspect").click();
  await page.waitForTimeout(400);
  await expect(page.locator('[data-tab="contact"]')).toBeInViewport();
  await page.screenshot({
    path: ".impeccable/review/mobile-dossier.png",
    fullPage: true,
  });
  await page.locator("#back").click();
  await expect(page.locator("#catalog-content")).toBeFocused();
  await page.screenshot({
    path: ".impeccable/review/mobile-catalog.png",
    fullPage: true,
  });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(page.locator("#wind")).toBeHidden();
  await expect(page.locator("#sound")).toBeHidden();
  await page.screenshot({
    path: ".impeccable/review/mobile-fallback.png",
    fullPage: true,
  });
});

test("mechanism, catalog, keyboard and content work together", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("#machine canvas")).toBeVisible();
  await expect(page.locator("#project-title")).toHaveText("Agent GovBench");
  await page.locator("#next").click();
  await expect(page.locator("#project-title")).toHaveText("Toolcall Guard");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#project-title")).toHaveText("Agent GovBench");
  await page.locator("#explode").click();
  await expect(page.locator("#explode")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#wind").click();
  await page.locator("#explode").click();
  await page.locator("#motion").click();
  await expect(page.locator("#motion")).toHaveAttribute(
    "aria-label",
    "Resume motion",
  );
  await page.locator("#sound").click();
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#sound").click();
  await page.locator("#inspect").click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.locator(".dossier")).toContainText(
    "999 synthetic scenarios",
  );
  await expect(page.locator(".dossier")).toContainText("not tested");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).not.toBeVisible();
  await expect(page.locator("#inspect")).toBeFocused();
  await page.locator("#open-catalog").click();
  await expect(page.locator(".project-row")).toHaveCount(15);
  await page.locator("#search").fill("zzz-no-match");
  await expect(page.locator(".empty")).toBeVisible();
  await page.locator("#search").fill("Mozhi");
  await expect(page.locator(".project-row")).toHaveCount(1);
  await page.locator(".project-row").click();
  await expect(page.locator(".dossier h2")).toHaveText("Mozhi");
  await page.locator('[data-tab="experience"]').click();
  await expect(page.locator(".history-entry")).toHaveCount(6);
  await expect(page.locator("#catalog-content")).toContainText("Cloud202");
  await page.locator('[data-tab="credentials"]').click();
  await expect(page.locator(".credential")).toHaveCount(10);
  await page.locator('[data-tab="about"]').click();
  await expect(page.locator("#catalog-content")).toContainText("8.54/10");
  await expect(
    page.locator('#catalog-content a[href$="resume.pdf"]'),
  ).toBeVisible();
  await page.locator('[data-tab="contact"]').click();
  await expect(page.locator(".email")).toHaveAttribute(
    "href",
    "mailto:brejesh.bala@gmail.com",
  );
  expect((await page.request.get("/resume.pdf")).status()).toBe(200);
  expect(errors).toEqual([]);
});

test("all exhibits expose real dossiers and stable deep links", async ({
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
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.locator(".dossier h2")).toHaveText("Toolcall Guard");
});

test("responsive captures and no horizontal overflow", async ({ page }) => {
  await mkdir(".impeccable/review", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["mobile", 390, 844],
    ["tablet", 768, 1024],
    ["small", 360, 780],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.locator("#motion").click();
    await page.waitForTimeout(500);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `.impeccable/review/${name}.png`,
      fullPage: true,
    });
    await page.locator("#inspect").click();
    await expect(page.locator("#close")).toBeInViewport();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `.impeccable/review/${name}-dossier.png`,
      fullPage: true,
    });
    expect(
      await page
        .locator("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await page.keyboard.press("Escape");
  }
});

test("reduced motion and unavailable WebGL preserve content access", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#motion")).toHaveAttribute(
    "aria-label",
    "Resume motion",
  );
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.reload();
  await expect(page.locator("#machine")).toHaveClass(/lost/);
  await page.locator("#open-catalog").click();
  await expect(page.locator(".project-row")).toHaveCount(15);
});
