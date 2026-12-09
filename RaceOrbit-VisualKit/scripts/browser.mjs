import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');

export const base=process.env.VISUALKIT_URL??'http://127.0.0.1:3000/';
export function launch({gpu}={}){
 return chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:['--disable-lcd-text',...(gpu?['--ignore-gpu-blocklist','--use-angle=default']:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-precise-memory-info'])]
 });
}
export async function openCapture(browser,width,height,params={}){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 const url=new URL(base);
 url.search=new URLSearchParams({capture:'',width,height,...params});
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>Boolean(window.visualKit),{},{timeout:20000});
 await page.evaluate(async()=>{await document.fonts.ready;await visualKit.ready();});
 return page;
}
