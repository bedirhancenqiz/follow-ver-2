const COMMON = new Set([
  "password",
  "password123",
  "password1234",
  "123456789012",
  "qwertyuiopas",
  "admin123456",
  "admin1234567",
  "follow123456",
  "sirket123456",
  "changeme1234",
  "welcome12345",
]);

/** Şema kontrolünden geçen şifre için ek politika. Hata metni veya null. */
export function passwordPolicyError(
  password: string,
  context: { name?: string; email?: string } = {},
): string | null {
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "Bu şifre çok yaygın; başka bir şifre seçin.";
  const local = context.email?.split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= 3 && lower.includes(local)) {
    return "Şifre e-posta adresinizi içeremez.";
  }
  const name = context.name?.trim().toLowerCase() ?? "";
  if (name.length >= 3 && lower.includes(name)) {
    return "Şifre adınızı içeremez.";
  }
  return null;
}
