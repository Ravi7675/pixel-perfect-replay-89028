import { describe, it, expect } from "vitest";
import { normalizeIndianMobile, phoneToAuthEmail, smsUnavailable, verifyDemoOtp } from "@/lib/phoneAuth";

describe("mobile sign-in", () => {
  it("accepts 10-digit numbers starting 6-9, with or without +91", () => {
    expect(normalizeIndianMobile("98450 12345")).toBe("9845012345");
    expect(normalizeIndianMobile("+91 98450-12345")).toBe("9845012345");
    expect(normalizeIndianMobile("0091 98450-12345")).toBe("9845012345");
    expect(normalizeIndianMobile("0 98450 12345")).toBe("9845012345");
  });
  it("rejects invalid numbers", () => {
    expect(normalizeIndianMobile("12345")).toBeNull();
    expect(normalizeIndianMobile("5845012345")).toBeNull();
  });
  it("maps the same number to the same login", () => {
    const normalized = normalizeIndianMobile("+919845012345");
    expect(normalized).toBe("9845012345");
    if (!normalized) throw new Error("Expected a valid phone");
    expect(phoneToAuthEmail("9845012345")).toBe(phoneToAuthEmail(normalized));
  });
  it("accepts 123456 only within the demo verification window", () => {
    expect(verifyDemoOtp("123456", 1000, 2000)).toBe(true);
    expect(verifyDemoOtp("654321", 1000, 2000)).toBe(false);
    expect(verifyDemoOtp("123456", 1000, 301001)).toBe(false);
  });
  it("only falls back for missing SMS configuration, never bad OTP or outages", () => {
    expect(smsUnavailable("phone_provider_disabled", "Phone provider is disabled")).toBe(true);
    expect(smsUnavailable("otp_expired", "Invalid code")).toBe(false);
    expect(smsUnavailable(undefined, "Network error")).toBe(false);
    expect(smsUnavailable("over_sms_send_rate_limit", "Too many requests")).toBe(false);
  });
});
