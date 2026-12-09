import assert from 'node:assert/strict';
import test from 'node:test';
import {easing,evaluate,evaluateStage,sample,validateStage} from '../engine/timeline.js';
import {readFileSync} from 'node:fs';

test('samples numeric interpolation, linear frames and discrete cuts',()=>{
 assert.equal(sample([[0,0],[2,30,'linear']],1),15);
 assert.equal(sample([[0,'a'],[1,'b']],.999),'a');
 assert.equal(sample([[0,'a'],[1,'b']],1),'b');
 assert.equal(sample([[0,2],[4,8,'hold']],3.99),2);
 assert.ok(Math.abs(easing(.5,[.42,0,.58,1])-.5)<1e-5);
});
test('clamps story time and returns the same clip state after backward seeking',()=>{
 const story={duration:10,clips:[
  {at:0,scene:'home',tracks:[{target:'state',property:'longitude',keys:[[0,0],[5,60,'linear']]}]},
  {at:5,scene:'overview',fade:.4,state:{round:22}}
 ]};
 const before=evaluate(story,2.5);
 assert.equal(before.state.longitude,30);
 assert.ok(evaluate(story,4.8).fade>.49);
 assert.equal(evaluate(story,5).scene,'overview');
 assert.equal(evaluate(story,5).fade,1);
 assert.equal(evaluate(story,999).time,10);
 assert.deepEqual(evaluate(story,2.5),before);
});
const stageStory={duration:10,clips:[
 {at:0,scene:'home',layers:[{name:'globe',targets:['globe'],z:.1},{name:'cards',targets:['countdown-value'],z:.3}]},
 {at:5,scene:'replay',layers:[{name:'map',targets:['circuit-map'],z:.4}]}],
 stage:{tracks:[{property:'camera.z',keys:[[0,0],[10,-1,'linear']]},
  {property:'focus',keys:[[0,'globe'],[4,'cards','linear'],[6,'map']]},
  {property:'layer.cards.opacity',keys:[[0,0],[2,1,'linear']]}]}};
test('evaluates stage camera, focus by layer name and layer tracks in global time',()=>{
 const a=evaluateStage(stageStory,1);
 assert.equal(a.clip,0);assert.equal(a.camera.z,-.1);assert.equal(a.camera.fov,30);
 assert.deepEqual(a.layers.map(l=>l.name),['rest','globe','cards']);
 assert.equal(a.layers[2].opacity,.5);
 assert.ok(Math.abs(evaluateStage(stageStory,2).focus-.2)<1e-9);
});
test('the cut frame uses the new clip layers',()=>{
 assert.deepEqual(evaluateStage(stageStory,5).layers.map(l=>l.name),['rest','map']);
 assert.deepEqual(evaluateStage(stageStory,4.999).layers.map(l=>l.name),['rest','globe','cards']);
});
test('rejects invalid stages',()=>{
 const bad=patch=>()=>validateStage({...stageStory,...patch});
 assert.throws(bad({stage:{tracks:[{property:'focus',keys:[[0,'nope']]}]}}),/nope/);
 assert.throws(bad({clips:[{at:0,scene:'home',layers:[{name:'a',targets:['x'],z:0},{name:'b',targets:['x'],z:1}]}]}),/x/);
 assert.throws(bad({clips:[{at:0,scene:'home',layers:[{name:'a',targets:['x'],z:0}]},{at:1,scene:'home',layers:[{name:'a',targets:['y'],z:0}]}]}),/a/);
 assert.throws(bad({clips:[{at:0,scene:'home',layers:'abcde'.split('').map(n=>({name:n,targets:[n],z:0}))}]}),/5/);
});
test('rejects layers declared front to back',()=>{
 const bad=layers=>()=>validateStage({duration:1,clips:[{at:0,scene:'home',layers}]});
 assert.throws(bad([{name:'near',targets:['x'],z:.4},{name:'far',targets:['y'],z:.1}]),/clip at 0.*"far".*"near"/);
 bad([{name:'far',targets:['x'],z:.1},{name:'near',targets:['y'],z:.4}])();
});
test('rejects a layer track with an unknown property',()=>{
 const track=property=>()=>validateStage({...stageStory,stage:{tracks:[{property,keys:[[0,0]]}]}});
 assert.throws(track('layer.cards.opactiy'),/opactiy/);
 assert.throws(track('layer.cards'),/layer\.<name>\.<prop>/);
 assert.throws(track('layer.cards.z.extra'),/layer\.<name>\.<prop>/);
 for(const p of ['z','x','y','opacity'])track(`layer.cards.${p}`)();
});
test('hero stage validates',()=>validateStage(JSON.parse(readFileSync(new URL('../stories/hero.json',import.meta.url),'utf8'))));
