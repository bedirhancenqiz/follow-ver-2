import type { TeamOption } from "@/server/queries/teams";

/**
 * Birim onay kutulari (name="teamIds"): davet, kullanici olusturma ve kullanici satirindaki
 * "birimler" formu ayni alani kullanir. Kontrolsuzdur; form her gonderimde yeniden okunur.
 */
export function TeamPicker({
  teams,
  selected = [],
  legend = "Birimler",
}: {
  teams: TeamOption[];
  selected?: string[];
  legend?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
        {legend}
      </legend>
      {teams.length === 0 ? (
        <p className="text-muted text-xs">
          Henüz birim yok. Önce &quot;Birimler&quot; sayfasından birim oluşturun.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {teams.map((team) => (
            <label
              key={team.id}
              className="flex cursor-pointer items-center gap-1.5 border border-[var(--color-divider)] px-2 py-1 text-xs hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
            >
              <input
                type="checkbox"
                name="teamIds"
                value={team.id}
                defaultChecked={selected.includes(team.id)}
              />
              <span className="h-2 w-2 shrink-0" style={{ backgroundColor: team.color }} />
              {team.name}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
