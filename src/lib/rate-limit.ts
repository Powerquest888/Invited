import { prisma } from "./prisma";

export const MAX_CODE_REQUESTS = 3;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

/** Pure predicate: has the caller already hit the request cap in the window? */
export function isRateLimited(
  recentCount: number,
  max: number = MAX_CODE_REQUESTS,
): boolean {
  return recentCount >= max;
}

export interface RateLimitResult {
  allowed: boolean;
  recentCount: number;
}

/**
 * Records a login code request for `phone` unless the rate limit
 * (max {@link MAX_CODE_REQUESTS} per {@link RATE_LIMIT_WINDOW_MS}) is exceeded.
 */
export async function recordAndCheckCodeRequest(
  phone: string,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
  const recentCount = await prisma.loginCodeRequest.count({
    where: { phone, createdAt: { gte: windowStart } },
  });

  if (isRateLimited(recentCount)) {
    return { allowed: false, recentCount };
  }

  await prisma.loginCodeRequest.create({ data: { phone } });
  return { allowed: true, recentCount: recentCount + 1 };
}
