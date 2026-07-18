import { afterEach, describe, expect, it, vi } from "vitest";
import {
  InvalidPhoneError,
  isValidPhone,
  normalizePhone,
} from "../../src/lib/phone";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("phone normalization (default: UK only)", () => {
  it("normalizes a UK E.164 number unchanged", () => {
    expect(normalizePhone("+447400123456")).toBe("+447400123456");
  });

  it("normalizes a UK national number to E.164", () => {
    expect(normalizePhone("07400 123456")).toBe("+447400123456");
    expect(normalizePhone("020 7946 0018")).toBe("+442079460018");
  });

  it("rejects a non-UK number by default", () => {
    // Valid US number, but only GB is allowed by default.
    expect(() => normalizePhone("+16502530000")).toThrow(InvalidPhoneError);
    expect(isValidPhone("+16502530000")).toBe(false);
  });

  it("throws InvalidPhoneError for junk input", () => {
    expect(() => normalizePhone("not a phone")).toThrow(InvalidPhoneError);
    expect(() => normalizePhone("")).toThrow(InvalidPhoneError);
  });

  it("isValidPhone reflects validity without throwing", () => {
    expect(isValidPhone("+447400123456")).toBe(true);
    expect(isValidPhone("123")).toBe(false);
  });
});

describe("phone normalization (configurable countries)", () => {
  it("accepts a country added to PHONE_COUNTRIES", () => {
    vi.stubEnv("PHONE_COUNTRIES", "GB,US");
    expect(normalizePhone("+16502530000")).toBe("+16502530000");
    expect(normalizePhone("+447400123456")).toBe("+447400123456");
  });

  it("parses national input using PHONE_DEFAULT_COUNTRY", () => {
    vi.stubEnv("PHONE_COUNTRIES", "US");
    vi.stubEnv("PHONE_DEFAULT_COUNTRY", "US");
    expect(normalizePhone("(650) 253-0000")).toBe("+16502530000");
    // A UK number is no longer allowed.
    expect(isValidPhone("+447400123456")).toBe(false);
  });
});
