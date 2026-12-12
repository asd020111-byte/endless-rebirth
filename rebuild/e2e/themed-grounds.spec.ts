import {test, expect} from '@playwright/test';
test('themed grounds: mist/ruins/ember assets load', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4173');
  const results = await page.evaluate(async () => {
    const out: Record<string, number> = {};
    for (const id of ['mist','ruins','ember']) {
      const r = await fetch(`/assets/dungeons/${id}.jpg`);
      out[id] = r.status;
    }
    return out;
  });
  for (const v of Object.values(results)) expect(v).toBe(200);
  expect(errors).toEqual([]);
});
