import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { getPreferences } from "@/server/notification-preferences";
import { NotificationPreferencesForm } from "./notification-preferences-form";

export const metadata: Metadata = { title: "Bildirim tercihleri — Follow" };

export default async function NotificationPreferencesPage() {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Bildirim tercihleri</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Uygulama içi bildirimler her zaman açıktır. Aşağıdan hangi olaylarda ayrıca e-posta almak
          istediğinizi ve gönderim şeklini seçebilirsiniz.
        </p>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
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
