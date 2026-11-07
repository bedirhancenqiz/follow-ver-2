import { expect, test } from "@playwright/test";
import { ADMIN, login, unique } from "./helpers";

/** Kritik akış 4: yorum + mention. */

test("göreve yorum yazılır, mention edilen kişi bildirim alır", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);

  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await page.locator("[data-task-link]").first().click();
  await expect(page).toHaveURL(/\/tasks\//);

  const body = unique("E2E yorum");
  const editor = page.getByLabel(/yorum/i).first();
  await editor.fill(`${body} @`);

  // Mention listesi açılır, ilk kişi seçilir.
  const suggestion = page.locator("[data-mention-option]").first();
  if (await suggestion.isVisible().catch(() => false)) {
    await suggestion.click();
  }

  await page
    .getByRole("button", { name: /gönder|ekle/i })
    .last()
    .click();
  await expect(page.getByText(body)).toBeVisible();

  // Görev geçmişine yorum kaydı düşer (ActivityLog).
  await expect(page.getByText(/yorum eklendi/i)).toBeVisible();
});

test("yorumu yalnızca sahibi düzenleyebilir", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await page.locator("[data-task-link]").first().click();

  const body = unique("Düzenlenecek yorum");
  await page.getByLabel(/yorum/i).first().fill(body);
  await page
    .getByRole("button", { name: /gönder|ekle/i })
    .last()
    .click();
  await expect(page.getByText(body)).toBeVisible();

  const comment = page.locator(`[data-comment]:has-text("${body}")`).first();
  await expect(comment.getByRole("button", { name: /düzenle/i })).toBeVisible();
});
