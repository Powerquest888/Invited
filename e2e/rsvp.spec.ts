import { expect, type Page, test } from "@playwright/test";

function ukPhone(): string {
  const suffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  return `+447400${suffix}`;
}

function localDateTime(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

async function loginAsHost(page: Page, name: string) {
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

/** Create an event through the host UI and return its public slug + event id. */
async function createEvent(
  page: Page,
  opts: { title: string; guestCap?: number },
): Promise<{ slug: string; eventId: string }> {
  await page.goto("/app/new");
  await page.getByLabel(/title/i).fill(opts.title);
  await page.getByLabel(/^starts at$/i).fill(localDateTime(14));
  await page.getByLabel(/rsvp deadline/i).fill(localDateTime(10));
  await page
    .getByLabel(/why this deadline matters/i)
    .fill("I need final numbers to confirm the booking.");
  if (opts.guestCap !== undefined) {
    await page.getByLabel(/guest cap/i).fill(String(opts.guestCap));
  }
  await page.getByRole("button", { name: /create event/i }).click();
  await expect(page).toHaveURL(/\/app\/events\/[^/]+$/);

  const eventId = page.url().split("/").pop() as string;
  const linkText = await page.getByText(/\/i\//).innerText();
  const slug = linkText.split("/i/")[1].trim();
  return { slug, eventId };
}

test.describe("public invitation and RSVP flow", () => {
  test("a guest can accept, and change their answer later", async ({
    page,
  }) => {
    await loginAsHost(page, "Sarah Ahmed");
    const { slug } = await createEvent(page, { title: `Dinner ${Date.now()}` });
    const guest = ukPhone();

    // Accept.
    await page.goto(`/i/${slug}`);
    await expect(page.getByText(/verified host/i)).toBeVisible();
    await page.getByRole("button", { name: /i'm in/i }).click();
    await page.getByLabel(/your name/i).fill("Alex Taylor");
    await page.getByLabel(/mobile number/i).fill(guest);
    await page.getByRole("button", { name: /send my reply/i }).click();

    await expect(
      page.getByRole("heading", { name: /you're in/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /add to calendar/i }),
    ).toBeVisible();
    await expect(page.getByText(/1 day and 30 minutes/i)).toBeVisible();

    // Change the answer via the same link + same phone number.
    await page.goto(`/i/${slug}`);
    await page.getByRole("button", { name: /maybe/i }).click();
    await page.getByLabel(/your name/i).fill("Alex Taylor");
    await page.getByLabel(/mobile number/i).fill(guest);
    await page.getByRole("button", { name: /send my reply/i }).click();
    await expect(
      page.getByRole("heading", { name: /marked as maybe/i }),
    ).toBeVisible();
  });

  test("a full event disables 'I'm in' but still allows Maybe", async ({
    page,
  }) => {
    await loginAsHost(page, "Cap Host");
    const { slug } = await createEvent(page, {
      title: `Capped ${Date.now()}`,
      guestCap: 1,
    });

    // First guest fills the single spot.
    await page.goto(`/i/${slug}`);
    await page.getByRole("button", { name: /i'm in/i }).click();
    await page.getByLabel(/your name/i).fill("First Guest");
    await page.getByLabel(/mobile number/i).fill(ukPhone());
    await page.getByRole("button", { name: /send my reply/i }).click();
    await expect(
      page.getByRole("heading", { name: /you're in/i }),
    ).toBeVisible();

    // A new visitor now sees the event as full.
    await page.goto(`/i/${slug}`);
    await expect(page.getByText(/event is full/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /i'm in/i })).toBeDisabled();
    await expect(page.getByRole("button", { name: /maybe/i })).toBeEnabled();
  });

  test("a closed event hides the RSVP buttons", async ({ page }) => {
    await loginAsHost(page, "Closer Host");
    const { slug, eventId } = await createEvent(page, {
      title: `Closing ${Date.now()}`,
    });

    // Close RSVPs from the dashboard and wait for it to take effect.
    await page.goto(`/app/events/${eventId}`);
    await page.getByRole("button", { name: /close rsvps now/i }).click();
    await expect(
      page.getByText(/rsvps are closed for this event/i),
    ).toBeVisible();

    await page.goto(`/i/${slug}`);
    await expect(page.getByText(/rsvps are now closed/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /i'm in/i })).toHaveCount(0);
  });

  test("an invalid phone number is rejected with a helpful message", async ({
    page,
  }) => {
    await loginAsHost(page, "Phone Host");
    const { slug } = await createEvent(page, { title: `Phone ${Date.now()}` });

    await page.goto(`/i/${slug}`);
    await page.getByRole("button", { name: /i'm in/i }).click();
    await page.getByLabel(/your name/i).fill("Bad Number");
    await page.getByLabel(/mobile number/i).fill("12345");
    await page.getByRole("button", { name: /send my reply/i }).click();
    await expect(page.getByText(/valid uk mobile number/i)).toBeVisible();
  });
});
