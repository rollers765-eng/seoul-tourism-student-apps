const test=require('node:test'), assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'), {join}=require('node:path');
const {topThree,permitted}=require('./popularity.js');
const source=readFileSync(join(__dirname,'popularity.js'),'utf8');
test('sorts by actual launches, no invented ranks or non-playable titles',()=>{
 assert.deepEqual(topThree([{game:12,launches:9},{game:5,launches:13},{game:1,launches:13},{game:99,launches:1000},{game:7,launches:0}], new Set([1,5,7,12])),[{game:1,launches:13},{game:5,launches:13},{game:12,launches:9}]);
 assert.deepEqual(topThree([],new Set([1,2,3])),[]);
});
test('15th cabinet is counted',()=>{
 assert.match(source,/\[15,"turbulence-service"\]/);
 assert.deepEqual(topThree([{game:15,launches:4},{game:14,launches:7}],new Set([14,15])),[{game:14,launches:7},{game:15,launches:4}]);
});
test('16th cabinet holds three games but is counted once',()=>{
 assert.match(source,/\[16,"seogwang-block-trio"\]\]/);
 assert.deepEqual(topThree([{game:16,launches:9},{game:15,launches:4}],new Set([15,16])),[{game:16,launches:9},{game:15,launches:4}]);
});
test('13th and 14th cabinets are counted after release',()=>{
 assert.match(source,/\[14,"seogwang-bungeoppang-tycoon"\]/);
 assert.match(source,/\[13,"dj-seogwang-gem"\]/);
 assert.deepEqual(topThree([{game:14,launches:7},{game:13,launches:99},{game:11,launches:3}], new Set([11,12,13,14])),[{game:13,launches:99},{game:14,launches:7},{game:11,launches:3}]);
});
test('same game in same tab not counted within 30 seconds',()=>{
 const seen=new Map(), t=40000;
 assert.equal(permitted(seen,1,t),true);
 assert.equal(permitted(seen,1,t+29999),false);
 assert.equal(permitted(seen,2,t+29999),true);
 assert.equal(permitted(seen,1,t+30000),true);
});
