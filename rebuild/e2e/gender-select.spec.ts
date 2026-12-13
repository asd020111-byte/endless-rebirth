import {test,expect} from '@playwright/test';
test.setTimeout(180000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/gender-select-2026-12-13/';
test('gender tap switches preview body immediately and buttons equal width',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('genderfix');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 const pv=page.locator('canvas[aria-label="創角外觀預覽"]');
 await expect(pv).toHaveAttribute('data-body','male');
 await expect(pv).toHaveAttribute('data-loading','false',{timeout:10000});
 const male=await page.getByRole('button',{name:'男性',exact:true}).boundingBox();
 const female=await page.getByRole('button',{name:'女性',exact:true}).boundingBox();
 expect(Math.abs(male!.width-female!.width)).toBeLessThanOrEqual(1);
 expect(male!.width).toBeGreaterThan(160);
 await page.screenshot({path:SHOTS+'qa-male.png'});
 for(const [label,body,summary] of [['女性','female','女性｜短髮／棕色'],['男性','male','男性｜蓬鬆短髮／棕色'],['女性','female','女性｜短髮／棕色']] as const){
  await page.getByRole('button',{name:label,exact:true}).tap();
  await expect(pv).toHaveAttribute('data-body',body);
  await expect(page.locator('.cf-summary')).toHaveText(summary);
  await expect(pv).toHaveAttribute('data-loading','false',{timeout:10000});
  await page.screenshot({path:SHOTS+'qa-'+body+'-'+label+'.png'});
 }
 const form=await page.locator('.creation-form').boundingBox();
 expect(form!.y).toBeGreaterThanOrEqual(0);expect(form!.y+form!.height).toBeLessThanOrEqual(844);
 await page.getByLabel('角色名字').fill('女角測試');
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('女角測試',{timeout:30000});
 const saved=await page.evaluate(()=>{const raw=Object.entries(localStorage).map(([k,v])=>[k,v] as const).find(([,v])=>v.includes('女角測試'));return raw?JSON.parse(raw[1]):null;});
 expect(JSON.stringify(saved)).toContain('"body":"female"');
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#town-status')).toContainText('女角測試',{timeout:30000});
 expect(errors).toEqual([]);
});
