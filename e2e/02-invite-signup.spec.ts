import { expect, test } from "@playwright/test";
import {
  ADMIN,
  clearMailbox,
  linkFrom,
  login,
  logout,
  mailBody,
  unique,
  waitForMail,
} from "./helpers";

/** Kritik akış 2: davet ile kayıt (Mailpit üzerinden). */

test("yönetici davet gönderir, davetli hesabını oluşturup giriş yapar", async ({ page }) => {
  await clearMailbox();
  const email = `${unique("davetli")}@sirket.local`;
  const password = "Yeni-Parola-123";

  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/users");
  await page.getByLabel("E-posta").fill(email);
  await page.getByRole("button", { name: /davet/i }).first().click();
  await expect(page.getByText(/davet gönderildi|davet edildi/i)).toBeVisible();

  const mail = await waitForMail(email);
  const link = linkFrom(await mailBody(mail.ID), "/invite/");

  await logout(page);
  await page.goto(link);
  await page.getByLabel("Ad Soyad").fill("Davetli Kişi");
  await page.getByLabel(/^Şifre$/).fill(password);
  await page.getByRole("button", { name: /hesab|oluştur|kaydol/i }).click();

  await logout(page);
  await login(page, email, password);
  // Basarili giris Panel'e duser (SPEC.md §5.2 — "Merhaba" basligi tasarimda yok).
  await expect(page.getByRole("heading", { name: /panel/i })).toBeVisible();

  // Yeni kullanıcı hiçbir projeye üye değildir (ürün kararı).
  await page.goto("/projects");
  await expect(page.getByText(/henüz.*proje|proje yok/i)).toBeVisible();
});

test("davet bağlantısı tek kullanımlıktır", async ({ page }) => {
  await clearMailbox();
  const email = `${unique("tekrar")}@sirket.local`;

  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/users");
  await page.getByLabel("E-posta").fill(email);
  await page.getByRole("button", { name: /davet/i }).first().click();

  const mail = await waitForMail(email);
  const link = linkFrom(await mailBody(mail.ID), "/invite/");

  await logout(page);
  await page.goto(link);
  await page.getByLabel("Ad Soyad").fill("Tekrar Deneme");
  await page.getByLabel(/^Şifre$/).fill("Parola-123456");
  await page.getByRole("button", { name: /hesab|oluştur|kaydol/i }).click();

  // Aynı bağlantı ikinci kez açıldığında geçersiz olmalı.
  await logout(page);
  await page.goto(link);
  await expect(page.getByText(/geçersiz|süresi dolmuş|kullanılmış/i)).toBeVisible();
});
