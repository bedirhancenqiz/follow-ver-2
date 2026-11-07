import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { avatarUrl } from "@/lib/uploads";
import { removeAvatarAction } from "@/server/actions/profile";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "./profile-form";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Profil — Follow" };

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Profil</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Adınızı, avatarınızı ve şifrenizi buradan güncelleyebilirsiniz.
        </p>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="font-medium text-zinc-900">Hesap bilgileri</h2>
        <div className="mt-4 flex items-center gap-4">
          <Avatar name={user.name} src={avatarUrl(user.avatarPath)} size={64} />
          <div className="text-sm">
            <p className="font-medium text-zinc-900">{user.email}</p>
            <p className="mt-1">
              <Badge tone={user.role === "ADMIN" ? "amber" : "zinc"}>
                {user.role === "ADMIN" ? "Yönetici" : "Üye"}
              </Badge>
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
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="font-medium text-zinc-900">Şifre değiştir</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
