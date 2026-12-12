import threading,http.server
class Handler(http.server.SimpleHTTPRequestHandler):
 def end_headers(self):
  self.send_header('Content-Security-Policy',"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self'; form-action 'none'; frame-src 'none'")
  super().end_headers()
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/arcade/'%server.server_port
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, json, math, wave, struct, traceback, tempfile
from concurrent.futures import ThreadPoolExecutor

# Run from the repo root. External requests, including shared rankings, stay blocked.
def test_engine(name):
 with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)
  browser=getattr(pw,name)
  exe=os.environ.get(name.upper()+'_PATH') or (browser.executable_path if name=='webkit' else None)
  b=browser.launch(executable_path=exe)
  try:
   for width,height in [(1280,720),(390,844),(1024,768)]:
    test_device(b,name,width,height,path)
  finally:b.close()

def test_device(b,name,width,height,path):
 p=b.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=width<1200)
 p.set_default_timeout(12000)
 def log(*messages):print(name,width,*messages,flush=True)
 errors=[]
 p.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url.split('arcade/')[0]) else route.abort())
 p.goto(url)
 p.click('#seogwang-beat a')
 p.wait_for_selector('#choose')
 p.on('pageerror',lambda err:errors.append(str(err)))
 def snap(tag):
  if os.environ.get('SNAPS'):p.screenshot(path=os.environ['SNAPS']+'/'+name+str(width)+tag+'.png')
 snap('home')
 p.tap('#choose')
 p.tap('#words')
 p.wait_for_selector('#lines h3')
 p.tap('#lyrics .beat-pick')
 p.tap('#normal')
 assert p.input_value('#speed')=='2'
 p.tap('#select [data-option=shake]')
 p.tap('#select [data-option=sfx]')
 p.tap('#select [data-option=music]')
 p.tap('#select [data-option=music]')
 p.fill('#speed','1.25')
 p.fill('#volume','65')
 p.tap('#cal')
 p.wait_for_function('!!calStart')
 for i in range(5):
  p.wait_for_function('ctx.currentTime>=calStart+'+str(i*.6+.025))
  p.tap('#pad')
 assert p.is_enabled('#apply')
 p.tap('#apply')
 log('cal',p.input_value('#sync'))
 p.fill('#sync','25')
 p.tap('#listen')
 p.wait_for_function('source && source.buffer.duration>60 && ctx.state==="running"')
 assert p.evaluate('source.buffer.getChannelData(0).some(v=>v>.1)')
 snap('select')
 p.tap('#start')
 if width==390:
  p.wait_for_function('active')
  assert p.evaluate("document.getElementById('keys').getBoundingClientRect().bottom<=innerHeight+1 && document.getElementById('lane').clientHeight>200")
  snap('portrait')
  p.set_viewport_size({'width':844,'height':390})
  p.wait_for_selector('#paused')
  p.tap('#resume')
 p.wait_for_function('active && raw()<0')
 p.wait_for_function('clock()>.08')
 p.keyboard.press('j')
 log('first hit',p.evaluate('run.stats()'))
 p.tap('#pause')
 assert p.evaluate('!active && !source && !pressed.size')
 frozen=p.evaluate('frozen')
 p.wait_for_timeout(250)
 assert p.evaluate('frozen')==frozen
 p.tap('#resume')
 p.wait_for_function('active && raw()>=frozen')
 assert abs(p.evaluate('raw()')-frozen)<.28
 snap('stage')
 p.keyboard.press('Escape')
 p.tap('#restart')
 p.wait_for_function('active && raw()<0')
 assert p.evaluate('!run.stats().score && !frozen')
 p.evaluate("window.dispatchEvent(new Event('blur'))")
 p.tap('#paused .beat-pick')
 p.tap('#select .beat-back')
 p.tap('#learn')
 p.wait_for_function('active')
 # Follow the audio clock, without changing the clock, chart, or score.
 checks=p.evaluate("""async()=>{
 const b=document.querySelector('#board'), a=[];
 function send(l,id,op,x=0){
   const r=pads[l].getBoundingClientRect();
   b.dispatchEvent(new PointerEvent('pointer'+op,{pointerId:id,pointerType:'touch',button:0,clientX:r.left+r.width/2+x,clientY:r.top+15,bubbles:true}));
 }
 async function at(t){while(clock()<t)await new Promise(resolve=>setTimeout(resolve,7))}
 await at(1.19);send(1,1,'down'); send(1,1,'up');
 await at(2.26);send(3,1,'down'); send(3,1,'cancel');a.push(!pointers.size);
 await at(3.33);send(4,1,'down');await at(4.5);send(4,1,'up');
 await at(5.39);send(0,1,'down');await at(5.48);a.push(run.notes[3].state==='new');
 send(0,1,'move',26);send(0,1,'up');
 await at(6.55);send(2,1,'down');send(5,2,'down');a.push(pressed.size===2);
 send(2,1,'up');send(5,2,'up');
 await at(7.62);send(3,1,'down');send(0,2,'down');
 await at(8.16);send(0,2,'move',26);a.push(pressed.size===2&&run.notes[6].state==='held');
 await at(8.79);send(3,1,'up');send(0,2,'up');return [a,run.stats()];
 }""")
 log('lesson',checks)
 assert all(checks[0]) and checks[1]['counts']['MISS']==0
 p.wait_for_selector('#result')
 assert p.evaluate('best(song,"easy")===run.stats().score')
 snap('result')
 p.tap('#retry')
 p.wait_for_function('active && raw()<0')
 p.tap('#pause')
 p.tap('#paused .beat-pick')
 p.tap('#select .beat-back')
 p.tap('#tools')
 # A synthetic four-second sample for the registration round trip.
 wav=path/'sample.wav'
 with wave.open(str(wav),'wb') as out:
  out.setparams((1,2,24000,0,'NONE','NONE'))
  out.writeframes(b''.join(struct.pack('<h',int(12000*math.sin(2*math.pi*440*i/24000)*math.exp(-6*((i/24000)%.5)))) for i in range(96000)))
 png=path/'art.png'
 p.locator('#editor header').screenshot(path=str(png))
 p.set_input_files('#soundfile',wav)
 p.wait_for_function('Math.abs(preview.duration-4)<.01')
 p.set_input_files('#artfile',png)
 p.wait_for_selector('#thumb')
 p.fill('#title','테스트 리듬')
 p.fill('#offset','0.5')
 p.fill('#lyricEdit','0.2 | 도입 | 하나 둘')
 p.tap('#rec')
 p.wait_for_function('recording && preview.currentTime>0.3')
 p.keyboard.press('s')
 p.tap('#rec')
 p.wait_for_function('!recording')
 assert p.locator('#notes option').count()==1
 p.select_option('#notes','0')
 p.fill('#time','0.5')
 p.select_option('#type','hold')
 p.tap('#edit')
 p.select_option('#mode','normal')
 p.tap('#draft')
 log("file import, playback, recording and draft OK")
 p.tap('#verify')
 p.wait_for_function("document.querySelector('#report').textContent.includes('통과')")
 with p.expect_download() as item:p.click('#export')
 file=path/'roundtrip.json'
 item.value.save_as(file)
 data=json.loads(file.read_text())
 assert data['lyrics'][0]['t']==.2 and data['charts']['easy'][0]=={'t':.5,'hold':.5,'lane':0} and len(data['charts']['normal'])==7
 p.fill('#title','수정')
 p.set_input_files('#packfile',file)
 p.wait_for_function("document.querySelector('#title').value==='테스트 리듬'")
 p.tap('#register')
 p.wait_for_selector('#select')
 p.tap('#easy')
 p.tap('#start')
 p.wait_for_function('active && Math.abs(source.buffer.duration-4)<.01')
 p.wait_for_function('clock()>.47')
 p.keyboard.down('s')
 p.wait_for_timeout(700)
 p.keyboard.up('s')
 p.wait_for_selector('#result')
 log('local song',p.inner_text('#points'),errors)
 assert p.evaluate('run.stats().score>0')
 p.reload()
 p.wait_for_selector('#choose')
 assert p.evaluate('toggles.shake && !toggles.sfx && $("speed").value==="1.25" && $("sync").value==="25"')
 assert not errors,errors
 p.close()
 log('PASS')

if __name__=='__main__':
 server.handle_error=lambda *args:None
 with ThreadPoolExecutor(2) as pool:
  results=[pool.submit(test_engine,name) for name in ['chromium','webkit']]
  for f in results:
   if f.exception():traceback.print_exception(f.exception())
  assert not any(f.exception() for f in results)
