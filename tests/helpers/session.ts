import { createServerClient } from "@supabase/ssr";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { newUser, stack, type TestUser } from "./supabase";

export async function loginAs(context: BrowserContext, user: TestUser, baseURL: string) {
  const jar = new Map<string, string>();
  const { url, publishable } = stack();
  const client = createServerClient(url, publishable, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (items) => items.forEach((item) => jar.set(item.name, item.value)),
    },
  });
  const { error } = await client.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw error;
  await context.addCookies(
    [...jar].map(([name, value]) => ({ name, value, url: baseURL, httpOnly: true, sameSite: "Lax" as const })),
  );
}

export async function freshUser(context: BrowserContext, name: string, baseURL: string) {
  const user = await newUser(name);
  await loginAs(context, user, baseURL);
  return user;
}

export async function settled(page: Page) {
  await expect(page.locator("html:not([data-saving])")).toBeAttached();
}
