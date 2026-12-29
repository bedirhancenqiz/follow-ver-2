import { expect, test } from "@playwright/test";
import { ADMIN, login } from "./helpers";

/** Kritik akış 1: giriş. */

test("doğru bilgilerle giriş yapılır", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  // Basarili giris Panel'e duser (SPEC.md §5.2 — "Merhaba" basligi tasarimda yok).
  await expect(page.getByRole("heading", { name: /panel/i })).toBeVisible();
});

test("yanlış şifre reddedilir ve hangi alanın hatalı olduğu sızmaz", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(ADMIN.email);
  await page.getByLabel("Şifre").fill("kesinlikle-yanlis-parola");
  await page.getByRole("button", { name: /devam et|giriş/i }).click();
  await expect(page.getByText(/e-posta veya şifre hatalı/i)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("oturumsuz kullanıcı korumalı sayfadan login'e yönlendirilir", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/login/);
});

test("çok sayıda hatalı denemeden sonra hız sınırı devreye girer", async ({ page }) => {
  const email = `bilinmeyen-${Date.now()}@sirket.local`;
  for (let i = 0; i < 6; i++) {
    await page.goto("/login");
    await page.getByLabel("E-posta").fill(email);
    await page.getByLabel("Şifre").fill("yanlis");
    await page.getByRole("button", { name: /devam et|giriş/i }).click();
    await page.waitForLoadState("networkidle");
  }
  await expect(page.getByText(/çok fazla deneme/i)).toBeVisible();
});
