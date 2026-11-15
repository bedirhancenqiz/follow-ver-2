import { DUE_REMINDER_OPTIONS, dueReminderLabel } from "@/lib/validation/projects";
import { Label, Select } from "@/components/ui/input";

/** Projenin vade hatirlatma suresi: atanan kisiye vadeden kac gun once e-posta + bildirim gider. */
export function DueReminderSelect({ id, defaultValue = 1 }: { id: string; defaultValue?: number }) {
  return (
    <div>
      <Label htmlFor={id}>Vade hatırlatması</Label>
      <Select id={id} name="dueReminderDays" defaultValue={String(defaultValue)}>
        {DUE_REMINDER_OPTIONS.map((days) => (
          <option key={days} value={days}>
            {dueReminderLabel(days)}
          </option>
        ))}
      </Select>
      <p className="text-muted mt-1 text-xs">
        Görevin atandığı kişiye vadeden önce e-posta ve bildirim gider. Vade geçince gönderilen
        &quot;gecikti&quot; uyarısı bu ayardan etkilenmez.
      </p>
    </div>
  );
}
