const finishRun=require('./run-result.cjs');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {chromium,webkit}=require('playwright');
const base=process.env.TEST_URL||'http://127.0.0.1:18972/';

for(const browserType of [chromium,webkit]){
 if(process.env.ENGINE&&process.env.ENGINE!==browserType.name())continue;
 test(browserType.name()+' 別の小表で、行数と人数、NULLを見分ける',async t=>{
  const browser=await browserType.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  const capture=async name=>{
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
   if(process.env.CAPTURE_DIR)await page.screenshot({path:process.env.CAPTURE_DIR+'/'+browserType.name()+'-'+name+'.png'});
  };
  const run=async sql=>{
   if(sql)await page.locator('.CodeMirror').evaluate((el,q)=>el.CodeMirror.setValue(q),sql);
   await page.click('#run');
   await finishRun(page);
   assert.equal(await page.isVisible('#status.error'),false,await page.innerText('#status'));
  };
  const counts=async expected=>{
   assert.deepEqual(await page.locator('#countValues strong').allTextContents(),expected.map(String));
  };
  await page.goto(base);
  await page.click('#switchTables');
  await page.locator('#examples').getByText('注文と結合').click();
  await run();
  assert.match(await page.innerText('#reason'),/5行.*3人/);
  assert.ok(await page.isVisible('#resultCounts summary'));
  await page.click('#resultCounts summary');await counts([5,5,3]);
  assert.match(await page.innerText('#countValues'),/COUNT\(DISTINCT u.id\)/);
  await page.selectOption('#countColumn','2');await counts([5,5,5]);
  await run('DELETE FROM orders');
  assert.equal(await page.isVisible('#resultCounts'),false);
  await run('DELETE FROM users');
  await run("INSERT INTO users(id,name) VALUES(5,'山田'),(6,'林'),(7,'山田'),(8,'池田'),(9,'小野')");
  await run("INSERT INTO orders(id,user_id,product_name) VALUES(31,7,'紙'),(32,7,'紙'),(33,5,NULL),(34,6,'筆')");
  const join='SELECT o.id AS 注文, u.name AS 氏名, u.id AS 番号, o.product_name AS 品名 FROM users u INNER JOIN orders o ON u.id=o.user_id';
  await run(join+' ORDER BY o.id DESC');
  assert.match(await page.innerText('#reason'),/4行.*3人.*山田.*7.*2件/);
  assert.match(await page.innerText('#sourceRows'),/3・4/);
  await page.locator('#resultCounts summary').press('Enter');
  assert.equal(await page.inputValue('#countColumn'),'2');
  await counts([4,4,3]);await capture('same-name');
  await page.selectOption('#countColumn','1');await counts([4,4,2]);
  await page.selectOption('#countColumn','3');await counts([4,3,2]);
  assert.match(await page.innerText('#countValues'),/COUNT\(o.product_name\)/);
  await page.setViewportSize({width:320,height:844});
  await page.locator('#countColumn').scrollIntoViewIfNeeded();await capture('null');
  await run(join+' WHERE o.id>=33');
  assert.match(await page.innerText('#reason'),/2行.*2人/);
  assert.doesNotMatch(await page.innerText('#reason'),/2件/);
  await run(join.replace('INNER','LEFT'));
  assert.match(await page.innerText('#reason'),/6行.*5人.*NULL/);
  await page.click('#resultCounts summary');
  await page.selectOption('#countColumn','0');await counts([6,4,4]);
  await run("SELECT 8 AS 会員ID, '朝' AS 利用枠 UNION ALL SELECT 8, NULL UNION ALL SELECT 8, '昼' UNION ALL SELECT 4, '朝'");
  assert.equal(await page.isVisible('#reason'),false);
  await page.click('#resultCounts summary');await counts([4,4,2]);
  await page.selectOption('#countColumn','1');await counts([4,3,2]);
  await page.locator('#countColumn').scrollIntoViewIfNeeded();await capture('free');
  await run('SELECT COUNT(*) AS 行数, COUNT(DISTINCT u.id) AS 人数 FROM users u JOIN orders o ON u.id=o.user_id');
  assert.deepEqual(await page.locator('#queryResult td').allTextContents(),['4','3']);
  assert.equal(await page.isVisible('#resultCounts'),false,'集計済みの1行をさらに数えて混同しない');
  await page.click('#clear');
  assert.equal(await page.isVisible('#resultCounts'),false);
  assert.deepEqual(errors,[]);
 });
}
