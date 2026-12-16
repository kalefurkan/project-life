import {resolve} from 'node:path';
export async function setup(page){
 await page.route('**/*',route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>'});
    if(!/^\/(build|examples)\/[a-zA-Z0-9_./-]+\.js$/.test(pathname))return route.abort();
    return route.fulfill({path:resolve('apps/game-client/node_modules/three',pathname.slice(1)),contentType:'application/javascript'});
 });
 await page.goto('http://review.invalid/');
}
