import { describe, expect, it } from "vitest";
import { isAllowedRecipient } from "@/lib/mail";

describe("e-posta alan adı kısıtı", () => {
  const domains = ["sirket.local"];

  it("izinli alan adını kabul eder", () => {
    expect(isAllowedRecipient("ali@sirket.local", domains)).toBe(true);
    expect(isAllowedRecipient("ali@mail.sirket.local", domains)).toBe(true);
  });

  it("tırnak ve ikinci @ ile kısıtı aşmayı reddeder", () => {
    expect(isAllowedRecipient('"user@sirket.local"@evil.example', domains)).toBe(false);
    expect(isAllowedRecipient("user@sirket.local.evil.example", domains)).toBe(false);
    expect(isAllowedRecipient("user@evil.example", domains)).toBe(false);
  });
});
