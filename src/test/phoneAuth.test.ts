import { describe, it, expect } from "vitest";
import { normalizeIndianMobile, phoneToAuthEmail } from "@/lib/phoneAuth";

describe("mobile sign-in", () => {
  it("accepts 10-digit numbers starting 6-9, with or without +91", () => {
    expect(normalizeIndianMobile("98450 12345")).toBe("9845012345");
    expect(normalizeIndianMobile("+91 98450-12345")).toBe("9845012345");
  });
  it("rejects invalid numbers", () => {
    expect(normalizeIndianMobile("12345")).toBeNull();
    expect(normalizeIndianMobile("5845012345")).toBeNull();
  });
  it("maps the same number to the same login", () => {
    expect(phoneToAuthEmail("9845012345")).toBe(phoneToAuthEmail(normalizeIndianMobile("+919845012345")!));
  });
});
