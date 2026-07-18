import { expect, test } from "@playwright/test";

test("trivial scaffolding assertion", async () => {
  expect(2 + 2).toBe(4);
});
