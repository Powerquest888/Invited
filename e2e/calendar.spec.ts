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

async function createEvent(page: Page, title: string): Promise<string> {
  await page.goto("/app/new");
  await page.getByLabel(/title/i).fill(title);
  await page.getByLabel(/^starts at$/i).fill(localDateTime(14));
  await page.getByLabel(/rsvp deadline/i).fill(localDateTime(10));
  await page
    .getByLabel(/why this deadline matters/i)
    .fill("I need final numbers to confirm the booking.");
  await page.getByRole("button", { name: /create event/i }).click();
  await expect(page).toHaveURL(/\/app\/events\/[^/]+$/);
  const linkText = await page.getByText(/\/i\//).innerText();
  return linkText.split("/i/")[1].trim();
}

test.describe("calendar integration", () => {
  test("the .ics endpoint returns a valid VCALENDAR with both alarms", async ({
    page,
    request,
  }) => {
    await loginAsHost(page, "Sarah Ahmed");
    const slug = await createEvent(page, `Calendar ${Date.now()}`);

    const res = await request.get(`/i/${slug}/calendar.ics`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");

    const body = await res.text();
    expect(body).toContain("BEGIN:VCALENDAR");
    expect(body).toContain("BEGIN:VEVENT");
    expect(body).toContain("Invited by Sarah Ahmed");
    expect(body).toContain("TRIGGER:-P1D");
    expect(body).toContain("TRIGGER:-PT30M");
  });

  test("a guest who accepts sees Apple/Google/Outlook calendar links", async ({
    page,
  }) => {
    await loginAsHost(page, "Link Host");
    const slug = await createEvent(page, `Links ${Date.now()}`);

    await page.goto(`/i/${slug}`);
    await page.getByRole("button", { name: /i'm in/i }).click();
    await page.getByLabel(/your name/i).fill("Alex Taylor");
    await page.getByLabel(/mobile number/i).fill(ukPhone());
    await page.getByRole("button", { name: /send my reply/i }).click();

    await expect(
      page.getByRole("heading", { name: /you're in/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /apple \/ \.ics/i }),
    ).toHaveAttribute("href", `/i/${slug}/calendar.ics`);
    await expect(page.getByRole("link", { name: /google/i })).toHaveAttribute(
      "href",
      /calendar\.google\.com/,
    );
    await expect(page.getByRole("link", { name: /outlook/i })).toHaveAttribute(
      "href",
      /outlook\.live\.com/,
    );
  });
});
