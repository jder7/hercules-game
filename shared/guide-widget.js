// Load the provider inside the opaque wrapper. Only the single prepared
// message crosses the one-use port. No chat text travels back to the reader.
(function(){
 'use strict';
 if(window.parent===window||window.origin!=='null'||!/^https?:$/.test(location.protocol))return;
 const ids=location.hash.slice(1);
 if(!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/.test(ids))return;
 let settled=false,timer;
 function report(kind){
  if(settled)return;
  settled=true;
  clearTimeout(timer);
  parent.postMessage('hercules.guide.'+kind,location.origin);
 }
 const failed=()=>report('blocked');
 window.addEventListener('error',event=>{
  if(event.error?.name==='SecurityError')failed();
 });
 window.addEventListener('unhandledrejection',event=>{
  if(event.reason?.name==='SecurityError')failed();
 });
 try{
  const {port1,port2}=new MessageChannel();
  port1.onmessage=event=>{
   port1.close();
   if(settled)return;
   const draft=event.data;
   if(typeof draft!=='string'||!draft.trim()||draft.length>512||/[\x00-\x1f]/.test(draft))return failed();
   connect(draft);
  };
  parent.postMessage('hercules.guide.draft',location.origin,[port2]);
 }catch{failed()}
 function connect(draft){
  const api=window.Tawk_API=window.Tawk_API||{};
  window.Tawk_LoadStart=new Date();
  let loaded=false,visible=false,attempted=false;
  function prepare(){
   if(settled||attempted||!loaded||!visible)return;
   attempted=true;
   document.querySelector('[role="status"]').hidden=true;
   const manual=()=>report('manual');
   try{
    // Do not overwrite text in an existing conversation. A maximized
    // window alone does not establish that the draft was accepted.
    if(api.isChatOngoing?.()!==false||typeof api.setChatInputMessage!=='function')return manual();
    timer=setTimeout(manual,2000);
    api.setChatInputMessage(draft,error=>report(error?'manual':'prefilled'));
   }catch{manual()}
  }
  api.onChatMaximized=()=>{visible=true;prepare()};
  api.onLoad=function(){
   if(loaded||settled)return;
   loaded=true;
   try{
    if(!visible&&!api.isChatMaximized?.())api.maximize();
    if(api.isChatMaximized?.())visible=true;
    prepare();
   }catch{failed()}
  };
  window.addEventListener('pagehide',()=>{
   settled=true;
   clearTimeout(timer);
   try{api.shutdown?.()}catch{}
  },{once:true});
  try{
   const s1=document.createElement('script'),s0=document.getElementsByTagName('script')[0];
   s1.async=true;
   s1.src='https://embed.tawk.to/'+ids;
   s1.charset='UTF-8';
   s1.setAttribute('crossorigin','*');
   s1.onerror=failed;
   s0.parentNode.insertBefore(s1,s0);
  }catch{failed()}
 }
})();
