import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { isAdminRole, roleLabel } from "@/lib/roles";
import { avatarUrl } from "@/lib/uploads";
import { removeAvatarAction } from "@/server/actions/profile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { ProfileForm } from "./profile-form";
import { PasswordForm } from "./password-form";
import { TotpForm } from "./totp-form";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Profil — Follow" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const user = await requireUser();
  const { ok } = await searchParams;
  const security = await prisma.user.findUnique({
    where: { id: user.id },
    select: { totpEnabled: true, mustChangePassword: true },
  });

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        kicker="Hesap"
        title="Profil"
        description="Adınızı, avatarınızı ve şifrenizi buradan güncelleyebilirsiniz."
      />
      {ok === "password" && <Alert kind="success">Şifreniz güncellendi.</Alert>}
      {security?.mustChangePassword && (
        <Alert kind="error">
          Yönetici geçici şifre verdi. Devam etmek için şifrenizi değiştirin.
        </Alert>
      )}

      <Section title="Hesap bilgileri">
        <div className="flex items-center gap-4">
          <Avatar name={user.name} src={avatarUrl(user.avatarPath)} size={64} />
          <div className="text-sm">
            <p className="font-semibold">{user.email}</p>
            <p className="mt-1">
              <Badge tone={isAdminRole(user.role) ? "amber" : "zinc"}>{roleLabel(user.role)}</Badge>
            </p>
          </div>
          {user.avatarPath && (
            <form action={removeAvatarAction} className="ml-auto">
              <Button type="submit" variant="ghost" size="sm">
                Avatarı kaldır
              </Button>
            </form>
          )}
        </div>
        <ProfileForm defaultName={user.name} />
      </Section>

      <Section title="Şifre değiştir">
        <PasswordForm />
      </Section>

      <Section title="İki aşamalı doğrulama">
        <TotpForm enabled={Boolean(security?.totpEnabled)} />
      </Section>
    </div>
  );
}
