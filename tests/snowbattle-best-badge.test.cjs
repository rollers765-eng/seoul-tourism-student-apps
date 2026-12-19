const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

// 7번 Snowbattle 「최고 기록 갱신」 배지 — 한 판(5단계 최종 우승)이 끝날 때 한 번만 띄운다.
const source=readFileSync(join(__dirname,'../snowbattle/world3d.js'),'utf8');
const badge=source.slice(source.indexOf('function shouldShowNewBestBadge('),source.indexOf('function showResultOverlay('));

function judge(){
 const ctx={};vm.createContext(ctx);vm.runInContext(badge,ctx);return ctx.shouldShowNewBestBadge;
}

test('5단계 최종 우승으로 판이 끝났을 때만 배지를 띄운다',()=>{
 const show=judge();
 assert.equal(show(true,6000,4000),true);
 assert.equal(show(true,4000,4000),false);
 assert.equal(show(true,3000,4000),false);
});

test('단계별 승리·패배 화면에는 배지를 띄우지 않는다',()=>{
 const show=judge();
 assert.equal(show(false,5000,0),false);
 assert.equal(show(false,9000,1000),false);
});

test('0점이거나 이번 판 시작 전 기기 최고 이하면 띄우지 않는다',()=>{
 const show=judge();
 assert.equal(show(true,0,0),false);
 assert.equal(show(true,5000,5000),false);
 assert.equal(show(true,4500,5000),false);
});

test('배지 판정은 이번 판 시작 전 기기 최고(runStartBest)와 비교하고, Cue 사운드 호출을 보존한다',()=>{
 assert.match(source,/runStartBest = loadBestScore\(\);\s*game\.startMatch\(\)/);
 assert.match(source,/const newRecord = shouldShowNewBestBadge\(isFinalWin, totalScore, runStartBest\);/);
 assert.match(source,/if \(newRecord\) SoundFX\.playPersonalBestFanfare\(\);/);
 assert.doesNotMatch(source,/const prevBest = loadBestScore\(\);/);
 // PR #131 Cue 사운드 호출 보존
 for(const call of ['startIntroCountdown','cancelIntroCountdown','playAimResultTone','playPersonalBestFanfare']){
  assert.match(source,new RegExp(`SoundFX\\.${call}\\(`));
 }
});
