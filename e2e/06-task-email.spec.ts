import { expect, test } from "@playwright/test";
import { ADMIN, clearMailbox, login, mailBody, unique, waitForMail } from "./helpers";

/**
 * Kritik akış 6: görevin e-posta ile iletilmesi (Mailpit ile).
 *
 * Bugün çalışan yol: görev BİRİNE ATANDIĞINDA atanan kişiye e-posta gider.
 * Görev detayındaki "E-posta olarak gönder" butonu ve listeden toplu gönderim
 * geliştirme sırasının 8B adımıdır ve HENÜZ YOK — o testler test.fixme olarak duruyor.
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

// ---------- Adım 8B tamamlanınca açılacak ----------

test.fixme("görev detayından 'E-posta olarak gönder' ile seçilen üyeye gönderilir", async () => {
  // Özellik henüz yok (CLAUDE.md geliştirme sırası 8B).
});

test.fixme("listeden seçilen görevler tek e-postada tablo halinde gönderilir", async () => {
  // Özellik henüz yok (CLAUDE.md geliştirme sırası 8B).
});

test.fixme("SMTP yapılandırılmamışken buton 'SMTP yapılandırılmamış' der", async () => {
  // Özellik henüz yok (CLAUDE.md geliştirme sırası 8B).
});
