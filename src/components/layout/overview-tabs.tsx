import Link from "next/link";

type OverviewTab = "panel" | "team" | "reports";

const TABS: { id: OverviewTab; href: string; label: string; adminOnly?: boolean }[] = [
  { id: "panel", href: "/", label: "Panel" },
  { id: "team", href: "/team", label: "Ekip" },
  { id: "reports", href: "/admin/reports", label: "Raporlar", adminOnly: true },
];

/**
 * "Genel bakış" sekmeleri: Panel, Ekip ve Raporlar sayfalarının üstünde aynı şerit durur.
 * Yalnızca gezinmedir; Raporlar sekmesi admin olmayana gösterilmez, sayfanın kendi
 * koruması (requireAdmin) ayrıca geçerlidir.
 */
export function OverviewTabs({ current, isAdmin }: { current: OverviewTab; isAdmin: boolean }) {
  return (
    <nav aria-label="Genel bakış" className="mb-4 flex border-b border-[var(--color-divider)]">
      {TABS.filter((tab) => isAdmin || !tab.adminOnly).map((tab) => {
        const active = tab.id === current;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`font-heading -mb-px border-b-2 px-3 py-2 text-[13px] font-extrabold ${
              active
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
