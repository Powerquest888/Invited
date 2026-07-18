import { expect, test } from "@playwright/test";

// Unique valid UK mobile number per run so the rate limit never trips.
function ukPhone(): string {
  const suffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  return `+447400${suffix}`;
}

test.describe("host phone-verification auth", () => {
  test("unverified visitor is redirected away from /app", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("full login flow in mock mode, survives refresh, logout works", async ({
    page,
  }) => {
    const phone = ukPhone();

    await page.goto("/login");
    await page.getByLabel(/your name/i).fill("Sarah Ahmed");
    await page.getByLabel(/mobile number/i).fill(phone);
    await page.getByRole("button", { name: /send code/i }).click();

    const code = page.getByLabel(/verification code/i);
    await expect(code).toBeVisible();
    await code.fill("000000");
    await page.getByRole("button", { name: /verify & continue/i }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText(/signed in as sarah ahmed/i)).toBeVisible();

    // Session survives a refresh.
    await page.reload();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText(/signed in as sarah ahmed/i)).toBeVisible();

    // Logout returns to /login.
    await page.getByRole("button", { name: /log out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    // And /app is protected again afterwards.
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("an incorrect code is rejected", async ({ page }) => {
    const phone = ukPhone();

    await page.goto("/login");
    await page.getByLabel(/your name/i).fill("Wrong Coder");
    await page.getByLabel(/mobile number/i).fill(phone);
    await page.getByRole("button", { name: /send code/i }).click();

    const code = page.getByLabel(/verification code/i);
    await expect(code).toBeVisible();
    await code.fill("111111");
    await page.getByRole("button", { name: /verify & continue/i }).click();

    await expect(page.getByText(/incorrect/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("the public invitation route does not require a session", async ({
    page,
  }) => {
    // An unknown slug 404s, but the point is it is NOT auth-gated: no redirect
    // to /login for an unauthenticated visitor.
    await page.goto("/i/sample-slug");
    await expect(page).toHaveURL(/\/i\/sample-slug$/);
    await expect(page).not.toHaveURL(/\/login$/);
  });
});
