// A write stays pending until the user reviews it. Read the visible preview
// and choose explicitly, just as the classroom flow does.
module.exports=async function finishRun(page,accept=true,dialogs=[]){
 await page.waitForSelector('#run:enabled, #review[open]');
 if(await page.isVisible('#review')){
  dialogs.push((await page.innerText('#reviewBody')).replace(/\s+/g,' '));
  await page.click(accept?'#applyEdit':'#review button[value=cancel]');
  await page.waitForSelector('#run:enabled');
 }
};
