import { expect, type Locator, type Page } from "@playwright/test";
import { totpCode } from "../src/lib/totp";

/** Mailpit API adresi (docker-compose.test.yml). */
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";

export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@sirket.local",
  password: process.env.E2E_ADMIN_PASSWORD ?? "admin-parola-123",
};

/** E2E aynı süreçte koşar; kayıt sırasında okunan TOTP sırları sonraki girişlerde kullanılır. */
const totpSecrets = new Map<string, string>();

async function submitPassword(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: /devam et|giriş/i }).click();
}

async function enrollTotpIfNeeded(page: Page, email: string): Promise<void> {
  if (!page.url().includes("/setup-2fa")) return;
  const secret = await page.locator("[data-totp-secret]").getAttribute("data-totp-secret");
  if (!secret) throw new Error("Kurulum sayfasında TOTP sırrı yok.");
  totpSecrets.set(email.toLowerCase(), secret);
  await page.getByLabel(/kod/i).fill(totpCode(secret));
  await page.getByRole("button", { name: /kaydı tamamla/i }).click();
  await expect(page).toHaveURL(/\/login/);
}

async function submitTotpIfNeeded(page: Page, email: string): Promise<void> {
  const codeField = page.getByLabel("Doğrulama kodu");
  if (!(await codeField.isVisible().catch(() => false))) return;
  const secret = totpSecrets.get(email.toLowerCase());
  if (!secret) throw new Error(`${email} için TOTP sırrı yok; önce kurulum yapılmalı.`);
  await codeField.fill(totpCode(secret));
  await page.getByRole("button", { name: /giriş/i }).click();
}

export async function login(page: Page, email: string, password: string): Promise<void> {
  await submitPassword(page, email, password);
  const qr = page.locator("[data-totp-secret]");
  const totpField = page.getByLabel("Doğrulama kodu");
  await expect(qr.or(totpField)).toBeVisible();

  if (await qr.isVisible()) {
    await enrollTotpIfNeeded(page, email);
    await submitPassword(page, email, password);
    await expect(totpField).toBeVisible();
  }

  await submitTotpIfNeeded(page, email);
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page).not.toHaveURL(/\/setup-2fa/);
}

export async function logout(page: Page): Promise<void> {
  await page.goto("/logout");
  await expect(page).toHaveURL(/\/login/);
}

/**
 * Proje listesindeki ilk projeyi açar. Sol menüdeki "Projeler" bağlantısı da /proje/i ile
 * eşleştiği için bağlantı ana içerikte ve adresine göre aranır.
 */
export async function openFirstProject(page: Page): Promise<void> {
  await page.goto("/projects");
  await page.locator('main a[href^="/projects/"]').first().click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
}

/** Proje ekranındaki "Yeni görev" penceresini açar; form alanları bu pencerenin içindedir. */
export async function openNewTaskDialog(page: Page): Promise<Locator> {
  await page.locator("main").getByRole("button", { name: "Yeni görev" }).click();
  const dialog = page.getByRole("dialog", { name: "Yeni görev" });
  await expect(dialog).toBeVisible();
  return dialog;
}

// ---------- Mailpit ----------

type MailpitMessage = { ID: string; To: { Address: string }[]; Subject: string };

export async function clearMailbox(): Promise<void> {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" });
}

/** Alicisi verilen adres olan SON e-postayi bekler ve doner. */
export async function waitForMail(to: string, timeoutMs = 15_000): Promise<MailpitMessage> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/messages?limit=50`);
    if (res.ok) {
      const body = (await res.json()) as { messages: MailpitMessage[] };
      const found = body.messages.find((m) =>
        m.To.some((addr) => addr.Address.toLowerCase() === to.toLowerCase()),
      );
      if (found) return found;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${to} adresine e-posta gelmedi (${timeoutMs} ms)`);
}

/** E-postanin duz metin govdesi. */
export async function mailBody(id: string): Promise<string> {
  const res = await fetch(`${MAILPIT}/api/v1/message/${id}`);
  const body = (await res.json()) as { Text?: string; HTML?: string };
  return `${body.Text ?? ""}\n${body.HTML ?? ""}`;
}

/** E-posta govdesindeki ilk uygulama bağlantısını (davet/sıfırlama) çıkarır. */
export function linkFrom(body: string, pathPrefix: string): string {
  const match = new RegExp(`https?://[^\\s"'<>]+${pathPrefix}[^\\s"'<>]+`).exec(body);
  if (!match) throw new Error(`E-postada ${pathPrefix} bağlantısı yok:\n${body.slice(0, 500)}`);
  return match[0];
}

/** Benzersiz test verisi: aynı veritabanında tekrar tekrar koşulabilsin. */
export const unique = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
