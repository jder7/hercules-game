// The same document can be opened as a page or read by the offline reader.
// A chapter request returns public story content only. Never initialise a
// second reader or access a player's browser storage in that frame.
(() => {
 'use strict';
 const payload=JSON.parse(document.getElementById('labour').textContent);
 if(parent!==window && location.hash==='#chapter-data'){
  parent.postMessage({kind:'hercules.chapter',payload},'*');
  return;
 }
 window.entryLabour=payload;
 const stylesheet=name=>{
  const tag=document.createElement('link');
  tag.rel='stylesheet';tag.href='shared/'+name+'.css';document.head.append(tag);
 };
 stylesheet('fonts');
 const script=src=>new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  tag.src='shared/'+src+'.js';tag.onload=resolve;tag.onerror=reject;
  document.head.append(tag);
 });
 const tools=()=>{
  if(!/(?:^\?|&)debug=1(?:&|$)/.test(location.search))return;
  stylesheet('debug');
  return script('debug');
 };
 const guide=()=>{
  if(!guideRequested())return;
  // Only local files. Opening a conversation is a separate player action.
  stylesheet('guide');
  return Promise.allSettled([script('guide'),script('guide-config')]);
 };
 Promise.all([script('catalog'),guide()]).then(tools).then(()=>script('engine')).then(()=>window.startReader()).catch(()=>{
  (document.getElementById('boot')||document.getElementById('story')||document.body).textContent='Extract the whole game folder, then open index.html. The shared reader could not be loaded.';
 });
})();

// Keep the test switch in the current URL, independent of debug and saved games.
function guideRequested(){
 const values=new URL(location.href).searchParams.getAll('agent');
 return values.length===1&&values[0]==='1';
}
