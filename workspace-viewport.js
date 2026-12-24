(function(root){
  'use strict';
  // Measure what the browser actually exposes, without relying on a phone model
  // or screen.height (which includes system UI and changes with orientation).
  function measure(input){
    var valid=[input.innerHeight,input.clientHeight].filter(function(n){return Number.isFinite(n)&&n>0});
    var layout=valid.length?Math.min.apply(Math,valid):Math.max(1,input.fallbackHeight||1);
    var normalScale=!Number.isFinite(input.scale)||Math.abs(input.scale-1)<0.05;
    var visual=normalScale&&Number.isFinite(input.visualHeight)&&input.visualHeight>0;
    var top=visual?Math.max(0,input.visualTop||0):0;
    var height=Math.max(1,Math.floor(Math.min(layout,visual?input.visualHeight:layout)));
    var gap=visual?Math.max(0,layout-(input.visualHeight+top)):0;
    // Only feature-limited touch phones need a conservative protected strip.
    // Modern safe-area/visual viewport browsers get no additional fixed margin.
    var needsLegacy=Boolean(input.touch&&!input.dynamicViewport&&input.width<=767&&gap<16&&normalScale);
    return {height:height,layoutHeight:Math.max(height+top,layout),top:top,gap:gap,legacyBottom:needsLegacy?48:0,normalScale:normalScale};
  }
  function read(win){
    var vv=win.visualViewport, doc=win.document.documentElement;
    var fine=win.matchMedia&&win.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var coarse=win.matchMedia&&win.matchMedia('(pointer: coarse)').matches;
    var touch=!fine&&(coarse||(win.navigator&&win.navigator.maxTouchPoints>0));
    var dynamicViewport=Boolean(win.CSS&&win.CSS.supports&&win.CSS.supports('height','100dvh'));
    return measure({innerHeight:win.innerHeight,clientHeight:doc.clientHeight,
      fallbackHeight:win.innerHeight||doc.clientHeight,width:win.innerWidth,
      visualHeight:vv&&vv.height,visualTop:vv&&vv.offsetTop,scale:vv&&vv.scale,
      touch:touch,dynamicViewport:dynamicViewport});
  }
  function publish(doc, state, keyboardOpen){
    var style=doc.documentElement.style;
    style.setProperty('--qovark-visual-height', state.height+'px');
    style.setProperty('--qovark-layout-height', state.layoutHeight+'px');
    style.setProperty('--qovark-visual-top', state.top+'px');
    var protectedBottom=keyboardOpen?0:state.legacyBottom;
    style.setProperty('--qovark-legacy-bottom', protectedBottom+'px');
    if(doc.documentElement.classList){
      doc.documentElement.classList.toggle('qv-short-viewport',state.height-protectedBottom<=650);
      doc.documentElement.classList.toggle('qv-compact-viewport',state.height-protectedBottom<=570);
    }
  }
  var api={measure:measure,read:read,publish:publish};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.QovarkViewport=api;
  publish(root.document,read(root),false);
  // The feed fade is useful for long conversations but should never wash out
  // the stationary welcome content above the composer.
  var chat=root.document.getElementById('chatArea'), app=root.document.getElementById('appContent');
  if(chat&&app){
    var syncWelcome=function(){
      var welcome=chat.querySelector('#welcomeCard');
      var hasMessages=chat.querySelector('.message');
      if(welcome&&!hasMessages) app.setAttribute('data-qv-welcome-visible','');
      else app.removeAttribute('data-qv-welcome-visible');
    };
    syncWelcome();
    if(typeof root.MutationObserver==='function') new root.MutationObserver(syncWelcome).observe(chat,{childList:true,subtree:true});
  }
})(typeof globalThis!=='undefined'?globalThis:window);
