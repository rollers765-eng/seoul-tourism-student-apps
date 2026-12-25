const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),c=vm.createContext({window:{}});
vm.runInContext(read('js/bga-scenes.js')+'\n'+read('js/lyrics-data.js'),c);
const sc=c.window.GEM_BGA_SCENES, L=c.window.GEM_LYRICS, B=require('../js/bga.js');
test('two supplied songs extend the existing seven vocal track lyric catalog, instrumental remains silent',()=>{
 a.equal(Object.keys(L).length,7);a.equal(sc['first-train-a'].lyrics.length,0);a.equal(sc['first-train-a'].lyricsVerified,false);
 for(const [id,count] of [['dream-checkpoint',57],['chef-rap',43]]){
  const s=sc[id];a.equal(s.lyricsVerified,true);a.equal(s.lyrics.length,count);let end=0;
  for(const l of s.lyrics){a.ok(l.start>=end&&l.end>l.start&&l.end<=s.durationSec);end=l.end;a.equal(l.words.length,l.text.split(' ').length);let prev=l.start;for(const t of l.words){a.ok(t>=prev&&t<l.end);prev=t;}a.equal(B.lyricAt(s,(l.start+l.end)/2),l.text);}
  a.equal(B.lyricAt(s,s.durationSec),'');
 }
});
test('lyrics stay under all notes and never intercept touches; brightness is capped in lyric-type.js',()=>{
 const css=read('lyrics-subtle.css'),T=require('../js/lyric-type.js');a.match(css,/#lyric-canvas\s*\{[^}]*z-index:\s*-1/);a.match(css,/#lyric-canvas\s*\{[^}]*pointer-events:\s*none/);
 a.match(css,/#lyric-canvas\s*\{[^}]*height:\s*50%/);a.equal(T.SHARE,.5,'canvas height matches SHARE');
 a.match(read('showtime.css'),/\.gear-stage\{isolation:isolate\}/);a.match(read('showtime.css'),/\.play-stage \.gear-stage\{background:linear-gradient/,'가사 뒤 어두운 막은 기어 바탕에 있어 피버 장식에 밀리지 않는다');
 a.match(css,/#bga-lyrics\s*\{[^}]*z-index:\s*0/);a.match(read('index.html'),/lyrics-subtle\.css\?v=/);
});
