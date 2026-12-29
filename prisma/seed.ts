import "../src/lib/env";
import { hash } from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const superEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const superPassword = process.env.SUPER_ADMIN_PASSWORD;
  const superName = process.env.SUPER_ADMIN_NAME?.trim() || "Süper yönetici";

  const email = (superEmail || process.env.ADMIN_EMAIL?.trim().toLowerCase()) ?? "";
  const password = superPassword || process.env.ADMIN_PASSWORD;
  const name = superEmail ? superName : process.env.ADMIN_NAME?.trim() || "Yönetici";
  const role = superEmail ? ("SUPER_ADMIN" as const) : ("ADMIN" as const);

  if (!email || !password) {
    console.log(
      "SUPER_ADMIN_EMAIL/PASSWORD veya ADMIN_EMAIL/PASSWORD tanımlı değil, seed atlandı.",
    );
    return;
  }
  if (
    password.length < 12 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new Error(
      "Yönetici şifresi en az 12 karakter olmalı; büyük harf, küçük harf ve rakam içermeli.",
    );
  }

  let admin = await prisma.user.findUnique({ where: { email } });
  if (admin) {
    if (role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") {
      admin = await prisma.user.update({ where: { email }, data: { role: "SUPER_ADMIN" } });
      console.log(`Hesap süper yöneticiye yükseltildi: ${email}`);
    } else {
      console.log(`Yönetici zaten mevcut: ${email}`);
    }
  } else {
    admin = await prisma.user.create({
      data: { email, name, passwordHash: await hash(password, 12), role },
    });
    console.log(`${role === "SUPER_ADMIN" ? "Süper yönetici" : "Yönetici"} oluşturuldu: ${email}`);
  }

  // 1 örnek proje (yönetici OWNER)
  const key = "GENEL";
  const existing = await prisma.project.findUnique({ where: { key } });
  if (existing) {
    console.log(`Örnek proje zaten mevcut: ${key}`);
  } else {
    await prisma.project.create({
      data: {
        key,
        name: "Genel",
        description: "Ekibin ortak görevleri için örnek proje.",
        createdById: admin.id,
        members: { create: { userId: admin.id, role: "OWNER" } },
        tags: {
          create: [
            { name: "hata", color: "#dc2626" },
            { name: "iyileştirme", color: "#2563eb" },
          ],
        },
      },
    });
    console.log(`Örnek proje oluşturuldu: ${key}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
