import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeCTC, components } from '../src/utils/localModel.js';
test('CTC collapses repeat, retains repeated digits separated by blank',()=>{
 const data=Float32Array.from([0,1,0, 0,1,0, 1,0,0, 0,1,0, 0,0,1]);
 assert.equal(decodeCTC(data,[1,5,3],['1','3']).text,'113');
});
test('CTC verifies dictionary length',()=>assert.throws(()=>decodeCTC(new Float32Array(5),[1,1,5],['1'])));
test('CTC handles appended space',()=>assert.equal(decodeCTC(Float32Array.from([0,0,1]),[1,1,3],['1']).text,' '));
test('detector retains text component but discards isolated pixel',()=>{
 const map=new Float32Array(20*12);map[0]=1;
 for(let y=4;y<8;y++)for(let x=4;x<14;x++)map[y*20+x]=.9;
 const result=components(map,20,12);assert.equal(result.length,1);assert.ok(result[0].w>=10);
});
test('empty detector output',()=>assert.deepEqual(components(new Float32Array(32),8,4),[]));
