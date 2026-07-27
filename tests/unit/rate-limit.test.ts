import { describe, expect, it } from "vitest";
import { MAX_CODE_REQUESTS, isRateLimited } from "../../src/lib/rate-limit";

describe("isRateLimited", () => {
  it("allows requests below the cap", () => {
    expect(isRateLimited(0)).toBe(false);
    expect(isRateLimited(MAX_CODE_REQUESTS - 1)).toBe(false);
  });

  it("blocks once the cap is reached", () => {
    expect(isRateLimited(MAX_CODE_REQUESTS)).toBe(true);
    expect(isRateLimited(MAX_CODE_REQUESTS + 5)).toBe(true);
  });

  it("respects a custom max", () => {
    expect(isRateLimited(2, 5)).toBe(false);
    expect(isRateLimited(5, 5)).toBe(true);
  });
});
