/* Album selection only. No gameplay timing, chart or ranking changes. */
(function () {
  'use strict';
  var covers = {
    'first-greeting-b': '../dj-seogwang-gem/art/first-greeting-b.webp',
    'first-train-a': '../dj-seogwang-gem/art/first-train-a.webp',
    'one-kind-word-b': '../beat/art/cover-one-kind-word.webp',
    'smokefree-a': '../beat/art/cover-smokefree-a.webp',
    'first-travel': '../dj-seogwang-gem/art/first-travel.webp'
  };
  var starts = {'first-greeting-b':39,'first-train-a':35,'one-kind-word-b':41.4,'smokefree-a':41.5,'first-travel':39};
  function coverFor(song) { return song && (song.cover || covers[song.id] || (/오늘의 한 잔/.test(song.title || '') ? '../dj-seogwang-gem/art/coffee-smile.svg' : '../dj-seogwang-gem/art/custom.svg')); }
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
  /* Signed distance in card rows. Keep layout/scroll coordinates untransformed. */
  function wheelPose(distance) {
    var depth=Math.min(2.7,Math.abs(Number(distance)||0));
    return {scale:Math.max(.76,1.04-.155*depth),
      tilt:Math.max(-34,Math.min(34,-distance*23)),
      z:12-20*depth, opacity:Math.max(.48,1-.22*depth),
      layer:Math.max(1,100-Math.round(depth*24))};
  }
  function bindList(section,wrap,onSelect) {
    var scrollTimer=null, userScrolling=false, frame=0, drag=null, suppressClickUntil=0;
    var appleTouch=!!(window.GemFullscreen && window.GemFullscreen.appleTouchDevice(window.navigator));
    var raf=window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(fn){return setTimeout(fn,16);};
    function cards(){return Array.prototype.slice.call(wrap.querySelectorAll('.song-card'));}
    function selected(list){return list.find(function(el){return el.getAttribute('aria-selected')==='true';});}
    function middle(card){return wrap.offsetTop+card.offsetTop+card.offsetHeight/2;}
    function paint(){
      frame=0;
      if(!section.clientHeight)return;
      var list=cards(),focus=section.scrollTop+section.clientHeight/2;
      var stride=list.length>1 ? Math.abs(list[1].offsetTop-list[0].offsetTop) : 80;
      var poses=list.map(function(card){return wheelPose((middle(card)-focus)/Math.max(1,stride));});
      list.forEach(function(card,i){
        var pose=poses[i],style=card.style;
        style.setProperty('--wheel-scale',pose.scale.toFixed(3));
        style.setProperty('--wheel-tilt',pose.tilt.toFixed(2)+'deg');
        style.setProperty('--wheel-z',pose.z.toFixed(1)+'px');
        style.setProperty('--wheel-opacity',pose.opacity.toFixed(3));
        style.setProperty('--wheel-layer',String(pose.layer));
      });
    }
    function queuePaint(){if(!frame)frame=raf(paint);}
    function reduced(){return (window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      (document.body&&document.body.classList.contains('reduce-motion'));}
    function cancelScroll(){userScrolling=false;clearTimeout(scrollTimer);scrollTimer=null;}
    function centerCard(card,smooth){
      if(!card||!section.clientHeight)return;
      cancelScroll();
      var top=Math.max(0,Math.min(section.scrollHeight-section.clientHeight,middle(card)-section.clientHeight/2));
      if(Math.abs(section.scrollTop-top)>.5){
        if(smooth&&!reduced()&&section.scrollTo)section.scrollTo({top:top,behavior:'smooth'});
        else section.scrollTop=top;
      }
      queuePaint();
    }
    function reflow(){
      var list=cards(),h=section.clientHeight;
      if(!list.length||!h)return;
      // End spacers allow even the first and last track to reach the focus line.
      wrap.style.paddingTop=Math.max(0,(h-list[0].offsetHeight)/2-wrap.offsetTop)+'px';
      wrap.style.paddingBottom=Math.max(0,(h-list[list.length-1].offsetHeight)/2-2)+'px';
      centerCard(selected(list)||list[0],false);
      queuePaint();
    }
    function settle(){
      if(!userScrolling||!section.clientHeight)return;
      var list=cards();if(!list.length)return;
      var focus=section.scrollTop+section.clientHeight/2;
      var active=list.reduce(function(a,b){return Math.abs(middle(a)-focus)<=Math.abs(middle(b)-focus)?a:b;});
      var id=active.getAttribute('data-song-id');
      if(id&&active.getAttribute('aria-selected')!=='true')onSelect(id);
      centerCard(active,true);
    }
    function userScroll(){userScrolling=true;clearTimeout(scrollTimer);}
    // On iPad Safari, a native vertical pan can be mistaken for the
    // fullscreen dismiss gesture. Own the card wheel only, not the page or
    // system edges, and preserve ordinary click/keyboard/trackpad controls.
    if(appleTouch && section.classList) {
      section.classList.add('gem-touch-wheel');
      section.addEventListener('pointerdown',function(e){
        if(e.pointerType!=='touch' && e.pointerType!=='pen'){userScroll();return;}
        if(drag || e.isPrimary===false)return;
        suppressClickUntil=0;cancelScroll();
        drag={id:e.pointerId,y:e.clientY,x:e.clientX,top:section.scrollTop,moved:false};
      },{passive:true});
      section.addEventListener('pointermove',function(e){
        if(!drag||drag.id!==e.pointerId)return;
        var dy=e.clientY-drag.y,dx=e.clientX-drag.x;
        if(!drag.moved){
          if(Math.abs(dy)<6 || Math.abs(dy)<Math.abs(dx))return;
          drag.moved=true;userScroll();
          try{section.setPointerCapture(e.pointerId);}catch(err){}
        }
        if(e.cancelable)e.preventDefault();
        section.scrollTop=Math.max(0,Math.min(section.scrollHeight-section.clientHeight,drag.top-dy));
        queuePaint();
      },{passive:false});
      function finishDrag(e){
        if(!drag||drag.id!==e.pointerId)return;
        var moved=drag.moved;drag=null;
        if(moved){
          suppressClickUntil=Date.now()+400;
          try{section.releasePointerCapture(e.pointerId);}catch(err){}
          if(e.cancelable)e.preventDefault();
          clearTimeout(scrollTimer);scrollTimer=null;settle();
        }
      }
      section.addEventListener('pointerup',finishDrag);
      section.addEventListener('pointercancel',finishDrag);
      section.addEventListener('lostpointercapture',finishDrag);
      // WebKit may emit touch events alongside Pointer Events; cancel only
      // a one-finger drag handled by this wheel, never global OS gestures.
      section.addEventListener('touchmove',function(e){
        if(drag&&drag.moved&&e.touches.length===1&&e.cancelable)e.preventDefault();
      },{passive:false});
      section.addEventListener('click',function(e){
        if(e.detail!==0 && Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}
      },true);
      section.addEventListener('wheel',userScroll,{passive:true});
    }else{
      ['pointerdown','touchstart','wheel'].forEach(function(evt){section.addEventListener(evt,userScroll,{passive:true});});
    }
    section.addEventListener('scroll',function(){
      queuePaint();
      if(userScrolling && !drag){clearTimeout(scrollTimer);scrollTimer=setTimeout(settle,150);}
    },{passive:true});
    // The existing click handler selects the song and starts its preview.
    // This listener only moves that exact card to the visual focus line.
    section.addEventListener('click',function(e){
      var card=e.target.closest&&e.target.closest('.song-card');
      if(card&&wrap.contains(card))centerCard(card,true);
    });
    section.addEventListener('keydown',function(e){
      if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
      var list=cards(),index=list.findIndex(function(el){return el.getAttribute('aria-selected')==='true';});
      if(index<0||!list.length)return;
      var next=list[Math.max(0,Math.min(list.length-1,index+(e.key==='ArrowDown'?1:-1)))];
      e.preventDefault();cancelScroll();
      onSelect(next.getAttribute('data-song-id'));next.focus({preventScroll:true});centerCard(next,true);
    });
    // Selection persists on return to the lobby and after rotation/resize.
    if(window.ResizeObserver){var ro=new window.ResizeObserver(reflow);ro.observe(section);}
    else window.addEventListener('resize',reflow,{passive:true});
    if(window.MutationObserver){var mo=new window.MutationObserver(reflow);mo.observe(wrap,{childList:true});}
    reflow();
    return {cancel:cancelScroll};
  }
  var preview=createPreview(window.GEM_AUDIO,function(){return new Audio();},window);
  window.GEM_ALBUM={coverFor:coverFor,coverElement:coverElement,createPreview:createPreview,preview:preview,bindList:bindList,wheelPose:wheelPose};
})();
