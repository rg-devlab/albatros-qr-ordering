import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export interface Api { base: string }

export async function demoInfo(base: string) {
  const r = await fetch(`${base}/api/demo/info`);
  if (!r.ok) throw new Error('demo info failed');
  return (await r.json()) as { restaurant: string; beach: string };
}

/** Fresh, independent browser session (own cookies + localStorage), like a different phone. */
export async function newSession(browser: Browser, viewport?: { width: number; height: number }): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext(viewport ? { viewport } : {});
  const page = await ctx.newPage();
  return { ctx, page };
}

export async function staffLogin(page: Page, base: string, roleLabel: 'Ospătar' | 'Bar' | 'Bucătărie' | 'Livrator' | 'Manager') {
  await page.goto(`${base}/staff`);
  await page.getByRole('button', { name: roleLabel, exact: true }).click();
  await expect(page.getByTitle('Conectat în timp real')).toBeVisible();
}

export async function addProduct(page: Page, name: string, option?: string) {
  await page.getByRole('button', { name: new RegExp(`^${escapeRe(name)}`) }).first().click();
  if (option) await page.getByRole('button', { name: new RegExp(`^${escapeRe(option)}`) }).click();
  await page.getByRole('button', { name: /^Adaugă\s/ }).click();
  await expect(page.getByText(`${name} adăugat în coș`)).toBeVisible();
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
