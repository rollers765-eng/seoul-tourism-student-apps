const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../js/album-select.js'),'utf8');
function harness(apple=false){
 const events={},timers=new Map(),frames=new Map();let n=0,active=2,updates=[],smooth=0;
 const wrap={offsetTop:2,style:{paddingTop:'0px',paddingBottom:'0px'},contains(c){return cards.includes(c)},querySelectorAll(){return cards}};
 const cardH=74, gap=8, stride=cardH+gap, cards=Array.from({length:5},(_,i)=>({
  id:String(i),offsetHeight:cardH,get offsetTop(){return parseFloat(wrap.style.paddingTop)+i*stride},
  style:{values:{},setProperty(k,v){this.values[k]=v}},
  getAttribute(k){return k==='data-song-id'?this.id:k==='aria-selected'?String(i===active):null},
  closest(){return this},focus(){this.focused=true}
 }));
 const section={clientHeight:232,scrollTop:0,classList:{add(k){this.added=k}},setPointerCapture(){this.captured=true},releasePointerCapture(){this.captured=false},
  get scrollHeight(){return parseFloat(wrap.style.paddingTop)+parseFloat(wrap.style.paddingBottom)+cardH*5+gap*4+4},
  addEventListener(k,f,opts){events[k+(opts===true || opts?.capture ? "Capture":"")]=f},
  scrollTo({top,behavior}){smooth++;this.scrollTop=top;assert.equal(behavior,'smooth');events.scroll()}
 };
 const setTimeout=(fn)=>{timers.set(++n,fn);return n},clearTimeout=id=>timers.delete(id);
 const ctx={window:{GemFullscreen:{appleTouchDevice(){return apple}},navigator:{},GEM_AUDIO:{},requestAnimationFrame(fn){frames.set(++n,fn);return n},matchMedia(){return {matches:false}},addEventListener(){}},document:{body:{classList:{contains(){return false}}}},setTimeout,clearTimeout};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 const api=ctx.window.GEM_ALBUM;
 api.bindList(section,wrap,id=>{active=Number(id);updates.push(id)});
 function flushFrames(){const a=[...frames.values()];frames.clear();a.forEach(fn=>fn())}
 function flushTimers(){const a=[...timers.values()];timers.clear();a.forEach(fn=>fn());flushFrames()}
 function center(i){return wrap.offsetTop+cards[i].offsetTop+cardH/2-section.clientHeight/2}
 return {api,section,cards,events,updates,center,flushFrames,flushTimers,get smooth(){return smooth},select(i){active=i}};
}
test('center card larger and brighter, above and below have opposite perspective',()=>{
 const {api}=harness(),c=api.wheelPose(0),a=api.wheelPose(-1),b=api.wheelPose(1);
 assert(c.scale>a.scale&&c.scale>b.scale);assert(c.opacity>a.opacity);assert(a.tilt>0&&b.tilt<0);assert(c.z>a.z&&c.layer>a.layer);assert(api.wheelPose(20).scale>=.76);
});
test('initial selected middle, scroll focuses nearest and aligns once',()=>{
 const h=harness(); h.flushFrames();assert.equal(h.section.scrollTop,h.center(2));assert.equal(h.updates.length,0);
 assert(Number(h.cards[2].style.values['--wheel-scale'])>Number(h.cards[1].style.values['--wheel-scale']));
 h.events.pointerdown();h.section.scrollTop=h.center(3)+9;h.events.scroll();h.flushFrames();h.flushTimers();
 assert.deepEqual(h.updates,['3']);assert.equal(h.section.scrollTop,h.center(3));h.flushTimers();assert.deepEqual(h.updates,['3']);
});
test('click and keyboard center correct selection; endpoints reachable',()=>{
 const h=harness();h.select(4);h.events.click({target:h.cards[4]});h.flushFrames();
 assert.equal(h.section.scrollTop,h.center(4));assert.deepEqual(h.updates,[]);
 h.events.keydown({key:'ArrowUp',preventDefault(){}});h.flushFrames();assert.equal(h.section.scrollTop,h.center(3));assert(h.cards[3].focused);assert.deepEqual(h.updates,['3']);
 h.select(0);h.events.click({target:h.cards[0]});h.flushFrames();assert.equal(h.section.scrollTop,0);
});

test('iPad wheel drag owns only the vertical card interaction and selects once without a ghost click',()=>{
 const h=harness(true);h.flushFrames();assert.equal(h.section.classList.added,'gem-touch-wheel');
 const e=(y)=>({pointerType:'touch',pointerId:1,isPrimary:true,clientY:y,clientX:50,cancelable:true,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}});
 h.events.pointerdown(e(180));let move=e(90);h.events.pointermove(move);assert.ok(move.prevented);assert.ok(h.section.scrollTop>h.center(2));h.events.scroll();
 h.flushTimers();assert.deepEqual(h.updates,[],'never settles while the finger is held');
 h.events.pointerup(e(90));h.flushTimers();assert.deepEqual(h.updates,['3']);
 const click={detail:1,target:h.cards[2],preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}};
 h.events.clickCapture(click);assert.ok(click.prevented&&click.stopped);
});
test('iPad tap remains a normal card click and cancel releases capture',()=>{
 const h=harness(true);const e={pointerType:'touch',pointerId:7,isPrimary:true,clientY:150,clientX:50,cancelable:true,preventDefault(){}};
 h.events.pointerdown(e);h.events.pointerup(e);const click={detail:1,target:h.cards[1],preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}};h.events.clickCapture(click);assert.equal(click.prevented,undefined);
 h.events.pointerdown(e);h.events.pointermove({...e,clientY:65});assert.ok(h.section.captured);h.events.pointercancel({...e,clientY:65});assert.equal(h.section.captured,false);
});
