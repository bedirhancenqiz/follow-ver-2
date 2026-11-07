import { expect, test } from "@playwright/test";
import { ADMIN, login, unique } from "./helpers";

/** Kritik akış 5: sohbet mesajı. */

test("projeye mesaj gönderilir ve listede görünür", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);

  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await page.getByRole("link", { name: /sohbet/i }).click();
  await expect(page).toHaveURL(/\/chat$/);

  const message = unique("E2E mesaj");
  await page.getByRole("textbox").first().fill(message);
  await page.keyboard.press("Enter");

  await expect(page.getByText(message)).toBeVisible();

  // Yenilendiğinde de durur (kalıcı yazıldı).
  await page.reload();
  await expect(page.getByText(message)).toBeVisible();
});

test("mesajdan görev oluşturulur", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await page.getByRole("link", { name: /sohbet/i }).click();

  const message = unique("Göreve dönüşecek mesaj");
  await page.getByRole("textbox").first().fill(message);
  await page.keyboard.press("Enter");
  await expect(page.getByText(message)).toBeVisible();

  const row = page.locator(`[data-message]:has-text("${message}")`).first();
  await row.hover();
  await row.getByRole("button", { name: /görev/i }).click();

  await expect(page.getByText(/görev oluşturuldu|oluşturuldu/i)).toBeVisible();
});
