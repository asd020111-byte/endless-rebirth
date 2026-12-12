import {test, expect} from '@playwright/test';
test('monster batch2: archer/charger/boss 8-dir assets load', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4173');
  const results = await page.evaluate(async () => {
    const out: Record<string, number> = {};
    for (const m of ['archer', 'charger', 'boss'])
      for (const d of ['s','se','e','ne','n','nw','w','sw']) {
        const r = await fetch(`/assets/monsters/${m}/${d}.png`);
        out[`${m}/${d}`] = r.status;
      }
    return out;
  });
  for (const v of Object.values(results)) expect(v).toBe(200);
  expect(errors).toEqual([]);
});
