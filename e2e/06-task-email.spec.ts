import { expect, test } from "@playwright/test";
import { ADMIN, clearMailbox, login, mailBody, unique, waitForMail } from "./helpers";

/**
 * Kritik akış 6: görevin e-posta ile iletilmesi (Mailpit ile).
 *
 * Atama e-postası, görev detayındaki "E-posta olarak gönder" ve listeden toplu gönderim.
 * SMTP'siz davranış ayrı koşumda sınanır: uygulama SMTP_HOST olmadan başlatılır ve
 * E2E_NO_SMTP=1 verilir (o koşumda Mailpit'li testler kendini atlar).
 */

test("görev atandığında atanan kişiye e-posta gider", async ({ page }) => {
  await clearMailbox();
  await login(page, ADMIN.email, ADMIN.password);

  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();

  // Atanacak kişiyi seç: admin kendi kendine atarsa e-posta gönderilmez (ürün kararı).
  const assignee = page.getByLabel(/atanan/i).first();
  const options = await assignee.locator("option").allTextContents();
  const other = options.find((o) => o.trim() && !/atanmamış/i.test(o) && !/admin/i.test(o));
  test.skip(!other, "Projede admin dışında atanabilecek üye yok");

  const title = unique("E-postalı görev");
  await page.getByLabel("Başlık").fill(title);
  await assignee.selectOption({ label: other! });
  await page
    .getByRole("button", { name: /ekle|oluştur/i })
    .first()
    .click();
  await expect(page.getByText(title)).toBeVisible();

  // Mailpit'e düşen atama e-postası görevin içeriğini taşımalı.
  const mail = await waitForMail(process.env.E2E_ASSIGNEE_EMAIL ?? "uye@sirket.local");
  expect(mail.Subject).toContain(title);
  const body = await mailBody(mail.ID);
  expect(body).toContain(title);
  expect(body).toMatch(/görev/i);
});

test("kendine atamada e-posta gönderilmez", async ({ page }) => {
  await clearMailbox();
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();

  const title = unique("Kendime görev");
  await page.getByLabel("Başlık").fill(title);
  await page
    .getByLabel(/atanan/i)
    .first()
    .selectOption({ label: /admin/i as unknown as string });
  await page
    .getByRole("button", { name: /ekle|oluştur/i })
    .first()
    .click();
  await expect(page.getByText(title)).toBeVisible();

  await expect(waitForMail(ADMIN.email, 4000)).rejects.toThrow();
});

// ---------- Adım 8B: manuel gönderim ----------

/** Serbest adres olarak yazılan alıcı (Mailpit her adresi kabul eder). */
const RECIPIENT = process.env.E2E_FORWARD_EMAIL ?? "e2e-alici@sirket.local";
/** SMTP'siz kurulumu sınamak için uygulama SMTP_HOST olmadan başlatılıp E2E_NO_SMTP=1 verilir. */
const NO_SMTP = process.env.E2E_NO_SMTP === "1";

async function openFirstProjectList(page: import("@playwright/test").Page) {
  await page.goto("/projects");
  await page.getByRole("link", { name: /proje/i }).first().click();
  await page.waitForURL(/\/projects\/[^/?]+/);
  const url = new URL(page.url());
  url.searchParams.set("view", "list");
  await page.goto(url.toString());
}

test("görev detayından 'E-posta olarak gönder' ile gönderilir", async ({ page }) => {
  test.skip(NO_SMTP, "SMTP kapalı koşum");
  await clearMailbox();
  await login(page, ADMIN.email, ADMIN.password);
  await openFirstProjectList(page);

  const firstTask = page.locator("tbody tr").first().getByRole("link").first();
  test.skip((await firstTask.count()) === 0, "Projede görev yok");
  const ref = (await firstTask.textContent())!.trim();
  await firstTask.click();

  await page.getByRole("button", { name: "E-posta olarak gönder" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Diğer adresler").fill(RECIPIENT);
  await dialog.getByLabel(/not/i).fill("E2E notu");
  await dialog.getByRole("button", { name: "Gönder" }).click();
  await expect(dialog.getByText(/E-posta gönderildi/)).toBeVisible();

  const mail = await waitForMail(RECIPIENT);
  expect(mail.Subject).toContain(ref);
  const body = await mailBody(mail.ID);
  expect(body).toContain("E2E notu");
  expect(body).toContain(ref);
});

test("listeden seçilen görevler tek e-postada tablo halinde gönderilir", async ({ page }) => {
  test.skip(NO_SMTP, "SMTP kapalı koşum");
  await clearMailbox();
  await login(page, ADMIN.email, ADMIN.password);
  await openFirstProjectList(page);

  const boxes = page.getByRole("checkbox", { name: /seç$/ });
  test.skip((await boxes.count()) < 2, "Projede en az iki görev gerekli");
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(page.getByText("2 seçili")).toBeVisible();

  await page.getByRole("button", { name: "E-posta olarak gönder" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Diğer adresler").fill(RECIPIENT);
  await dialog.getByRole("button", { name: "Gönder" }).click();
  await expect(dialog.getByText(/E-posta gönderildi/)).toBeVisible();

  const mail = await waitForMail(RECIPIENT);
  expect(mail.Subject).toMatch(/2 görev/);
  const body = await mailBody(mail.ID);
  expect(body).toContain("<table");
});

test("SMTP yapılandırılmamışken buton 'SMTP yapılandırılmamış' der", async ({ page }) => {
  test.skip(!NO_SMTP, "Yalnızca SMTP_HOST olmadan başlatılan uygulamada (E2E_NO_SMTP=1) koşar");
  await login(page, ADMIN.email, ADMIN.password);
  await openFirstProjectList(page);
  const firstTask = page.locator("tbody tr").first().getByRole("link").first();
  test.skip((await firstTask.count()) === 0, "Projede görev yok");
  await firstTask.click();

  const button = page.getByRole("button", { name: /SMTP yapılandırılmamış/ });
  await expect(button).toBeVisible();
  await expect(button).toBeDisabled();
});
