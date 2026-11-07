"use client";

import { useActionState, useState } from "react";
import {
  updateNotificationPreferencesAction,
  type NotificationPreferencesState,
  type NotificationPreferencesValues,
} from "@/server/actions/notification-preferences";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

const EVENTS: {
  key: keyof Omit<NotificationPreferencesValues, "digestMode" | "digestHour">;
  label: string;
}[] = [
  { key: "emailOnAssigned", label: "Bana bir görev atandığında" },
  { key: "emailOnMentioned", label: "Bir yerde etiketlendiğimde" },
  { key: "emailOnStatusChanged", label: "Görevimin durumu değiştiğinde" },
  { key: "emailOnDueSoon", label: "Görevimin vadesi yaklaştığında veya geçtiğinde" },
  { key: "emailOnMessage", label: "Proje sohbetinde yeni mesaj geldiğinde" },
];

export function NotificationPreferencesForm({
  defaultValues,
}: {
  defaultValues: NotificationPreferencesValues;
}) {
  const [state, action, pending] = useActionState<NotificationPreferencesState, FormData>(
    updateNotificationPreferencesAction,
    {},
  );
  // React 19 form'u aksiyondan sonra sifirlar; onay kutulari stamp ile yeniden kurulur
  // (bkz. task-form.tsx). digestMode/digestHour kontrollu oldugu icin bu sorunu yasamaz.
  const current = state.values ?? defaultValues;
  const [digestMode, setDigestMode] = useState(current.digestMode);
  const [digestHour, setDigestHour] = useState(current.digestHour);

  return (
    <form action={action} className="space-y-5">
      <div key={state.stamp ?? 0} className="space-y-3">
        <p className="text-sm font-medium text-zinc-900">
          Uygulama içi bildirim her zaman açık. Ayrıca e-posta gönderilsin:
        </p>
        {EVENTS.map((event) => (
          <label key={event.key} className="flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              name={event.key}
              defaultChecked={current[event.key]}
              className="h-4 w-4 rounded border-zinc-300"
            />
            {event.label}
          </label>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="digestMode">Gönderim şekli</Label>
          <Select
            id="digestMode"
            name="digestMode"
            value={digestMode}
            onChange={(e) =>
              setDigestMode(e.target.value as NotificationPreferencesValues["digestMode"])
            }
          >
            <option value="INSTANT">Anlık</option>
            <option value="DAILY">Günlük özet</option>
            <option value="OFF">Kapalı</option>
          </Select>
        </div>
        {digestMode === "DAILY" && (
          <div>
            <Label htmlFor="digestHour">Özet saati</Label>
            <Select
              id="digestHour"
              name="digestHour"
              value={digestHour}
              onChange={(e) => setDigestHour(Number(e.target.value))}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>
      {digestMode !== "DAILY" && <input type="hidden" name="digestHour" value={digestHour} />}

      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}

      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </form>
  );
}
