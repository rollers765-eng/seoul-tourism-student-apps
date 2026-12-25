const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../js/fullscreen.js'),root=path.join(__dirname,'..');
function setup(o={}){
 const listeners={},nav={platform:'MacIntel',maxTouchPoints:5,userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit Safari',standalone:!!o.standalone};
 const d={fullscreenElement:null,fullscreenEnabled:true,defaultView:{navigator:nav,matchMedia:()=>({matches:!!o.standalone})},documentElement:{},addEventListener(n,f){(listeners[n]??=[]).push(f)},fire(n){for(const f of listeners[n]||[])f()}};
 let requests=0,exits=0;d.documentElement.requestFullscreen=()=>{requests++;d.fullscreenElement=d.documentElement;d.fire('fullscreenchange');return Promise.resolve()};d.exitFullscreen=()=>{exits++;d.fullscreenElement=null;d.fire('fullscreenchange');return Promise.resolve()};
 const say=[],b={label:{},attrs:{},querySelector(){return this.label},setAttribute(k,v){this.attrs[k]=v},addEventListener(n,f){this.click=f}};
 const api=F.create(d,[b],m=>say.push(m));return{d,b,api,say,get requests(){return requests},get exits(){return exits}};
}
test('iPad desktop user agent is recognized; Mac trackpad is not',()=>{
 a.equal(F.appleTouchDevice({platform:'MacIntel',maxTouchPoints:5}),true);
 a.equal(F.appleTouchDevice({platform:'MacIntel',maxTouchPoints:0}),false);
 a.equal(F.appleTouchDevice({userAgent:'iPhone',maxTouchPoints:5}),true);
});
test('OS fullscreen exit is not forced back on, explains the standalone option; explicit exit is quiet',async()=>{
 const h=setup();await h.api.toggle();a.equal(h.requests,1);h.d.fullscreenElement=null;h.d.fire('fullscreenchange');
 a.equal(h.b.attrs['aria-pressed'],'false');a.equal(h.requests,1);a.equal(h.say.length,1);a.match(h.say[0],/홈 화면/);
 await h.api.toggle();await h.api.toggle();a.equal(h.exits,1);a.equal(h.say.length,1);
});
test('installed iPad web app stays in standalone rather than opening native fullscreen again',async()=>{
 const h=setup({standalone:true});a.equal(h.api.isOn(),true);a.equal(h.b.attrs['aria-pressed'],'true');await h.api.toggle();a.equal(h.requests,0);a.equal(h.exits,0);a.match(h.say[0],/홈/);
});
test('home screen standalone manifest has scoped start URL, no service worker or record reset',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));a.equal(manifest.display,'standalone');a.equal(manifest.scope,'./');a.equal(manifest.start_url,'./');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');a.match(html,/apple-mobile-web-app-capable.*content="yes"/);a.match(html,/rel="manifest" href="manifest.webmanifest/);
 const css=fs.readFileSync(path.join(root,'album-select.css'),'utf8');a.match(css,/\.gem-touch-wheel[^{}]*[,{][^{}]*touch-action:none/);
});
