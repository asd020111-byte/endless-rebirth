const {test,expect}=require('@playwright/test');
test('game boots without uncaught errors',async({page})=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await expect(page.locator('canvas').first()).toBeVisible();await page.waitForTimeout(1500);expect(errors).toEqual([]);});
