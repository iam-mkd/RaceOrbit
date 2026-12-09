import assert from 'node:assert/strict';
import {launch,openCapture} from '../scripts/browser.mjs';
import {over,diff} from './pixels.mjs';

const browser=await launch();
try{
 const p=await openCapture(browser,1920,1080);
 await p.evaluate(()=>visualKit.setScene('replay'));
 const plain=await p.screenshot();
 assert.deepEqual(await p.evaluate(()=>visualKit.exclude(['circuit-map','running-order'])),[]);
 const rest=await p.screenshot();
 assert.equal(await p.locator('[data-target="circuit-map"]').evaluate(e=>getComputedStyle(e).visibility),'hidden');
 await p.evaluate(()=>visualKit.isolate(['circuit-map','running-order']));
 assert.equal(await p.evaluate(()=>document.body.dataset.exclude),'false');
 const front=await p.screenshot({omitBackground:true});
 const d=await diff(p,plain,await over(p,rest,front));
 assert.ok(d.p999<=3&&d.mean<0.5,JSON.stringify(d));
 assert.deepEqual(await p.evaluate(()=>visualKit.isolate(['no-such-target'])),['no-such-target']);
 await p.evaluate(()=>visualKit.isolate(null));
 assert.equal(await p.evaluate(()=>document.body.dataset.isolate),'false');
 console.log('hero ok',JSON.stringify(d));
}finally{await browser.close();}
