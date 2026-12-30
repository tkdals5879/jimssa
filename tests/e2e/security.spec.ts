import { expect, test } from "@playwright/test";

test("보안 헤더가 붙고 콘솔 오류 없이 열린다", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto("/login");
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("'strict-dynamic'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  await expect(page.getByRole("heading", { name: /공항과 숙소만 정하면/ })).toBeVisible();
  expect(errors).toEqual([]);
});
