import test from 'node:test';
import assert from 'node:assert/strict';
import {assessBudget,percentile} from '../../scripts/media_budget.mjs';

test('Budget requires actual finite measurements; zero is measurable, absence is not pass',()=>{
 assert.equal(assessBudget({longTaskTotalMs:0},{limits:{longTaskTotalMs:10}}).status,'PASS');
 for(const value of [null,undefined,NaN,Infinity])assert.equal(assessBudget({seekPresentedP95Ms:value},{limits:{seekPresentedP95Ms:250}}).status,'INCONCLUSIVE');
 assert.deepEqual(assessBudget({mediaBytes:101},{limits:{mediaBytes:100}}).failures,[{metric:'mediaBytes',actual:101,limit:100}]);
});
test('Invalid or empty budget cannot certify a laboratory run',()=>{
 for(const limits of [{},{x:-1},{x:NaN},{x:Infinity}])assert.throws(()=>assessBudget({x:0},{limits}));
});
test('Nearest-rank percentile retains outliers and does not mutate chronological observations',()=>{
 const values=[1000,...Array(19).fill(20)];assert.equal(percentile(values,.95),20);assert.equal(percentile(values,1),1000);assert.equal(values[0],1000);assert.equal(percentile([],.95),null);
});
