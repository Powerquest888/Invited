import { customAlphabet } from "nanoid";

// URL-safe, unambiguous alphabet (excludes 0/O/1/l/I to avoid confusion when
// a slug is read aloud or typed by hand).
const SLUG_ALPHABET = "23456789abcdefghijkmnpqrstuvwxyz";

export const SLUG_LENGTH = 10;

const generate = customAlphabet(SLUG_ALPHABET, SLUG_LENGTH);

/** Generate a single random 10-character public slug. */
export function generateSlug(): string {
  return generate();
}

/**
 * Generate a slug that does not already exist, using the injected `exists`
 * check (typically a DB lookup). Retries on collision up to `maxAttempts`.
 */
export async function generateUniqueSlug(
  exists: (slug: string) => Promise<boolean>,
  maxAttempts = 10,
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const slug = generateSlug();
    if (!(await exists(slug))) {
      return slug;
    }
  }
  throw new Error(
    `Failed to generate a unique slug after ${maxAttempts} attempts.`,
  );
}
