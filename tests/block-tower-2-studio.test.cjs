const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const game=fs.existsSync(path.join(__dirname,'../block-tower-2/studio-records.js'))?'../block-tower-2':'../dist/block-tower-2';
const {KEY,read,add,blank}=require(game+'/studio-records.js');
const round=(players,score,at)=>({players,score,at,floors:7,combo:2});
test('solo and duo accumulate independently and survive serialization',()=>{
 const result=add(add(add(blank(),round(1,800,1)),round(2,1500,2)),round(1,400,3));
 assert.deepEqual(result.solo,{count:2,total:1200,best:800});
 assert.deepEqual(result.duo,{count:1,total:1500,best:1500});
 const storage={getItem(key){assert.equal(key,KEY);return JSON.stringify(result);}};
 assert.deepEqual(read(storage),result);
});
test('the recent list is bounded but lifetime counters are not',()=>{
 let result=blank();
 for(let i=1;i<=40;i++) result=add(result,round(1,i,i));
 assert.equal(result.recent.length,24);
 assert.equal(result.recent.at(0).at,40);
 assert.equal(result.recent.at(-1).at,17);
 assert.deepEqual(result.solo,{count:40,total:820,best:40});
});
test('older installs without a history start empty, and exclude invalid entries',()=>{
 assert.deepEqual(read({getItem:()=>null}),blank());
 const result=read({getItem:()=>JSON.stringify({solo:{count:-1,best:7,total:7},recent:[round(4,100,1),round(1,-1,1),round(2,700,7)]})});
 assert.deepEqual(result.solo,blank().solo);
 assert.deepEqual(result.recent,[round(2,700,7)]);
});
