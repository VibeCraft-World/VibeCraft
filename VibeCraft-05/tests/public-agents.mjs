import { chromium } from '../../VibeCraft-02/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../../public-site/',import.meta.url)).replace(/\/$/,'');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!path.startsWith(root+sep))throw Error('bad path');res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path))}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const url='http://127.0.0.1:'+server.address().port;
 for(const route of ['/','/v05/','/v05/#demo']){
   const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
   await page.goto(url+route);await page.locator('#canvas-wrap canvas').waitFor({state:'visible'});
   const agents=page.locator('.agent-bubble[data-session]');await page.waitForFunction(()=>document.querySelectorAll('.agent-bubble[data-session]').length===5);
   assert.equal(await agents.count(),5);
   const a=page.locator('.agent-bubble[data-session="s1"]');await a.waitFor({state:'visible'});assert(await a.locator('span').isVisible());
   await a.evaluate(e=>e.click());assert(await page.locator('#chat input').isVisible());
   await page.locator('#chat input').fill('Test agent chat');await page.locator('#chat button[type=submit]').click();assert.match(await page.locator('#chat .messages').innerText(),/Test agent chat[\s\S]*No real command was executed/);
   const target=route.endsWith('#demo')?'store':'mu';
   const before=await a.evaluate(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top)}));
   await page.locator('[data-node="'+target+'"]').evaluate(e=>e.click());
   await page.waitForFunction(({target})=>document.querySelector('.agent-bubble[data-session="s1"]').dataset.target===target,{target});
   await page.waitForFunction(({x,y})=>{const e=document.querySelector('.agent-bubble[data-session="s1"]');return Math.hypot(parseFloat(e.style.left)-x,parseFloat(e.style.top)-y)>5},before);
   await a.evaluate(e=>e.click());assert.match(await page.locator('#chat').innerText(),/Target: (Storage|Data sources)/);
   await page.locator('#chat').getByText('Complete & archive').click();assert.equal(await agents.count(),4);
   await page.locator('#chat .close').click();
   await page.locator('#command-input').fill('New simulated task');await page.locator('#command button').click();assert.equal(await agents.count(),5);
   assert.deepEqual(errors,[]);console.log('PASS:',route,'5 named avatars, chat, click-to-move with animation, archive and new session.');await page.close();
 }
}finally{await browser.close();server.close()}
