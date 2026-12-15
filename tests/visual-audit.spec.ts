import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {expect,test} from '@playwright/test';
import {nearestWalkable,portals,zoneIds} from '../packages/world-system/src/index';
import {place} from './support';

// §50: an audit of every neighbourhood and every room: each one loads without errors, draws something and keeps a usable
// frame rate. Screenshots go to .local/visual-audit (not committed) so a person can look at them. Run it on purpose:
// LIFE_VISUAL_AUDIT=1.
test.skip(!process.env.LIFE_TEST_DATABASE_URL||!process.env.LIFE_VISUAL_AUDIT,'run on purpose with LIFE_VISUAL_AUDIT=1');
test.skip(({isMobile})=>isMobile,'one size is enough for the audit');

test('every neighbourhood and every room loads, draws and keeps its frame rate',async({page})=>{
  test.setTimeout(1_800_000);
  mkdirSync('.local/visual-audit',{recursive:true});
  const write={'x-life-request':'1'};
  // A fresh character for every place: a connected one would write its old position back over the placement.
  const fresh=async()=>{
    await page.goto('about:blank');
    await page.context().clearCookies();
    // The server limits requests per minute; wait it out instead of failing.
    for(let tries=0;tries<20;tries++) {
      const answer=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Audit-browser-test-8'}});
      if(answer.status()!==429) {expect(answer.status()).toBe(201);break;}
      await page.waitForTimeout(6000);
    }
    expect((await page.request.post('/api/character',{headers:write,data:{name:`Denetçi ${randomUUID().replace(/[^a-z]/g,'').slice(0,6)}`,outfit:'sage'}})).status()).toBe(201);
    const cookie=(await page.context().cookies()).find(item=>item.value.length>20)!;
    return {cookie:`${cookie.name}=${cookie.value}`};
  };
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push('page: '+error.message));
  page.on('console',message=>{if(message.type()==='error'&&!/favicon|Failed to load resource/.test(message.text())) errors.push('console: '+message.text());});
  const report:string[]=[];
  const targets=[
    ...zoneIds.map(zone=>({zone:zone as string,...nearestWalkable(zone,{x:0,z:0}),name:zone as string})),
    ...Object.entries(portals).map(([room,p])=>({zone:room,x:p.spawn.x,z:p.spawn.z,name:`room-${room}`})),
  ];
  const only=process.env.LIFE_VISUAL_AUDIT_ONLY?.split(',');
  for(const target of targets) {
    if(only&&!only.includes(target.name)) continue;
    errors.length=0;
    const headers=await fresh();
    await place(headers,{zone:target.zone as never,x:target.x,z:target.z});
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-zone',target.zone,{timeout:40_000});
    await page.waitForTimeout(2500);
    // The WebGL canvas cannot be read back, so the colours are counted on the screenshot itself.
    const shot=await page.screenshot({path:`.local/visual-audit/${target.name}.png`});
    const colours=await page.evaluate(async(base64:string)=>{
      const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
      const probe=document.createElement('canvas');probe.width=96;probe.height=64;
      const context=probe.getContext('2d')!;context.drawImage(image,0,0,96,64);
      const data=context.getImageData(0,0,96,64).data, seen=new Set<number>();
      for(let i=0;i<data.length;i+=4) seen.add((data[i]>>4)<<8|(data[i+1]>>4)<<4|data[i+2]>>4);
      return seen.size;
    },shot.toString('base64'));
    const pixels={colours,fps:Number(await page.locator('main').getAttribute('data-fps')??0)};
    const bad=[...(pixels.colours<12?['almost one colour']:[]),...(pixels.fps&&pixels.fps<10?[`fps ${pixels.fps}`]:[]),...errors.slice(0,2)];
    report.push(`${bad.length?'✘':'✓'} ${target.name}: ${pixels.colours} colours, ${pixels.fps} fps${bad.length?' — '+bad.join('; '):''}`);
  }
  console.log('\n'+report.join('\n'));
  expect(report.filter(line=>line.startsWith('✘'))).toEqual([]);
});
