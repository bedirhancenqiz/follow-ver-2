import { describe, expect, it } from "vitest";
import { passwordPolicyError } from "@/lib/password-policy";
import { passwordSchema } from "@/lib/validation/users";
import { generateTempPassword } from "@/lib/password";

describe("şifre politikası", () => {
  it("kısa veya tek sınıflı şifreyi reddeder", () => {
    expect(passwordSchema.safeParse("admin123").success).toBe(false);
    expect(passwordSchema.safeParse("abcdefghijkl").success).toBe(false);
    expect(passwordSchema.safeParse("ABCDEFGHIJKL").success).toBe(false);
  });

  it("yeterince uzun karışık şifreyi kabul eder", () => {
    expect(passwordSchema.safeParse("GucluSifre12").success).toBe(true);
  });

  it("yaygın şifreyi ve e-posta/ad içeren şifreyi reddeder", () => {
    expect(passwordPolicyError("Password1234")).toBeTruthy();
    expect(passwordPolicyError("AliVeliSifre1", { email: "aliveli@sirket.local" })).toBeTruthy();
    expect(passwordPolicyError("GucluSifre12", { name: "Ayşe", email: "ayse@sirket.local" })).toBe(
      null,
    );
  });

  it("üretilen geçici şifre politikaya uyar", () => {
    const password = generateTempPassword();
    expect(passwordSchema.safeParse(password).success).toBe(true);
  });
});
