const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readFile } = require('node:fs/promises');

test('手書きのSQLを復元し、実行文と結果を保存', async t => {
    const base = process.env.LESSON_URL || 'http://127.0.0.1:18972/';
    const browser = await chromium.launch();
    const p = await browser.newPage({viewport:{width:390,height:844}});
    const errors = [];
    p.on('pageerror',error=>errors.push(error.message));
    t.after(async()=>{ await browser.close(); assert.deepEqual(errors,[]); });
    p.setDefaultTimeout(12000);
    await p.goto(base);
    async function download(selector) {
        const [file] = await Promise.all([p.waitForEvent('download'),p.click(selector)]);
        return readFile(await file.path(),'utf8');
    }
    const sql='SELECT 6 * 7 AS 計算;';
    const cm=p.locator('.CodeMirror');
    await cm.evaluate((el,q)=>el.CodeMirror.setValue(q),sql);
    await p.locator('#examples button').nth(1).click();
    await p.click('#recover');
    assert.equal(await cm.evaluate(el=>el.CodeMirror.getValue()),sql);
    await p.click('#run');
    const out=await download('#saveResult');
    assert.ok(out.includes(sql) && out.includes('[42]'));
    await p.click('#clear');
    assert.ok(!await p.isVisible('#saveResult'));
    await p.click('#recover');
    assert.equal(await cm.evaluate(el=>el.CodeMirror.getValue()),sql);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
});
