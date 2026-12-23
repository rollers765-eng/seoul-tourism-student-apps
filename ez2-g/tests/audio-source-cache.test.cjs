const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app.js'), 'utf8');
const clip = (a, b) => source.slice(source.indexOf(a), source.indexOf(b));
function harness(){
 const calls=[], decodes=[];
 const c=vm.createContext({
  AbortController, buffers:new Map(), lesson:{}, releaseLessonAudio:{file:'lesson.mp3',seconds:100}, page:'select',
  fetchTrackBytes:async file=>{calls.push(file);return file;},
  ctx:{decodeAudioData:async bytes=>{decodes.push(bytes);return {duration:100,file:bytes};}},
  decode:async()=>({duration:2}), song:null
 });
 vm.runInContext(clip('const bufferJobs=', 'function play(buf')+
  '\n'+clip('const lengthSec =', 'const gradeLabels =')+
  '\nglobalThis.length = lengthSec;',c);
 return {c,calls,decodes};
}
test('general and pedal variants share one fetch, decode, and LRU entry even when requested together',async()=>{
 const {c,calls,decodes}=harness();
 const base={file:'same.mp3?v=1',id:'base',seconds:100}, pedal={...base,id:'pedal'};
 const [a,b]=await Promise.all([c.buffer(base),c.buffer(pedal)]);
 assert.equal(a,b);assert.deepEqual(calls,[base.file]);assert.deepEqual(decodes,[base.file]);assert.equal(c.buffers.size,1);
 c.song=pedal;assert.equal(c.length(),100);
});
test('active source stays pinned and a differently versioned source is independent',async()=>{
 const {c,calls}=harness();
 const playing={file:'same.mp3?v=1',seconds:100}; c.page='stage';c.song=playing;
 await c.buffer({...playing});
 await c.buffer({file:'other.mp3',seconds:100});
 await c.buffer({file:'same.mp3?v=2',seconds:100});
 assert.equal(c.buffers.size,2);assert.equal(c.length(),100);
 await c.buffer(playing);
 assert.deepEqual(calls,['same.mp3?v=1','other.mp3','same.mp3?v=2']);
});
test('song-specific length checks still run on a cached or shared source',async()=>{
 const {c,calls}=harness();
 const correct={file:'same.mp3',seconds:100}, wrong={...correct,seconds:80};
 const [bad,good]=await Promise.allSettled([c.buffer(wrong),c.buffer(correct)]);
 assert.equal(bad.status,'rejected');assert.equal(good.status,'fulfilled');assert.equal(c.buffers.size,1);
 await assert.rejects(c.buffer(wrong),/길이/);
 assert.deepEqual(calls,['same.mp3']);
});
