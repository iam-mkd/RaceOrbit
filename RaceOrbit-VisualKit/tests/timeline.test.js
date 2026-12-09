import assert from 'node:assert/strict';
import test from 'node:test';
import {easing,evaluate,sample} from '../engine/timeline.js';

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
