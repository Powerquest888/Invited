import { describe, expect, it, vi } from "vitest";
import {
  SLUG_LENGTH,
  generateSlug,
  generateUniqueSlug,
} from "../../src/lib/slug";

describe("slug generation", () => {
  it("produces a 10-character slug from the unambiguous alphabet", () => {
    const slug = generateSlug();
    expect(slug).toHaveLength(SLUG_LENGTH);
    expect(slug).toMatch(/^[23456789abcdefghijkmnpqrstuvwxyz]+$/);
  });

  it("returns a slug immediately when there is no collision", async () => {
    const exists = vi.fn().mockResolvedValue(false);
    const slug = await generateUniqueSlug(exists);
    expect(slug).toHaveLength(SLUG_LENGTH);
    expect(exists).toHaveBeenCalledTimes(1);
  });

  it("retries on collision until a free slug is found", async () => {
    const exists = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    const slug = await generateUniqueSlug(exists);
    expect(slug).toHaveLength(SLUG_LENGTH);
    expect(exists).toHaveBeenCalledTimes(3);
  });

  it("throws after exhausting the maximum number of attempts", async () => {
    const exists = vi.fn().mockResolvedValue(true);
    await expect(generateUniqueSlug(exists, 3)).rejects.toThrow(
      /unique slug after 3 attempts/,
    );
    expect(exists).toHaveBeenCalledTimes(3);
  });
});
