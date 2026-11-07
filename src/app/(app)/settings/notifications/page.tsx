import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { getPreferences } from "@/server/notification-preferences";
import { NotificationPreferencesForm } from "./notification-preferences-form";

export const metadata: Metadata = { title: "Bildirim tercihleri — Follow" };

export default async function NotificationPreferencesPage() {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);

  return (
    <div className="max-w-2xl">
      <header className="mb-6 border-b-2 border-[var(--color-divider)] pb-4">
        <h1 className="font-heading text-[32px] leading-none font-extrabold">
          Bildirim tercihleri
        </h1>
        <p className="text-muted mt-2 text-sm">
          Uygulama içi bildirimler her zaman açıktır. Aşağıdan hangi olaylarda ayrıca e-posta almak
          istediğinizi ve gönderim şeklini seçebilirsiniz.
        </p>
      </header>

      <section className="border border-[var(--color-divider)] bg-[var(--color-surface)] p-5">
        <NotificationPreferencesForm
          defaultValues={{
            emailOnAssigned: prefs.emailOnAssigned,
            emailOnMentioned: prefs.emailOnMentioned,
            emailOnStatusChanged: prefs.emailOnStatusChanged,
            emailOnDueSoon: prefs.emailOnDueSoon,
            emailOnMessage: prefs.emailOnMessage,
            digestMode: prefs.digestMode,
            digestHour: prefs.digestHour,
          }}
        />
      </section>
    </div>
  );
}
