import {chromium} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(pathToFileURL('docs/design/index.html').href);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>{i.loading='eager';return i.decode()})));
  const videos=page.locator('video');
  assert(await videos.count()>=6);
  for(const video of await videos.all()){
   await video.evaluate(async v=>{
    await v.play();
    await new Promise(resolve=>v.requestVideoFrameCallback(resolve));
    v.pause();
    if(v.videoWidth!==576 || v.duration<.5)throw Error(v.src);
   });
  }
  await page.locator('section button').first().click();
  assert(await page.getByRole('dialog').isVisible());
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('Çınar');
  assert.equal(await page.locator('main button:visible').count(),1);
  await page.locator('main button:visible').click();
  assert(await page.getByRole('dialog').isVisible());
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('');
  assert(await page.locator('main button:visible').count()>=59);
  await page.close();
 }
 console.log('Catalogue passed at 390 and 1366 px');
}finally{await browser.close()}
