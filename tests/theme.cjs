const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.TEST_URL||'http://127.0.0.1:18972/';
const toggle='[data-dit-theme-toggle]';

async function theme(page,mode){
 await page.waitForSelector('html[data-theme='+mode+']');
 assert.equal(await page.locator(toggle).getAttribute('aria-pressed'),String(mode==='dark'));
 return page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
}

async function checkHeader(page,width){
 const logo=page.locator('header [data-dit-logo]');
 assert.equal(await logo.getAttribute('href'),'https://dit-lab.jp/');
 assert.ok(await logo.locator('img[alt="Dit-Lab."]').evaluate(img=>img.naturalWidth>0));
 assert.equal(await page.locator('[data-dit-credit]').count(),2);
 for(const tag of ['header','footer']){
  const link=page.locator(tag+' [data-dit-credit='+tag+']');
  assert.equal(await link.innerText(),'Created by Dit-Lab,(Daiki ITO)');
  assert.equal(await link.getAttribute('href'),'https://dit-lab.jp/profile/');
  assert.ok(await link.isVisible());
 }
 assert.equal(await page.locator(toggle).getAttribute('aria-label'),'ダークモード');
 const head=await page.locator('header').boundingBox();
 const icon=await logo.boundingBox(),button=await page.locator(toggle).boundingBox();
 assert.equal(icon.x,head.x);
 assert.equal(button.x+button.width,head.x+head.width);
 assert.equal(button.y,icon.y);
 assert.deepEqual([button.width,button.height],[44,44]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
}

for(const engine of [chromium,webkit]){
 if(process.env.ENGINE&&engine.name()!==process.env.ENGINE)continue;
 test(engine.name()+' 実習と解説の共通表示・キーボード切替・保存とOS追従',async t=>{
  const browser=await engine.launch(),errors=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[])});
  const p=await browser.newPage({colorScheme:'light'});
  p.on('pageerror',e=>errors.push(e.message));
  for(const width of [1280,390,320]){
   await p.setViewportSize({width,height:844});
   for(const path of ['','tutorial.html']){
    await p.goto(base+path);
    await checkHeader(p,width);
    const light=await theme(p,'light');
    await p.locator(toggle).press('Space');
    const dark=await theme(p,'dark');
    assert.notEqual(light,dark);
    assert.equal(await p.evaluate(()=>localStorage.getItem('dit-lab-theme')),'dark');
    if(process.env.CAPTURE_DIR)await p.screenshot({path:process.env.CAPTURE_DIR+'/'+engine.name()+'-'+(path?'help':'entry')+'-'+width+'-dark.png'});
    await p.reload();
    assert.equal(await theme(p,'dark'),dark);
    await checkHeader(p,width);
    await p.locator(toggle).click();
    assert.equal(await theme(p,'light'),light);
    if(process.env.CAPTURE_DIR)await p.screenshot({path:process.env.CAPTURE_DIR+'/'+engine.name()+'-'+(path?'help':'entry')+'-'+width+'-light.png'});
   }
  }
  await p.emulateMedia({media:'print'});
  assert.equal(await p.locator('[data-dit-logo]:visible,[data-dit-credit]:visible,'+toggle+':visible').count(),0);
  await p.emulateMedia({media:'screen',colorScheme:'dark'});
  await p.goto(base);
  await theme(p,'light'); // Explicit choice wins over the OS.
  await p.click('#switchTables');
  await p.click('#run');
  await p.waitForSelector('#queryResult tbody button');
  const [help]=await Promise.all([p.waitForEvent('popup'),p.click('.manual')]);
  await help.waitForLoadState();
  await help.locator(toggle).press('Enter');
  await theme(p,'dark');
  await Promise.all([help.waitForEvent('close'),help.locator('.tutorial-footer button').click()]);
  assert.equal(await p.locator('#queryResult tbody tr').count(),1);
  assert.match(await p.innerText('#queryResult'),/緑川/);
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('storage disabled')}}));
  await p.reload();
  await theme(p,'dark');
  await p.emulateMedia({colorScheme:'light'});
  await theme(p,'light');
  await p.click(toggle);
  await theme(p,'dark');
  await p.click('#run');
  await p.waitForSelector('#queryResult tbody tr');
  assert.equal(await p.locator('#queryResult tbody tr').count(),17);
 });
}
