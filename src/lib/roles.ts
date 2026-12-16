import type { Role } from "@/generated/prisma/client";

export function isAdminRole(role: Role): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function isSuperAdminRole(role: Role): boolean {
  return role === "SUPER_ADMIN";
}

export function roleLabel(role: Role): string {
  if (role === "SUPER_ADMIN") return "Süper yönetici";
  if (role === "ADMIN") return "Yönetici";
  return "Üye";
}
