import { expect, test } from "@playwright/test";

const CRON_SECRET = process.env.CRON_SECRET ?? "test-cron-secret";

test.describe("cron dispatch route auth", () => {
  test("rejects requests with no secret", async ({ request }) => {
    const res = await request.post("/api/cron/dispatch");
    expect(res.status()).toBe(401);
  });

  test("rejects requests with a wrong secret", async ({ request }) => {
    const res = await request.post("/api/cron/dispatch", {
      headers: { "x-cron-secret": "nope" },
    });
    expect(res.status()).toBe(401);
  });

  test("accepts a valid secret and returns a dispatch summary", async ({
    request,
  }) => {
    const res = await request.post("/api/cron/dispatch?dryRun=true", {
      headers: { "x-cron-secret": CRON_SECRET },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("dryRun", true);
    expect(body).toHaveProperty("processedJobs");
    expect(body).toHaveProperty("outcomes");
  });

  test("accepts the Authorization: Bearer form (Vercel Cron)", async ({
    request,
  }) => {
    const res = await request.get("/api/cron/dispatch?dryRun=true", {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(res.status()).toBe(200);
  });
});
