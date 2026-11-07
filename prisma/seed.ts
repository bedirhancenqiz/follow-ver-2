import "../src/lib/env";
import { hash } from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Yönetici";

  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD tanımlı değil, seed atlandı.");
    return;
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD en az 8 karakter olmalı.");
  }

  // 1 yönetici
  let admin = await prisma.user.findUnique({ where: { email } });
  if (admin) {
    console.log(`Yönetici zaten mevcut: ${email}`);
  } else {
    admin = await prisma.user.create({
      data: { email, name, passwordHash: await hash(password, 12), role: "ADMIN" },
    });
    console.log(`Yönetici oluşturuldu: ${email}`);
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
