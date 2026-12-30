const finishRun=require('./run-result.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:18972/';
(async()=>{
 const browser=await chromium.launch();
 const p=await browser.newPage();
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 let accept=false;
 p.on('dialog',d=>accept?d.accept():d.dismiss());
 p.setDefaultTimeout(30000);
 for(const width of [1280,390,320]){
  await p.setViewportSize({width,height:850});
  await p.goto(base);
  const run=async()=>{
   await p.click('#run');
   await finishRun(p,accept);
   assert.equal(await p.locator('#status.error').count(),0,await p.innerText('#status'));
  };
  const rows=()=>p.locator('#queryResult tbody tr').count();
  for (const [i,n] of [20,17,20,5,5,30].entries()){
   await p.locator('#examples button').nth(i).click();
   await run();assert.equal(await rows(),n,'example '+i);
  }
  await p.locator('#examples button').nth(4).click();await run();
  await p.evaluate(()=>window.scrollTo(0,0));
  if(process.env.CAPTURE_DIR)await p.screenshot({path:process.env.CAPTURE_DIR+'/rdb-'+width+'.png'});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  await p.locator('#editExamples summary').click();
  const add=p.locator('#changes button').first();
  await add.click();await run();assert.match(await p.innerText('#status'),/取り消/);
  accept=true;await run();
  await p.locator('#entities button').first().click();await run();assert.equal(await rows(),21);
  await p.evaluate(()=>editor.setValue('DELETE FROM orders;'));
  await run();assert.match(await p.innerText('#entities'),/注文（0行）/);
  await p.evaluate(()=>editor.setValue('SELECT * FROM orders;'));
  await run();assert.equal(await rows(),0);
  await p.locator('#undoChange').press('Enter');
  assert.match(await p.innerText('#entities'),/社員（21行）/);
  assert.equal(await p.isVisible('#saveResult'),false);
  await run();assert.equal(await rows(),30);
  await p.evaluate(()=>editor.setValue("SELECT NULL, '', 'NULL', 0;"));
  await run();assert.deepEqual(await p.locator('#queryResult td').allTextContents(),['NULL','空文字','NULL','0']);
  await p.locator('#entities button').first().click();
  await p.click('#reset');await run();assert.equal(await rows(),20);accept=false;
  await p.evaluate(()=>editor.setValue("SELECT '東京 to and, 3' AS place FROM users LIMIT 1;"));
  await p.click('#format');await run();assert.equal(await p.textContent('#queryResult tbody td'),'東京 to and, 3');
  await p.evaluate(()=>editor.setValue("SELECT missing FROM users;"));
  await p.click('#run');await p.waitForSelector('#status.error');assert.equal(await rows(),0);
  await p.goto(base+'tutorial.html#join');
  assert.ok(await p.isVisible('#join'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  const sqls=await p.locator('a[href^="index.html?sql="]').evaluateAll(a=>a.map(el=>el.href));
  assert.ok(sqls.length>9);
  if(width===1280){
   for(const url of sqls){await p.goto(url);await run()}
   console.log('tutorial examples',sqls.length);
  }
  console.log(width,'OK')
 }
 assert.deepEqual(errors,[]);await browser.close();
})().catch(e=>{console.error(e);process.exit(1)})
