/* Album selection only. No gameplay timing, chart or ranking changes. */
(function () {
  'use strict';
  var covers = {
    'gem-signal': 'art/gem-signal.svg',
    'prism-rush': 'art/prism-rush.svg',
    'neon-cathedral': 'art/neon-cathedral.svg',
    'first-greeting-b': 'art/first-greeting-b.webp',
    'first-train-a': 'art/first-train-a.webp',
    'one-kind-word-b': '../beat/art/cover-one-kind-word.webp',
    'smokefree-a': '../beat/art/cover-smokefree-a.webp',
    'first-travel': 'art/first-travel.webp'
  };
  var starts = {'first-greeting-b':39,'first-train-a':35,'one-kind-word-b':41.4,'smokefree-a':41.5,'first-travel':39};
  function coverFor(song) { return song && (song.cover || covers[song.id] || (/오늘의 한 잔/.test(song.title || '') ? 'art/coffee-smile.svg' : 'art/custom.svg')); }
  function coverElement(el, song) {
    if (!el) return;
    var url=coverFor(song);
    if (el.dataset.albumCover===url) return;
    el.dataset.albumCover=url; el.textContent='◆'; el.classList.toggle('has-cover',!!url);
    if (!url) return;
    var img=document.createElement('img'); img.alt=''; img.decoding='async'; img.loading='eager';
    img.addEventListener('error',function(){if(el.dataset.albumCover===url){el.textContent='◆';el.classList.remove('has-cover');}});
    el.textContent=''; img.src=url; el.appendChild(img);
  }
  function createPreview(audioAPI, makeMedia, clock) {
    var player=null, transport=null, timer=null, selected=null, version=0, status='idle', cutoff=0;
    function stop() {
      ++version; selected=null; status='idle';
      if(timer!==null){clock.clearTimeout(timer);timer=null;}
      if(transport){transport.stop();transport=null;}
      if(player){player.pause();player.removeAttribute('src');player.load();player=null;}
    }
    function start(song, opts) {
      opts=opts||{};
      if(!song||!opts.enabled||opts.muted||opts.volume<=0){stop();return;}
      if(selected===song.id && (status==='playing'||status==='loading'||status==='done')) return;
      stop(); var token=version; selected=song.id;status='loading';
      var startAt=Math.min(Math.max(0,starts[song.id]||song.previewStart||song.durationSec*.3),Math.max(0,song.durationSec-12));
      var length=Math.max(1,Math.min(60,song.durationSec-startAt));cutoff=startAt+length;
      function done(){if(token!==version)return; if(player)player.pause(); if(transport){transport.stop();transport=null;} status='done';}
      function fail(){if(token===version){status='blocked'; if(player){player.pause();player.removeAttribute('src');player.load();player=null;}if(transport){transport.stop();transport=null;}}}
      if(song.audio) {
        player=makeMedia();
        var media=player;
        media.preload='metadata'; media.volume=Math.min(0.65,opts.volume*.65);
        media.src=song.audio+'#t='+startAt.toFixed(2)+','+cutoff.toFixed(2);
        media.addEventListener('loadedmetadata',function(){if(token!==version)return;try{media.currentTime=startAt;}catch(e){}});
        media.addEventListener('timeupdate',function(){if(token===version && media.currentTime>=cutoff) done();});
        media.addEventListener('ended',done);media.addEventListener('error',fail);
        try {Promise.resolve(media.play()).then(function(){if(token!==version){media.pause();return;}status='playing';}).catch(fail);}catch(e){fail();}
      } else if(song.music||song.audioBuffer) {
        transport=audioAPI.createTransport(song,{volume:.42,onended:done});
        if(!transport){fail();return;}
        Promise.resolve(transport.play(startAt)).then(function(ok){if(token!==version)return;if(!ok){fail();return;}status='playing';timer=clock.setTimeout(done,length*1000);}).catch(fail);
      } else fail();
    }
    function setVolume(v){if(player)player.volume=Math.min(.65,Math.max(0,v)*.65);if(transport&&transport.setVolume)transport.setVolume(.42);}
    return {start:start,stop:stop,setVolume:setVolume,getStatus:function(){return status;}};
  }
  function bindList(section,wrap,onSelect) {
    var scrollTimer=null, ignoreScroll=false, lastInput=0;
    function cards(){return Array.prototype.slice.call(wrap.querySelectorAll('.song-card'));}
    function settle(){
      if(ignoreScroll||Date.now()-lastInput>1600)return;
      var list=cards();if(!list.length)return;
      var max=Math.max(0,section.scrollHeight-section.clientHeight);if(max<=2)return;
      var middle=section.getBoundingClientRect().top+section.clientHeight/2;
      var active=section.scrollTop<=2?list[0]:section.scrollTop>=max-2?list[list.length-1]:list.reduce(function(a,b){var ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();return Math.abs(ra.top+ra.height/2-middle)<=Math.abs(rb.top+rb.height/2-middle)?a:b;});
      var id=active.getAttribute('data-song-id');if(id&&active.getAttribute('aria-selected')!=='true')onSelect(id);
    }
    function userScroll(){lastInput=Date.now();ignoreScroll=false;}
    ['pointerdown','touchstart','wheel'].forEach(function(evt){section.addEventListener(evt,userScroll,{passive:true});});
    section.addEventListener('scroll',function(){if (!lastInput || Date.now()-lastInput>3000 || ignoreScroll) return; lastInput=Date.now();clearTimeout(scrollTimer);scrollTimer=setTimeout(settle,140);},{passive:true});
    section.addEventListener('keydown',function(e){
      if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
      var list=cards(),index=list.findIndex(function(el){return el.getAttribute('aria-selected')==='true';});
      if(index<0||!list.length)return;
      var next=list[Math.max(0,Math.min(list.length-1,index+(e.key==='ArrowDown'?1:-1)))];
      e.preventDefault();ignoreScroll=true;clearTimeout(scrollTimer);onSelect(next.getAttribute('data-song-id'));next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',behavior:'smooth'});setTimeout(function(){ignoreScroll=false;},450);
    });
    return {cancel:function(){clearTimeout(scrollTimer);ignoreScroll=true;setTimeout(function(){ignoreScroll=false;},450);}};
  }
  var preview=createPreview(window.GEM_AUDIO,function(){return new Audio();},window);
  window.GEM_ALBUM={coverFor:coverFor,coverElement:coverElement,createPreview:createPreview,preview:preview,bindList:bindList};
})();
