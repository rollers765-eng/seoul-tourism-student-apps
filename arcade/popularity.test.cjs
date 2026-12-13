const test=require('node:test'), assert=require('node:assert/strict');
const {topThree,permitted}=require('./popularity.js');
test('sorts by actual launches, no invented ranks or non-playable titles',()=>{
 assert.deepEqual(topThree([{game:12,launches:9},{game:5,launches:13},{game:1,launches:13},{game:99,launches:1000},{game:7,launches:0}], new Set([1,5,7,12])),[{game:1,launches:13},{game:5,launches:13},{game:12,launches:9}]);
 assert.deepEqual(topThree([],new Set([1,2,3])),[]);
});
test('same game in same tab not counted within 30 seconds',()=>{
 const seen=new Map(), t=40000;
 assert.equal(permitted(seen,1,t),true);
 assert.equal(permitted(seen,1,t+29999),false);
 assert.equal(permitted(seen,2,t+29999),true);
 assert.equal(permitted(seen,1,t+30000),true);
});
