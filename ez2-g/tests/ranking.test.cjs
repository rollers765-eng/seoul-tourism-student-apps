const test=require('node:test'), assert=require('node:assert/strict');
const {makeNickname,validNickname,packRun}=require('../shared-rank.js');
test('automatic alias and edit validation',()=>{
 assert.match(makeNickname(0),/^서광DJ-[A-Z0-9]{6}$/);
 assert.equal(validNickname('  리듬 스타  '),'리듬 스타');
 for(const s of ['12345','a','<hello>','연락 01012345678','fake@example.com']) assert.equal(validNickname(s),null);
});
test('ranked songs send raw engine data, never a nickname or local best',()=>{
 const song={id:'growing-idol-bass-pedal',baseId:'growing-idol',sunoVocal:true};
 const detail={song,runId:'f827a49b-de0b-46fa-afac-e8ed8ad85003',difficulty:'normal',score:150,counts:{PERFECT:1,GOOD:1},bonus:10,combo:2};
 assert.deepEqual(packRun(detail),{p_run:detail.runId,p_chart:song.id,p_mode:'normal',p_counts:[1,0,1,0,0,0],p_bonus:10,p_combo:2});
 for(const id of ['lesson','local-draft','bell','first-smile']) assert.equal(packRun({...detail,song:{id,sunoVocal:true}}),null);
 assert.equal(packRun({...detail,runId:null}),null);
});
