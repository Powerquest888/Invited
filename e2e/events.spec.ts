import { expect, type Page, test } from "@playwright/test";

// Unique valid UK mobile number per run so the login rate limit never trips.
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

// A datetime-local string ("YYYY-MM-DDTHH:mm") offset by `days` from now.
function localDateTime(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

test.describe("event creation and dashboard", () => {
  test("create an event, land on its dashboard, see the shareable link", async ({
    page,
  }) => {
    await login(page, "Sarah Ahmed");

    await page.getByRole("link", { name: /new event/i }).click();
    await expect(page).toHaveURL(/\/app\/new$/);

    const title = `Team dinner ${Date.now()}`;
    await page.getByLabel(/title/i).fill(title);
    await page.getByLabel(/location/i).fill("Dishoom, Shoreditch");
    await page.getByLabel(/^starts at$/i).fill(localDateTime(14));
    await page.getByLabel(/rsvp deadline/i).fill(localDateTime(10));
    await page
      .getByLabel(/why this deadline matters/i)
      .fill("I need final numbers to confirm the booking.");
    await page.getByLabel(/guest cap/i).fill("12");

    await page.getByRole("button", { name: /create event/i }).click();

    // Redirected to the event dashboard.
    await expect(page).toHaveURL(/\/app\/events\/[^/]+$/);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    // Shareable link + copy button present.
    await expect(
      page.getByRole("button", { name: /copy link/i }),
    ).toBeVisible();
    await expect(page.getByText(/\/i\//)).toBeVisible();

    // Appears back on the dashboard list.
    await page.getByRole("link", { name: /back to events/i }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(
      page.getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible();
  });

  test("a deadline after the start is rejected on the client", async ({
    page,
  }) => {
    await login(page, "Client Guard");
    await page.goto("/app/new");

    await page.getByLabel(/title/i).fill("Bad timing");
    await page
      .getByLabel(/why this deadline matters/i)
      .fill("Booking needs numbers.");
    await page.getByLabel(/^starts at$/i).fill(localDateTime(5));
    // Deadline AFTER the start.
    await page.getByLabel(/rsvp deadline/i).fill(localDateTime(9));

    await expect(page.getByText(/before the event start/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /create event/i }),
    ).toBeDisabled();
  });

  test("a deadline after the start is rejected on the server", async ({
    page,
  }) => {
    await login(page, "Server Guard");
    await page.goto("/app/new");

    await page.getByLabel(/title/i).fill("Bad timing server");
    await page
      .getByLabel(/why this deadline matters/i)
      .fill("Booking needs numbers.");
    await page.getByLabel(/^starts at$/i).fill(localDateTime(5));
    await page.getByLabel(/rsvp deadline/i).fill(localDateTime(9));

    // Bypass the client guard (force-enable + submit) to prove the server
    // also rejects the invalid timing.
    const submit = page.getByRole("button", { name: /create event/i });
    await submit.evaluate((el: HTMLButtonElement) => {
      el.disabled = false;
      el.click();
    });

    await expect(page.getByText(/before the event start/i)).toBeVisible();
    // Still on the create page — nothing was created.
    await expect(page).toHaveURL(/\/app\/new$/);
  });
});
