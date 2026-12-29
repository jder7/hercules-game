'use strict';
// The only configurable input is a public address. Never evaluate pasted code.
function guideSource(raw){
 const value=typeof raw==='string'?raw.trim():'';
 return /^https:\/\/(?:embed\.tawk\.to\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+|tawk\.to\/chat\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/?(?:\?layout=modern)?)$/.test(value)?value:'';
}
function guideWidgetPath(raw){
 const address=guideSource(raw),prefix='https://embed.tawk.to/';
 return address.startsWith(prefix)?address.slice(prefix.length):'';
}
function guideChatURL(raw){
 const path=guideWidgetPath(raw);
 return path?'https://tawk.to/chat/'+path+'?layout=modern':guideSource(raw);
}
function guideFrameMarkup(raw,hosted=false){
 const url=guideChatURL(raw),widget=hosted&&guideWidgetPath(raw);
 if(!url)return '';
 // The local wrapper gets an opaque origin. Only the provider's separate
 // public chat page can use its own origin and storage.
 const src=widget?'shared/guide-widget.html#'+widget:url;
 const permissions=widget?'allow-forms allow-scripts allow-popups':'allow-forms allow-scripts allow-same-origin allow-popups';
 return '<iframe id="guideFrame" title="Chat with the Guide on tawk.to" referrerpolicy="no-referrer" '+
  'sandbox="'+permissions+'" src="'+src+'"></iframe>'+
  '<p class="guide-fallback">'+(widget?'<button id="guideDirect">Use direct chat here</button> · ':'Chat not loading? ')+
  '<a href="'+url+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Open in a new tab ↗</a></p>';
}

// A discovered symbol supplies the fixed part of a first message. The only
// editable text comes from the new question field in this panel.
const galleryGuide=(()=>{
 function reading(item){
  if(!guideRequested()||item?.kind!=='symbol')return;
  const {z,slot}=item,level=journey.levels[z],book=books[z]?.[0];
  if(!level?.found.includes(slot)||!clean(level.answers[slot]))return;
  const id=book?.ids[slot],entry=book?.guide?.[id];
  const sign=chapters[z]?.sign,title=book?.names?.[slot];
  if(!entry?.context||!entry.question||!book.artwork[id]||!sign||!title)return;
  return {sign,title,image:book.artwork[id],context:entry.context,question:entry.question,
          prefix:sign+' / '+title+' — '+entry.context+' '};
 }
 function open(item,back){
  const entry=reading(item);
  if(!entry)return;
  const url=guideSource(globalThis.herculesGuideURL);
  const hosted=!!guideWidgetPath(url)&&/^https?:$/.test(location.protocol);
  const start=hosted?'Open chat':'Copy & open chat';
  const notice=hosted?'Opening AI chat shares this symbol description and your question with tawk.to. Your journal stays here.':
   'Paste the copied message into the AI chat on tawk.to. Your journal stays here.';
  const chat=url?'<button class="primary" id="guideChat" aria-expanded="false" aria-controls="guideDock" aria-describedby="guidePrivacy">'+esc(start)+'</button>':'';
  openPanel('Ask the Guide','<article id="guidePanel" aria-labelledby="guideTitle"><div class="guide-reading">'+
   '<div class="guide-head"><img src="'+esc(entry.image)+'" alt="">'+
   '<div><div class="tiny">'+esc(entry.sign)+'</div><h2 id="guideTitle" tabindex="-1">'+esc(entry.title)+'</h2>'+
   '<p id="guideContext">'+esc(entry.context)+'</p></div></div>'+
   '<div id="guideCompose"><label for="guideQuestion">Your question</label>'+
   '<textarea id="guideQuestion" rows="3" autocomplete="off" placeholder="What would you like to ask?"></textarea>'+
   '<p id="guidePrivacy">'+(url?notice:'Chat is unavailable. You can still copy this question and its description.')+'</p></div>'+
   '<div id="guidePreview" hidden><label for="guideDraft">First message</label>'+
   '<textarea id="guideDraft" rows="5" readonly></textarea></div>'+
   '<div class="actions">'+chat+'<button id="guideCopy" class="pill">Copy message</button>'+
   '<button class="pill" id="guideReturn">'+left+'Back to gallery</button></div></div>'+
   '<div id="guideExchange"><p id="guideStatus" role="status" aria-live="polite"></p>'+
   '<div id="guideDock" hidden></div></div></article>',back);

  const question=$('guideQuestion'),preview=$('guidePreview'),draft=$('guideDraft'),
   compose=$('guideCompose'),description=$('guideContext'),copy=$('guideCopy'),
   status=$('guideStatus'),dock=$('guideDock'),button=url?$('guideChat'):null;
  let phase='edit',message='',generation=0,stopWatching;
  const current=token=>token===generation&&phase!=='disposed'&&guideRequested();
  question.maxLength=512-entry.prefix.length;
  question.value=entry.question;
  draft.value='';
  dock.hidden=preview.hidden=true;
  function text(){
   return question.value.replace(/[\s\u0000-\u001f\u007f]+/g,' ').trim();
  }
  function validate(){
   const value=text(),valid=!!value&&value.length<=question.maxLength;
   if(button)button.disabled=!valid;
   copy.disabled=!valid;
   return valid;
  }
  question.oninput=()=>{
   if(phase!=='edit')return;
   if(!button){
    generation++;
    draft.value=message=status.textContent='';
    preview.hidden=true;
   }
   validate();
  };
  copy.hidden=!!url;
  validate();
  function showMessage(){
   message=entry.prefix+text();
   draft.value=message;
   preview.hidden=false;
   compose.hidden=description.hidden=true;
   copy.hidden=false;
  }
  function reset(dispose=false){
   generation++;
   stopWatching?.();
   dock.replaceChildren();
   dock.hidden=true;
   status.textContent='';
   phase=dispose?'disposed':'edit';
   draft.value=message='';
   if(dispose){question.value='';return}
   preview.hidden=true;
   compose.hidden=description.hidden=false;
   copy.hidden=!!url;
   if(button){
    button.setAttribute('aria-expanded','false');
    button.textContent=start;
   }
   validate();
  }
  disposePanel=()=>reset(true);
  function selectDraft(){
   draft.focus();
   draft.select?.();
   status.textContent='Copy the selected message, then '+(dock.hidden?'open chat.':'paste it into chat and press Send.');
  }
  async function copyMessage(launch=false){
   if(!guideRequested()||phase==='disposed'||phase==='copying')return;
   const token=++generation;
   if(phase==='edit'){
    if(!validate())return;
    if(!button){
     draft.value=entry.prefix+text();
     preview.hidden=false;
     message=draft.value;
    }else showMessage();
   }
   const value=message;
   if(launch){
    phase='copying';
    button.disabled=copy.disabled=true;
   }
   let copied=false;
   try{await navigator.clipboard.writeText(value);copied=true}catch{}
   if(!current(token))return;
   if(launch){
    button.disabled=copy.disabled=false;
    if(copied){mount(false,true);return}
    phase='manual';
    button.textContent='Open chat';
   }
   if(!copied){
    selectDraft();
    if(!button)status.textContent='Use your device’s Copy command on the selected message.';
   }else status.textContent=!button?'Message copied.':dock.hidden?
    'Message copied. Open chat and paste it.':'Message copied. Paste it into chat, then press Send.';
  }
  function mount(useWidget,copied=false){
   if(!guideRequested()||phase==='disposed')return;
   generation++;
   stopWatching?.();
   phase='open';
   button.setAttribute('aria-expanded','true');
   button.textContent='Close chat';
   dock.innerHTML=guideFrameMarkup(url,useWidget);
   dock.hidden=false;
   const frame=$('guideFrame');
   const manual='Choose Copy message, paste it into chat and press Send.';
   status.textContent=useWidget?'Preparing your message…':copied?'Paste the copied message into chat, then press Send.':manual;
   if(useWidget){
    let active=true,shared=false;
    const direct=()=>{
     if(active&&frame.isConnected&&frame===$('guideFrame'))mount(false);
    };
    function receive(event){
     if(!active||!frame.isConnected||frame!==$('guideFrame')||event.origin!=='null'||
        !frame.contentWindow||event.source!==frame.contentWindow)return;
     if(!guideRequested()){reset();return}
     if(event.data==='hercules.guide.draft'&&!shared&&event.ports?.length===1){
      shared=true;
      const port=event.ports[0];
      try{port.postMessage(message)}catch{direct()}finally{port.close()}
     }else if(event.data==='hercules.guide.blocked')direct();
     else if(shared&&(event.data==='hercules.guide.prefilled'||event.data==='hercules.guide.manual')){
      status.textContent=event.data==='hercules.guide.prefilled'?
       'Check that your symbol is in the message, then press Send. If it’s missing, use Copy message.':manual;
      stopWatching();
     }
    }
    const timer=setTimeout(direct,10000);
    window.addEventListener('message',receive);
    frame.onerror=direct;
    stopWatching=()=>{
     active=false;
     clearTimeout(timer);
     window.removeEventListener('message',receive);
     frame.onerror=null;
     stopWatching=undefined;
    };
    click('guideDirect',()=>mount(false));
   }
   frame.focus({preventScroll:true});
   $('guideExchange').scrollIntoView({block:'nearest'});
  }
  click('guideCopy',()=>copyMessage());
  click('guideReturn',back);
  if(button)click('guideChat',()=>{
   if(!guideRequested()||phase==='disposed'||phase==='copying')return;
   if(phase==='open'){reset();question.focus();return}
   if(phase==='manual'){mount(false,true);return}
   if(!validate())return;
   if(!hosted)return copyMessage(true);
   showMessage();
   mount(true);
  });
  $('guideTitle').focus({preventScroll:true});
 }
 return {available:item=>Boolean(reading(item)),open};
})();
