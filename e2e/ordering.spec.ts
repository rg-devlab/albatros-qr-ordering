import { test, expect } from '@playwright/test';
import { addProduct, demoInfo, newSession, staffLogin } from './helpers';

test.describe('Customer orders from a QR code, staff fulfils it in real time', () => {
  test('restaurant table: online payment → bar + kitchen → delivered, each on an independent device', async ({ browser, baseURL }) => {
    const base = baseURL!;
    const info = await demoInfo(base);
    const customer = await newSession(browser);
    const bar = await newSession(browser, { width: 820, height: 1180 });
    const kitchen = await newSession(browser, { width: 820, height: 1180 });
    const waiter = await newSession(browser);

    // --- customer scans the QR of Masa 12
    await customer.page.goto(info.restaurant);
    await expect(customer.page.getByText('Restaurant – Masa 12', { exact: true })).toBeVisible();
    await addProduct(customer.page, 'Bere la draft', '0,5 l');
    await addProduct(customer.page, 'Pizza Margherita');
    await customer.page.getByRole('button', { name: /Vezi coșul/ }).click();
    await expect(customer.page.getByText('Coșul tău')).toBeVisible();
    await customer.page.getByRole('button', { name: /Continuă spre plată/ }).click();
    await customer.page.getByText('Apple Pay', { exact: true }).click();
    await customer.page.getByRole('button', { name: /Plătește și comandă/ }).click();
    await customer.page.getByRole('button', { name: /Confirmă plata de/ }).click();
    await expect(customer.page.getByRole('heading', { name: /Comanda #\d+/ })).toBeVisible();
    await expect(customer.page.getByRole('heading', { name: 'Comandă confirmată' })).toBeVisible();
    const number = (await customer.page.getByRole('heading', { name: /Comanda #\d+/ }).textContent())!.match(/#(\d+)/)![1];

    // --- bar and kitchen each see only their own task for the same order
    await staffLogin(bar.page, base, 'Bar');
    const barCard = bar.page.locator('div', { has: bar.page.getByText(`#${number}`) }).filter({ has: bar.page.getByText('Bere la draft') }).last();
    await expect(barCard).toBeVisible();
    await expect(barCard.getByText('Pizza Margherita')).toHaveCount(0);
    await barCard.getByRole('button', { name: 'Începe prepararea' }).click();
    await expect(customer.page.getByRole('heading', { name: 'În preparare' })).toBeVisible();
    await barCard.getByRole('button', { name: 'Totul gata' }).click();

    await staffLogin(kitchen.page, base, 'Bucătărie');
    const kCard = kitchen.page.locator('div', { has: kitchen.page.getByText(`#${number}`) }).filter({ has: kitchen.page.getByText('Pizza Margherita') }).last();
    await expect(kCard).toBeVisible();
    await expect(kCard.getByText('Bere la draft')).toHaveCount(0);
    await kCard.getByRole('button', { name: 'Începe prepararea' }).click();
    await kCard.getByRole('button', { name: 'Gata' }).first().click(); // item-level ready → task ready → order READY
    await expect(customer.page.getByRole('heading', { name: 'Gata de livrare' })).toBeVisible();

    // --- waiter delivers from the phone
    await staffLogin(waiter.page, base, 'Ospătar');
    await waiter.page.getByRole('button', { name: 'Livrări' }).click();
    const wCard = waiter.page.locator('div.rounded-2xl', { has: waiter.page.getByText(`#${number}`) }).last();
    await wCard.getByRole('button', { name: 'Preia' }).click();
    await expect(customer.page.getByRole('heading', { name: 'În curs de livrare' })).toBeVisible();
    await wCard.getByRole('button', { name: 'Livrată' }).click();
    await expect(customer.page.getByRole('heading', { name: 'Livrată' })).toBeVisible();

    // --- the order was persisted: a reload of the customer phone still shows it
    await customer.page.reload();
    await expect(customer.page.getByRole('heading', { name: 'Livrată' })).toBeVisible();
    await Promise.all([customer.ctx.close(), bar.ctx.close(), kitchen.ctx.close(), waiter.ctx.close()]);
  });

  test('beach sunbed: cash order waits for staff confirmation; failed online payment can be retried', async ({ browser, baseURL }) => {
    const base = baseURL!;
    const info = await demoInfo(base);
    const customer = await newSession(browser);
    const waiter = await newSession(browser);

    await customer.page.goto(info.beach);
    await expect(customer.page.getByText('Plajă – Șezlong 24', { exact: true })).toBeVisible();
    // beach menu hides pay-later and products not available on the beach
    await expect(customer.page.getByText('Saramură de pește')).toHaveCount(0);
    await addProduct(customer.page, 'Limonadă cu mentă');
    await customer.page.getByRole('button', { name: /Vezi coșul/ }).click();
    await customer.page.getByRole('button', { name: /Continuă spre plată/ }).click();
    await expect(customer.page.getByText('Plătesc la final')).toHaveCount(0);
    await customer.page.getByText('Numerar la livrare', { exact: true }).click();
    await customer.page.getByRole('button', { name: /Trimite comanda/ }).click();
    await expect(customer.page.getByRole('heading', { name: 'Așteaptă confirmarea' })).toBeVisible();
    const number = (await customer.page.getByRole('heading', { name: /Comanda #\d+/ }).textContent())!.match(/#(\d+)/)![1];

    await staffLogin(waiter.page, base, 'Ospătar');
    await waiter.page.getByText(`#${number}`).first().click();
    await waiter.page.getByRole('button', { name: 'Acceptă' }).click();
    await expect(customer.page.getByRole('heading', { name: 'Comandă confirmată' })).toBeVisible();

    // second order from the same phone with a failed card payment, then retry
    await customer.page.getByRole('button', { name: 'Meniu', exact: true }).click();
    await expect(customer.page.getByText('Plajă – Șezlong 24', { exact: true })).toBeVisible();
    await addProduct(customer.page, 'Espresso');
    await customer.page.getByRole('button', { name: /Vezi coșul/ }).click();
    await customer.page.getByRole('button', { name: /Continuă spre plată/ }).click();
    await customer.page.getByText('Card online', { exact: true }).click();
    await customer.page.getByRole('button', { name: /Plătește și comandă/ }).click();
    await customer.page.getByRole('button', { name: 'Simulează o plată eșuată' }).click();
    await expect(customer.page.getByRole('heading', { name: 'Plata a eșuat' })).toBeVisible();
    await customer.page.getByRole('button', { name: 'Încearcă din nou' }).click();
    await customer.page.getByRole('button', { name: /Google Pay/ }).click();
    await customer.page.getByRole('button', { name: /Confirmă plata de/ }).click();
    await expect(customer.page.getByRole('heading', { name: 'Comandă confirmată' })).toBeVisible();

    await Promise.all([customer.ctx.close(), waiter.ctx.close()]);
  });

  test('menu search and service request reach the waiter', async ({ browser, baseURL }) => {
    const base = baseURL!;
    const info = await demoInfo(base);
    const customer = await newSession(browser);
    const waiter = await newSession(browser);
    await staffLogin(waiter.page, base, 'Ospătar');

    await customer.page.goto(info.restaurant);
    await customer.page.getByPlaceholder(/Caută/).fill('papan');
    await expect(customer.page.getByRole('heading', { name: 'Papanași', exact: true })).toBeVisible();
    await expect(customer.page.getByText('Pizza Margherita')).toHaveCount(0);
    await customer.page.getByRole('button', { name: 'Personal', exact: true }).click();
    await customer.page.getByRole('button', { name: /Cheamă ospătarul/ }).click();
    await expect(customer.page.getByText('Solicitare trimisă')).toBeVisible();

    await waiter.page.getByRole('button', { name: /Solicitări/ }).click();
    await expect(waiter.page.getByText('Restaurant – Masa 12').first()).toBeVisible();
    await expect(waiter.page.getByText('Cheamă ospătarul').first()).toBeVisible();
    await Promise.all([customer.ctx.close(), waiter.ctx.close()]);
  });
});
