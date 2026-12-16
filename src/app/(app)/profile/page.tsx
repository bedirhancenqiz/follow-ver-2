import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { isAdminRole, roleLabel } from "@/lib/roles";
import { avatarUrl } from "@/lib/uploads";
import { removeAvatarAction } from "@/server/actions/profile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { ProfileForm } from "./profile-form";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Profil — Follow" };

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        kicker="Hesap"
        title="Profil"
        description="Adınızı, avatarınızı ve şifrenizi buradan güncelleyebilirsiniz."
      />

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
    </div>
  );
}
