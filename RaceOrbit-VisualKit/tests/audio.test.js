import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCues,mix,encodeWav,renderCue,TYPES} from '../scripts/audio-synth.mjs';
const RATE=48000;
test('validateCues names cue index and offending type',()=>{
 const errors=validateCues([{type:'boom',at:1}],25);
 assert.ok(errors.some(e=>e.includes('cue 0')&&e.includes('boom')));
 assert.deepEqual(validateCues([{type:'blip',at:1}],25),[]);
});
test('validateCues rejects cues past the end and clips without src',()=>{
 assert.ok(validateCues([{type:'blip',at:26}],25).some(e=>e.includes('cue 0')&&e.includes('26')));
 assert.ok(validateCues([{type:'blip',at:1},{type:'clip',at:2}],25).some(e=>e.includes('cue 1')&&e.includes('src')));
});
test('mix places a blip at its time',()=>{
 const {left,right}=mix([{type:'blip',at:.5}],2,RATE,{});
 assert.equal(left.length,96000);
 assert.equal(right.length,96000);
 const energy=(a,from,to)=>a.slice(from,to).reduce((s,v)=>s+v*v,0);
 assert.equal(energy(left,0,24000),0);
 assert.ok(energy(left,24000,28000)>0);
});
test('every synthesised type renders audible stereo sound',()=>{
 for(const type of TYPES.filter(t=>t!=='clip')){
  const {left,right}=renderCue({type,at:0,length:.5},RATE);
  assert.equal(left.length,right.length);
  assert.ok(left.some(v=>v!==0),type);
 }
});
test('limiter keeps stacked hits under -1 dBFS',()=>{
 const cues=Array.from({length:40},(_,i)=>({type:'hit',at:i*.01,gain:4,seed:i+1}));
 const {left,right}=mix(cues,2,RATE,{});
 let peak=0;
 for(const a of [left,right])for(const v of a)peak=Math.max(peak,Math.abs(v));
 assert.ok(peak<=.891&&peak>.5,String(peak));
});
test('gain, fades and clips apply',()=>{
 const clip={left:new Float32Array(100).fill(.5),right:new Float32Array(100).fill(.5)};
 const {left}=mix([{type:'clip',src:'a',at:0,gain:.5,fadeIn:50/RATE}],.01,RATE,{a:clip});
 assert.equal(left[0],0);
 assert.ok(Math.abs(left[99]-.25)<.01);
 assert.ok(left[25]>.1&&left[25]<.15);
});
test('mix is deterministic and WAV length is exact',()=>{
 const cues=[{type:'bed',at:0,length:1},{type:'whoosh',at:.2},{type:'hit',at:.5,seed:3}];
 const a=encodeWav(mix(cues,1,RATE,{}),RATE),b=encodeWav(mix(cues,1,RATE,{}),RATE);
 assert.ok(a.equals(b));
 assert.equal(a.length,44+RATE*4);
 assert.equal(a.toString('latin1',0,4),'RIFF');
});
test('every type ends near silence',()=>{
 for(const type of TYPES.filter(t=>t!=='clip')){
  const {left,right}=renderCue({type,at:0,length:.5},RATE);
  let peak=0;
  for(const a of [left,right])for(let i=a.length-480;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]));
  assert.ok(peak<.001,`${type} ${peak}`);
 }
});
test('validateCues rejects bad gain and duration',()=>{
 for(const gain of [0,-1,NaN,Infinity])assert.ok(validateCues([{type:'blip',at:1,gain}],25).some(e=>e.includes('cue 0')&&e.includes('gain')),String(gain));
 assert.ok(validateCues([{type:'blip',at:1}],0).some(e=>e.includes('duration')));
 assert.ok(validateCues([],NaN).some(e=>e.includes('duration')));
});
test('fadeOut attenuates the tail',()=>{
 const clip={left:new Float32Array(100).fill(.5),right:new Float32Array(100).fill(.5)};
 const {left}=mix([{type:'clip',src:'a',at:0,fadeOut:50/RATE}],.01,RATE,{a:clip});
 assert.equal(left[10],.5);
 assert.ok(Math.abs(left[75]-.25)<.01);
 assert.ok(left[99]<.02);
});
