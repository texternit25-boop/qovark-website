/* Desktop contextual hints. Delegation covers newly rendered controls while
   leaving navigation, account gates, focus order, and actual modal actions alone. */
(function () {
  "use strict";
  const desktop = matchMedia("(min-width:900px) and (hover:hover) and (pointer:fine)");
  const selector = 'button[title],button[aria-label],a[href][title],a[href][aria-label],[role="button"][title],[role="button"][aria-label],[role="tab"][title],[role="tab"][aria-label],.nav-item,.center-nav,.history-chat-action[title],.settings-item[title],.settings-item[aria-label],.qt-title[title],.history-chat-copy strong[title],.file-name[title]';
  const knownNav = {navPages:"Pages",navFiles:"Files",navAlerts:"Alerts",navServices:"Services",centerNavBtn:"Deep Analysis",navChatDesktop:"Fast Chat",navTexterDesktop:"TEXTER"};
  let tip=null,anchor=null,timer=null,nativeTitles=new Map(),addedLabels=new Map(),observer=null,shown=false;
  const normalize = value => String(value||"").replace(/\s+/g," ").trim();
  // Quota controllers may read the title while a hint temporarily suppresses the
  // browser bubble. Expose the original value, without changing their gate.
  window.QovarkInteractionPolish=Object.freeze({originalTitle(element){const value=element?.getAttribute("title")??null;return value===""&&nativeTitles.has(element)?nativeTitles.get(element):value;}});
  function label(element) {
    return normalize(nativeTitles.get(element) || element.getAttribute("title") || element.getAttribute("aria-label") || (knownNav[element.id] || "" ) || (element.classList.contains("nav-item") ? element.querySelector("span:not(.nav-badge)")?.textContent : ""));
  }
  function target(node) {
    if(!(node instanceof Element)||!desktop.matches)return null;
    const element=node.closest(selector);
    if(!element||element.closest('[inert],[aria-hidden="true"],[hidden]')||!label(element))return null;
    if(element.closest('iframe')||!element.getClientRects().length||getComputedStyle(element).visibility!=="visible")return null;
    return element;
  }
  function restoreTitles() {
    observer?.disconnect();observer=null;
    for(const [element,title] of nativeTitles) {
      // Never overwrite a new title written by an existing control controller.
      if(element.getAttribute("title")==="")element.setAttribute("title",title);
    }
    nativeTitles.clear();
    for(const [item,value] of addedLabels)if(item.getAttribute("aria-label")===value)item.removeAttribute("aria-label");
    addedLabels.clear();
  }
  function suppressTitles(element) {
    const list=[element,...element.querySelectorAll('[title]')];
    // Preserve native accessibility names of icon-only controls. Existing aria-label/
    // aria-labelledby values are never overwritten.
    for(const item of list) {
      const title=normalize(item.getAttribute("title"));
      if(!title)continue;
      nativeTitles.set(item, item.getAttribute("title"));
      if(item.matches('button,a[href],[role="button"],[role="tab"]')&&!item.hasAttribute('aria-label')&&!item.hasAttribute('aria-labelledby')&&!normalize(item.textContent)) {
        item.setAttribute("aria-label",title);addedLabels.set(item,title);
      }
      item.setAttribute("title","");
    }
    observer?.disconnect();
    observer=new MutationObserver(records=>{
      if(anchor!==element)return;
      observer.disconnect();
      for(const r of records) {
        const item=r.target;
        if(r.attributeName==='title'){
          const current=item.getAttribute('title');
          if(current===null){nativeTitles.delete(item);}
          else if(current!==""){
            nativeTitles.set(item,current);item.setAttribute('title','');
            if(addedLabels.has(item)&&item.getAttribute('aria-label')===addedLabels.get(item)){
              const nextLabel=normalize(current);item.setAttribute('aria-label',nextLabel);addedLabels.set(item,nextLabel);
            }
          }
          // No need to infer titles from text or records outside the hovered control.
        }
      }
      // React to dynamic availability/name changes while the pointer stays still.
      observer.observe(element,{attributes:true,attributeFilter:["title","aria-label"],subtree:true});
      if(shown&&tip){const value=label(element);if(!value){hide();return;}tip.textContent=value;position();}
    });
    observer.observe(element,{attributes:true,attributeFilter:["title","aria-label"],subtree:true});
  }
  function position() {
    if(!anchor?.isConnected||!tip||!desktop.matches||!anchor.getClientRects().length){hide();return;}
    const rect=anchor.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth){hide();return;}
    // Fixed-position portal avoids clipping by the narrow scrollable navigation rail.
    const width=tip.offsetWidth,height=tip.offsetHeight,pad=10,gap=8;
    let x=rect.left+(rect.width-width)/2,y=rect.bottom+gap;
    if(anchor.closest(".bottom-nav,#qvContextRail")&&rect.right+width+gap+pad<=innerWidth){
      x=rect.right+gap;y=rect.top+(rect.height-height)/2;
    }else if(y+height+pad>innerHeight){
      y=rect.top-height-gap;
    }
    x=Math.max(pad,Math.min(x,innerWidth-width-pad));
    y=Math.max(pad,Math.min(y,innerHeight-height-pad));
    tip.style.setProperty("left",x+"px","important");
    tip.style.setProperty("top",y+"px","important");
  }
  function dismiss() {
    clearTimeout(timer);timer=null;
    if(tip){tip.hidden=true;tip.textContent="";}
    shown=false;
  }
  function hide() {
    dismiss();anchor=null;restoreTitles();
  }
  function present(element,delay) {
    if(anchor===element)return;
    hide();
    anchor=element;
    suppressTitles(element);
    timer=setTimeout(()=>{
      if(anchor!==element||!desktop.matches||!element.isConnected){hide();return;}
      const value=label(element);
      if(!value){hide();return;}
      if(!tip){
        tip=document.createElement("div");
        tip.className="qv-desktop-tooltip";
        // The control's original accessible label is preserved, so avoid duplicate
        // speech for keyboard users. This visual hint does not trap or move focus.
        tip.setAttribute("role","tooltip");tip.setAttribute("aria-hidden","true");
      }
      const host=element.closest("dialog[open]")||document.body;
      if(tip.parentElement!==host)host.append(tip);
      tip.textContent=value;tip.hidden=false;shown=true;position();
    },delay);
  }
  document.addEventListener("pointerover",event=>{
    if(event.pointerType!=="mouse")return;
    const element=target(event.target);
    if(element)present(element,380);else if(anchor)hide();
  },true);
  document.addEventListener("pointerout",event=>{
    if(event.pointerType!=="mouse"||!anchor)return;
    if(!(event.relatedTarget instanceof Node)||!anchor.contains(event.relatedTarget))hide();
  },true);
  document.addEventListener("focusin",event=>{
    const element=target(event.target);
    if(element&&element.matches(":focus-visible"))present(element,230);else if(anchor&&element!==anchor)hide();
  },true);
  document.addEventListener("focusout",event=>{if(anchor&&anchor.contains(event.target))hide();},true);
  document.addEventListener("pointerdown",dismiss,true);
  document.addEventListener("keydown",event=>{if(event.key==="Escape")dismiss();},true);
  document.addEventListener("scroll",hide,true);
  document.addEventListener("visibilitychange",hide);
  document.addEventListener("close",hide,true);
  window.addEventListener("resize",hide,{passive:true});
  window.addEventListener("blur",hide);
  desktop.addEventListener?.("change",hide);
})();
