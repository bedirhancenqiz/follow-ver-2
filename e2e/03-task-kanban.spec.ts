import { expect, test } from "@playwright/test";
import { ADMIN, login, unique } from "./helpers";

/** Kritik akış 3: görev oluştur ve kanbanda taşı. */

test("görev oluşturulur ve kanbanda başka sütuna taşınır", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);

  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);

  const title = unique("E2E görev");
  await page.getByLabel("Başlık").fill(title);
  await page
    .getByRole("button", { name: /ekle|oluştur/i })
    .first()
    .click();
  await expect(page.getByText(title)).toBeVisible();

  // Pano görünümüne geç (varsayılan zaten Pano — SPEC.md §7 — ama URL'de garanti olsun).
  await page.getByRole("button", { name: /^pano$/i }).click();
  await expect(page).toHaveURL(/view=board/);

  const card = page.locator(`[data-task-card]:has-text("${title}")`).first();
  const target = page.locator('[data-column="IN_PROGRESS"]').first();
  await expect(card).toBeVisible();

  // @dnd-kit klavye ile de taşınabilir: sürükle-bırak yerine erişilebilir yol kullanılır.
  await card.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");

  await expect(target.getByText(title)).toBeVisible();

  // Sayfa yenilendiğinde de yeni sütunda kalmalı (iyimser güncelleme kalıcı oldu).
  await page.reload();
  await expect(target.getByText(title)).toBeVisible();
});
