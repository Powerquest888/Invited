import { expect, type Page, test } from "@playwright/test";

const CRON_SECRET = process.env.CRON_SECRET ?? "test-cron-secret";

function ukPhone(): string {
  const suffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  return `+447400${suffix}`;
}

async function login(page: Page, name: string) {
  await page.goto("/login");
  await page.getByLabel(/your name/i).fill(name);
  await page.getByLabel(/mobile number/i).fill(ukPhone());
  await page.getByRole("button", { name: /send code/i }).click();
  const code = page.getByLabel(/verification code/i);
  await expect(code).toBeVisible();
  await code.fill("000000");
  await page.getByRole("button", { name: /verify & continue/i }).click();
  await expect(page).toHaveURL(/\/app$/);
}

function localDateTime(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

async function createEvent(page: Page, title: string) {
  await page.goto("/app/new");
  await page.getByLabel(/title/i).fill(title);
  await page.getByLabel(/^starts at$/i).fill(localDateTime(14));
  await page.getByLabel(/rsvp deadline/i).fill(localDateTime(10));
  await page
    .getByLabel(/why this deadline matters/i)
    .fill("I need final numbers to confirm the booking.");
  await page.getByRole("button", { name: /create event/i }).click();
  await expect(page).toHaveURL(/\/app\/events\/[^/]+$/);
  const id = page.url().split("/").pop() as string;
  return id;
}

test.describe("dashboard non-responder tools", () => {
  test("a manually-added guest appears in the list and in the reminder audience", async ({
    page,
    request,
  }) => {
    await login(page, "Sarah Ahmed");
    const eventId = await createEvent(page, `Control room ${Date.now()}`);

    const guestName = `Manual Guest ${Date.now()}`;
    await page.getByLabel(/^name$/i).fill(guestName);
    await page.getByLabel(/mobile number/i).fill(ukPhone());
    await page.getByRole("button", { name: /add guest/i }).click();

    // Appears in the response list, flagged as host-added.
    const row = page.getByText(guestName);
    await expect(row).toBeVisible();
    await expect(page.getByText(/added by you/i)).toBeVisible();

    // Queue an immediate nudge to non-responders, then dry-run the dispatcher
    // and confirm this event's DEADLINE_DAY reminder has a recipient.
    await page
      .getByRole("button", { name: /nudge non-responders now/i })
      .click();
    await expect(
      page.getByRole("button", { name: /nudge non-responders now/i }),
    ).toBeDisabled();

    const res = await request.post("/api/cron/dispatch?dryRun=true", {
      headers: { "x-cron-secret": CRON_SECRET },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const outcome = body.outcomes.find(
      (o: { eventId: string; kind: string }) =>
        o.eventId === eventId && o.kind === "DEADLINE_DAY",
    );
    expect(outcome).toBeTruthy();
    expect(outcome.recipients).toBeGreaterThanOrEqual(1);
  });

  test("close then reopen RSVPs, and cancel the event", async ({ page }) => {
    await login(page, "Closer Host");
    await createEvent(page, `Closeable ${Date.now()}`);

    await page.getByRole("button", { name: /close rsvps now/i }).click();
    await expect(page.getByText(/rsvps are closed/i)).toBeVisible();

    await page.getByRole("button", { name: /reopen rsvps/i }).click();
    await expect(
      page.getByRole("button", { name: /close rsvps now/i }),
    ).toBeVisible();

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /cancel event/i }).click();
    await expect(
      page.getByText(/this event has been cancelled/i),
    ).toBeVisible();
  });
});
