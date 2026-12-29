'use strict';
document.body.innerHTML="\u003cheader>\u003cdiv class=\"logo\">\u003cdiv id=\"brand\">\u003c/div>\u003cdiv>\u003cb>HERCULES\u003c/b>\u003csmall>The twelve labours\u003c/small>\u003c/div>\u003c/div>\n\u003cnav aria-label=\"Journey\">\u003cbutton id=\"sky\" aria-label=\"Celestial wheel\">\u003c/button>\u003cbutton id=\"symbols\" aria-label=\"Symbols\">\u003c/button>\u003cbutton id=\"heavens\" aria-label=\"Celestial gallery\">\u003c/button>\u003cbutton id=\"book\" aria-label=\"Journal · Book of remembrance\">\u003c/button>\u003cbutton id=\"preferences\" aria-label=\"Reading preferences\">\u003cb aria-hidden=\"true\">Aa\u003c/b>\u003cspan>Reading\u003c/span>\u003c/button>\u003c/nav>\u003c/header>\n\u003cmain>\u003cfigure id=\"theatre\">\u003cdiv id=\"frame\">\u003cdiv id=\"painting\" role=\"img\">\u003c/div>\u003cdiv id=\"spark\">\u003c/div>\u003cdiv class=\"irisMask\" aria-hidden=\"true\">\u003cdiv id=\"iris\">\u003c/div>\u003c/div>\u003c/div>\u003cdiv id=\"under\">\u003c/div>\u003c/figure>\n\u003csection id=\"story\" tabindex=\"-1\" aria-live=\"polite\">\u003c/section>\u003c/main>\n\u003cfooter>\u003cbutton id=\"back\" class=\"flat\">\u003c/button>\u003cdiv id=\"steps\" role=\"status\" aria-atomic=\"true\">\u003c/div>\u003cbutton class=\"flat\" id=\"restart\">\u003c/button>\u003c/footer>\n\u003cdialog id=\"modal\" aria-labelledby=\"modalName\">\u003cdiv class=\"row spread\" id=\"bar\">\u003cbutton id=\"up\" class=\"flat\">\u003c/button>\u003cspan class=\"eyebrow\" id=\"modalName\">\u003c/span>\u003cbutton aria-label=\"Close\" class=\"close\" id=\"close\">×\u003c/button>\u003c/div>\u003cdiv id=\"contents\">\u003c/div>\u003c/dialog>\n";

// library.js
// The catalogue is a small, stable save index. It can validate a whole
// journey without downloading any unvisited chapter's story or artwork.
const books=catalog.map(c=>[{ids:c.ids},null]);
const chapters=catalog.map(c=>({
 ...c,
 pages:[{},...c.pairs.map((options,n)=>({
  symbol:c.ids[c.orders[n]],options:options.map(rays=>({rays}))
 })),{}],
 endings:c.links.map((link,n)=>({ray:n+1,link}))
}));
const loaded=i=>Boolean(chapters[i]?.scenes);
const fetching=new Map(),studying=new Map();
function registerLabour(i,payload){
 const {chapter:c,book,revision}=payload;
 if(!catalog[i]||revision!==catalog[i].revision||c.slug!==catalog[i].slug)
  throw Error('A different edition of this chapter was found.');
 if(loaded(i))return;
 c.scenes=c.pages.map((p,n)=>[p.title,p.stage,n,c.orders[n-1]??null,...(p.spark||[50,50]),p.story]);
 c.lessons=c.pages.map(p=>p.symbol?{
  q:p.question,a:p.options.map(o=>o.answer),replies:p.options.map(o=>o.reply),ask:p.reflection,...p.secret
 }:null);
 c.nextLabels=c.pages.map(p=>p.next);
 c.prompts=c.lessons.map(l=>l?[l.q,l.a]:null);
 chapters[i]=c;
 books[i]=[book,null];
}
function readLocal(i){
 // A local file cannot generally be fetched by another file. Load only
 // the JSON payload in an invisible frame and check the exact sender.
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');
  frame.hidden=true;frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
  function done(data){
   clearTimeout(timer);
   window.removeEventListener('message',onMessage);
   frame.remove();
   if(data)resolve(data);else reject(Error('Chapter file unavailable.'));
  }
  function onMessage(event){
   if(event.source===frame.contentWindow&&event.data?.kind==='hercules.chapter')done(event.data.payload);
  }
  const timer=setTimeout(()=>done(),12000);
  frame.onerror=()=>done();
  window.addEventListener('message',onMessage);
  frame.src=catalog[i].slug+'.html#chapter-data';
  document.body.append(frame);
 });
}
async function readHosted(i){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(catalog[i].slug+'.html',{signal:controller.signal});
  if(!response.ok)throw Error('Chapter unavailable.');
  const doc=new DOMParser().parseFromString(await response.text(),'text/html');
  return JSON.parse(doc.getElementById('labour').textContent);
 }finally{clearTimeout(timer)}
}
function getLabour(i){
 if(loaded(i))return Promise.resolve();
 if(!fetching.has(i)){
  const request=location.protocol==='file:'?readLocal(i):readHosted(i);
  fetching.set(i,request.then(payload=>registerLabour(i,payload)).finally(()=>fetching.delete(i)));
 }
 return fetching.get(i);
}
function needed(s){
 return s.levels.flatMap((level,i)=>!loaded(i)&&(i===s.active||level.furthest>0||level.bookmarks?.length)?[i]:[]);
}
function hydrateJourney(s){
 return Promise.all(needed(s).map(getLabour));
}
function registerStudy(slug,revision,raw,exhibit){
 const i=catalog.findIndex(item=>item.slug===slug&&item.revision===revision);
 if(i===-1||!loaded(i))return;
 books[i][0].raw=raw;books[i][1]=exhibit;
}
function getStudy(i){
 if(books[i][1])return Promise.resolve();
 if(!studying.has(i)){
  const request=new Promise((resolve,reject)=>{
   const tag=document.createElement('script');
   const fail=()=>reject(Error('Study file unavailable.'));
   const timer=setTimeout(fail,15000);
   tag.onload=()=>{clearTimeout(timer);tag.remove();if(books[i][1])resolve();else fail()};
   tag.onerror=()=>{clearTimeout(timer);tag.remove();fail()};
   tag.src='studies/'+catalog[i].slug+'.js';
   document.head.append(tag);
  });
  studying.set(i,request.finally(()=>studying.delete(i)));
 }
 return studying.get(i);
}


// common.js
const $=i=>document.getElementById(i), click=(i,f)=>$(i).onclick=f;
const esc=t=>String(t??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const signs=['M12 21C12 -2 -1 1 4 11M12 21C12 -2 25 1 20 11','M5 3q7 10 14 0M18 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0','M4 3q8 3 16 0M4 21q8-3 16 0M8 4v16m8 0V4','M21 5Q5 1 4 9a3 3 0 1 0 1-2M3 19q16 4 17-4a3 3 0 1 0-1 2','M9 15a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M8 13C-1 0 22 -2 16 12S24 20 21 17','M2 5q2-4 3 1v12M5 6q5-7 5 0v12M10 6q5-7 5 0v9q0 5 6 6m-10 0C23 17 24 3 15 11','M3 20h18M3 15h6c-9-13 15-13 6 0h6','M2 5q2-4 3 1v12M5 6q5-7 5 0v12M10 6q5-7 5 0v10q0 5 7 1m-4-1 4 1-1 4','M4 20 20 4M10 4h10v10M4 10l10 10','M1 5q4-5 5 1l2 14q4-28 6-7c8-12 12 9 2 6q-2-1-2-6','M2 10l4-4 4 4 4-4 4 4 4-4M2 18l4-4 4 4 4-4 4 4 4-4','M5 2q9 10 0 20M19 2q-9 10 0 20M3 12h18'];

// A Department describes the method used on one path. A sign has its own correspondences.
function lensLabel(sign,ray){return sign+' viewed through the Department '+roman[ray-1]+' lens'}
function solutionLine(ending){
 return 'You used the energy of Department '+roman[ending.ray-1]+' to '+ending.solution+'.';
}


// sound.js
// The listener opts in each time. No resource is fetched before the gesture.
const meditationSound=(()=>{
 let active=null;
 function stop(){
  const item=active;
  active=null;
  if(!item)return;
  const {track,notify}=item;
  track.onerror=track.onpause=null;
  if(item.fade!=null)cancelAnimationFrame(item.fade);
  track.pause();
  track.removeAttribute('src');
  track.load();
  notify(false,false);
 }
 function set(on,notify){
  stop();
  if(!on){notify(false,false);return}
  if(typeof Audio!=='function'||document.hidden){notify(false,true);return}
  const track=new Audio();
  const item=active={track,notify};
  const failed=()=>{
   if(item!==active)return;
   item.notify=()=>{};
   stop();
   notify(false,true);
  };
  track.onerror=failed;
  track.onpause=()=>{if(item===active)stop()};
  track.loop=true;
  const canFade=typeof requestAnimationFrame==='function';
  const volume=.72;
  try{
   track.volume=canFade?0:volume;
   track.src='assets/still-water.mp3';
   // Keep play() on the click or key event for mobile browser playback rules.
   Promise.resolve(track.play()).then(()=>{
    if(item!==active)return;
    notify(true,false);
    if(!canFade)return;
    const began=performance.now();
    function fade(time){
     if(item!==active)return;
     const t=Math.max(0,Math.min(1,(time-began)/1100));
     track.volume=volume*t*t*(3-2*t);
     item.fade=t<1?requestAnimationFrame(fade):null;
    }
    item.fade=requestAnimationFrame(fade);
   }).catch(failed);
  }catch{failed()}
 }
 window.addEventListener('pagehide',stop);
 document.addEventListener?.('visibilitychange',()=>{if(document.hidden)stop()});
 return {set,stop};
})();


// dom.js
const svg=(p,w=22)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const path=(p,w)=>svg('<path d="'+p+'"/>',w);
const arrow=path('M4 12h16m-6-6 6 6-6 6',18),left=path('M20 12H4m6-6-6 6 6 6',18);
const wheelIcon=svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>');
$('brand').innerHTML='<div class="sigil">'+svg('<circle cx="12" cy="12" r="10.5" stroke-width=".45"/><path d="M12 0 14 9 23 12 14 15 12 24 10 15 1 12 10 9Z M4 4 20 20M4 20 20 4" stroke-width=".6"/><path d="M12 5 13 11 19 12 13 13 12 19 11 13 5 12 11 11Z" fill="currentColor" stroke="none"/>',43)+'</div>';
$('sky').innerHTML=wheelIcon+'<span>Wheel</span>';
$('heavens').innerHTML=svg('<circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5M4 4l4 4m8 8 4 4M4 20l4-4m8-8 4-4"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="1 3"/>')+'<span>Gallery</span>';
$('book').innerHTML=path('M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15')+'<span>Journal</span>';
$('restart').innerHTML=path('M4 4v6h6M4 10a8 8 0 1 1 2 8',17)+'Replay';
const modal=$('modal'),contents=$('contents');
let disposePanel;
function releasePanel(){
 meditationSound.stop();
 const dispose=disposePanel;
 disposePanel=undefined;
 dispose?.();
}
function shut(){releasePanel();modal.close();contents.replaceChildren()}
function openPanel(name,html,up,wide=false){
 releasePanel();

 $('modalName').textContent=name;modal.classList.toggle('wide',wide);$('up').innerHTML=left+(up?'Back':'Story');click('up',up||shut);contents.innerHTML=html;
 // Immersive views keep their own palette. The Book and the wheels use paper.
 const immersive=wide||!!contents.querySelector?.('#constellation,#stillness,#guidePanel,.finalReturn');
 modal.classList.toggle('paper',!immersive);
 if(!modal.open)modal.showModal();modal.scrollTop=0;$('close').focus({preventScroll:true})
}
modal.oncancel=()=>{releasePanel();contents.replaceChildren()};click('close',shut);modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)shut()}};
const light=path('M12 1 14 10 23 12 14 14 12 23 10 14 1 12 10 10Z M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',24);
const lock=svg('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',18);


// paths.js
// Pure chapter logic shared by the reader and analysis graph.
// Only answer indices enter this calculation. Written reflections stay private.
function variantFor(c,n,choices){
 const rule=c.pages[n].branch;
 return rule?.variants[choices[rule.from]] || null;
}
function questionAt(c,n,choices){
 return variantFor(c,n,choices)?.question || c.pages[n].question;
}
// Exact ties use the first ray of this sign. Equal distances favour the lower number.
function compareDepartmentRays(a,b,reference){
 return Math.abs(a-reference)-Math.abs(b-reference)||a-b;
}
function outcome(c,choices){
 const rows=c.endings.map(e=>({ending:e,points:0,capacity:0,paired:false,hits:[]}));
 const unanswered=[];
 for(let n=1;n<c.pages.length-1;n++){
  const opts=c.pages[n].options, selected=opts[choices[n]];
  if(!selected)unanswered.push(n);
  for(const row of rows){
   const ray=row.ending.ray;
   const points=o=>o.rays[0]===ray?2:o.rays[1]===ray?1:0;
   row.capacity+=Math.max(...opts.map(points));
   if(selected&&points(selected)){
    row.points+=points(selected);
    row.hits.push({n,points:points(selected),answer:selected.answer,motive:selected.motives?.[selected.rays.indexOf(ray)]});
   }
  }
 }
 for(const row of rows){
  row.paired=row.ending.link.every(([n,k])=>choices[n]===k);
  if(row.paired)row.points+=2;
  row.capacity+=2;
  row.strength=row.points/row.capacity;
  row.recent=row.hits.at(-1)?.n||0;
  row.primary=row.hits.filter(h=>h.points===2).length;
 }
 rows.sort((a,b)=>b.points*a.capacity-a.points*b.capacity||
   compareDepartmentRays(a.ending.ray,b.ending.ray,c.rays[0]));
 return {unanswered,rows,winner:unanswered.length?null:rows[0]};
}
function echoHits(row){
 const hits=row.paired?row.hits.filter(h=>row.ending.link.some(([n])=>n===h.n)):
  row.hits.slice().sort((a,b)=>b.points-a.points||a.n-b.n).slice(0,2).sort((a,b)=>a.n-b.n);
 return hits;
}
function echoes(row){
 return echoHits(row).map(h=>h.motive+' · “'+h.answer+'”').join('   /   ');
}

function narrative(c,n,choices){
 const passage=c.pages[n].story.slice();
 const branch=variantFor(c,n,choices);
 if(branch)passage.splice(c.pages[n].branch.after||0,0,branch.lead);
 return passage;
}

// The two author views use the same attainable sample paths.
function sampleChoices(c,e){
 const path={};
 c.pages.slice(1,-1).forEach((p,i)=>{
  const a=p.options.findIndex(o=>o.rays[0]===e.ray);
  const b=p.options.findIndex(o=>o.rays[1]===e.ray);
  path[i+1]=a>=0?a:b>=0?b:i%3;
 });
 e.link.forEach(([n,k])=>path[n]=k);
 return path;
}


// journey.js
const dayKey=i=>i?'day'+(i+1):'day';
const noteQ={wheel:'What have I learned so far?'};
zodiac.forEach(([sign,,,,,prompt],i)=>{
 noteQ[sign.toLowerCase()]=chapters[i]?.wheel||prompt;
 if(chapters[i]) noteQ[dayKey(i)]=chapters[i].daily;
});
const key='hercules.journey.v6';
let chapter;
let stages,scenes,lessons,prompts,nextLabels,orders,lib,exhibit,state,journey,persist=true;
function use(i){
 journey.active=i;
 state=journey.levels[i];state.active=i;
 ({stages,scenes,lessons,prompts,nextLabels,orders}=chapters[i]);
 [lib,exhibit]=books[i];
 chapter=chapters[i];
 document.body.className=chapter.slug
}
const findScene=i=>scenes.findIndex(a=>a[3]===i);
const questionFor=i=>lessons[findScene(i)].ask;
const questionUsed=i=>state.original?.includes(i)?lib.questions[lib.ids[i]]:state.prior?.includes(i)?chapter.legacyPrompts?.[findScene(i)-1]:questionFor(i);
const newState=()=>({
 version:2,telling:4,revisit:false,active:0,page:0,furthest:0,
 found:[],original:[],prior:[],answers:{},drafts:{},notes:{},choices:{},
 order:[],chain:[],legacy:{},unlockedRays:[],lastRay:null,lastChoices:{}
});

// A row maps screen position to the authored option index. The story, links,
// replies and scoring code always use the author's original indices.
const displayRows=['012','120','201','021','210','102'];
function shuffleRows(rows){
 const pool=rows.slice();
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 return pool;
}
function freshDisplayOrders(count,previous=[]){
 const rows=[];
 while(rows.length<count){
  const size=Math.min(count-rows.length,6);
  let pool=displayRows;
  if(size<6){
   // Each group of three is a rotation through every position. Sample
   // from one group first so partial blocks are also balanced to within one.
   const a=shuffleRows(displayRows.slice(0,3)),b=shuffleRows(displayRows.slice(3));
   pool=(Math.random()<.5?a.concat(b):b.concat(a)).slice(0,size);
  }
  rows.push(...shuffleRows(pool));
 }
 // Even a short replay should have a fresh arrangement.
 if(rows.every((row,i)=>row===previous[i]))return rows.map(row=>row.slice(1)+row[0]);
 return rows;
}
function answerOrder(level,n,committed=false){
 const rows=committed?level.lastDisplayOrders:level.displayOrders;
 return Array.from(rows?.[n-1]??'012',Number);
}
function restoreDisplayOrders(saved,level,count){
 function read(rows){
  if(!Array.isArray(rows)||rows.length!==count||Array.from(rows).some(row=>!displayRows.includes(row)))
   throw Error('Invalid answer order');
  return rows.slice();
 }
 if(saved?.displayOrders===undefined){
  // Editions without a saved shuffle always showed ABC. Preserve the
  // actual positions of their recorded choices and shuffle only open scenes.
  const fresh=freshDisplayOrders(count-Object.keys(level.choices).length);
  let i=0;
  level.displayOrders=Array.from({length:count},(_,j)=>level.choices[j+1]===undefined?fresh[i++]:'012');
 }else level.displayOrders=read(saved.displayOrders);
 if(saved?.lastDisplayOrders!==undefined){
  level.lastDisplayOrders=read(saved.lastDisplayOrders);
 }else if(Object.keys(level.lastChoices).length){
  level.lastDisplayOrders=saved?.displayOrders?level.displayOrders.slice():Array(count).fill('012');
 }
}

// Only the return commits a route. Replaying a labour or changing an earlier
// answer leaves this independent snapshot available to the final revelation.
function rememberReturn(row){
 if(!row||state.page!==chapter.pages.length-1)return;
 const ray=row.ending.ray;
 if(!state.unlockedRays.includes(ray))state.unlockedRays.push(ray);
 state.lastRay=ray;
 state.lastChoices={...state.choices};
 state.lastDisplayOrders=state.displayOrders.slice();
}

// Gallery slots index reflections, while scene numbers index choices. Track both
// orders independently. Changing wording or adding a later chapter is safe.
const saveLayout=chapters.map((c,i)=>({
 sign:c.sign,
 gallery:books[i][0].ids,
 scenes:c.pages.slice(1,-1).map(p=>p.symbol),
 options:c.pages.slice(1,-1).map(p=>p.options.map(o=>o.rays))
}));
function matchesLayout(stored,i){
 const expected=saveLayout[i];
 return stored&&Object.keys(expected).every(k=>JSON.stringify(stored[k])===JSON.stringify(expected[k]));
}

const clean=t=>typeof t==='string'?t.replace(/[\u200B-\u200F\u2060\uFEFF]/g,'').trim():'';
function validateChoices(choices,found,c){
 if(!choices||typeof choices!=='object'||Array.isArray(choices))throw Error('Invalid choices');
 for(const [n,k] of Object.entries(choices)){
  if(String(Number(n))!==n||!c.pages[n]?.options||!found.includes(c.orders[n-1])||
     !Number.isInteger(k)||!c.pages[n].options[k])throw Error('Invalid choice');
 }
}
function restoreReturn(saved,t,c){
 const returned=t.furthest===c.pages.length-1;
 if(saved.unlockedRays!==undefined){
  if(!Array.isArray(saved.unlockedRays)||saved.unlockedRays.some(r=>!returned||!Number.isInteger(r)||r<1||r>7))throw Error('Invalid ending history');
  t.unlockedRays=[...new Set(saved.unlockedRays)];
 }
 const snapshot=saved.lastChoices===undefined?{}:saved.lastChoices;
 validateChoices(snapshot,t.found,c);
 if(saved.lastRay!=null){
  if(!t.unlockedRays.includes(saved.lastRay))throw Error('Invalid last Ray');
  // An older save can have a discovered painting without its original answers.
  if(Object.keys(snapshot).length&&outcome(c,snapshot).winner?.ending.ray!==saved.lastRay)
   throw Error('Inconsistent return choices');
  t.lastRay=saved.lastRay;
  t.lastChoices={...snapshot};
  return;
 }
 if(Object.keys(snapshot).length)throw Error('Missing last Ray');
 if(!returned)return;
 // Legacy journeys stored either the current choices alone or an ordered
 // shelf of discoveries. Never promote an unearned replay to a new result.
 const ray=outcome(c,t.choices).winner?.ending.ray;
 if(ray&&saved.unlockedRays===undefined)t.unlockedRays.push(ray);
 if(t.unlockedRays.includes(ray)){
  t.lastRay=ray;
  t.lastChoices={...t.choices};
 }else{
  t.lastRay=t.unlockedRays.at(-1)??null;
 }
}
function validate(s,idx){
 const {pages,orders}=chapters[idx],findScene=i=>orders.indexOf(i)+1;

 if(!s||s.version!==2||!Number.isInteger(s.page)||!Number.isInteger(s.furthest)||s.page<0||s.page>s.furthest||s.furthest>=pages.length||!Number.isInteger(s.active))throw Error('Invalid journey');
 if(!Array.isArray(s.found)||s.found.some(i=>!orders.includes(i)||findScene(i)>s.furthest))throw Error('Invalid discoveries');
 if(s.telling!==undefined&&![1,2,3,4].includes(s.telling))throw Error('Unknown story version');
 if(s.telling===4){
  for(const field of ['answers','drafts','notes']){
   if(!s[field]||typeof s[field]!=='object'||Array.isArray(s[field]))throw Error('Invalid '+field);
  }
  for(const field of ['answers','drafts']){
   for(const [slot,text] of Object.entries(s[field])){
    if(!s.found.includes(Number(slot))||String(Number(slot))!==slot||typeof text!=='string')throw Error('Invalid reflection');
   }
  }
  validateChoices(s.choices,s.found,chapters[idx]);
 }
 const t=newState();t.page=s.page;t.furthest=s.furthest;
 t.found=orders.filter(i=>s.found.includes(i)&&findScene(i)<=t.furthest);
 t.original=t.found.filter(i=>clean(s.answers[i])&&(![3,4].includes(s.telling)||s.original?.includes(i)));
 t.prior=t.found.filter(i=>!t.original.includes(i)&&clean(s.answers[i])&&(s.telling===3||s.telling===4&&s.prior?.includes(i)));
 for(const i of t.found){if(clean(s.answers[i]))t.answers[i]=clean(s.answers[i]);if(typeof s.drafts[i]==='string')t.drafts[i]=s.drafts[i]}
 for(const k of Object.keys(noteQ))if(typeof s.notes[k]==='string')t.notes[k]=s.notes[k];
 for(const [k,v] of Object.entries(s.legacy||{}))if(typeof v==='string'&&k.length<80&&Object.hasOwn(s.legacy,k))t.legacy[k]=v;
 if(s.telling===4)t.choices={...s.choices};
 for(const k of ['order','chain'])t[k]=[...new Set((s[k]||[]).filter(n=>Number.isInteger(n)&&n>=0&&n<3))];
 t.revisit=s.telling===4&&s.revisit===true&&t.choices[t.page]!==undefined;
 restoreReturn(s,t,chapters[idx]);
 if(Array.isArray(s.bookmarks)){
  // At restore time chapter text may still be unloaded. Check against the save index.
  const allowed=new Set();
  for(let n=0;n<=Math.min(t.furthest,orders.length);n++){
   allowed.add('p'+n);
   if(n>1)for(let k=0;k<3;k++)allowed.add('p'+n+'-'+k);
   if(n&&t.found.includes(orders[n-1]))allowed.add('r'+n);
  }
  t.unlockedRays.forEach((_,n)=>allowed.add('e'+n));
  const marks=[...new Set(s.bookmarks.filter(k=>allowed.has(k)))];
  if(marks.length)t.bookmarks=marks;
 }
 t.active=idx;
 return t
}
const countLevel=(i,j=journey)=>chapters[i].orders.filter(k=>j.levels[i].found.includes(k)&&clean(j.levels[i].answers[k])).length;
const target=i=>Math.ceil(chapters[i].orders.length/2);
// Saves from the one-labour and two-labour editions use the same local fields.
function restore(raw){
 if(!raw||![2,5,6].includes(raw.version)||!Number.isInteger(raw.active)) throw Error('Unknown save');
 const list=raw.version===2?[raw]:raw.levels;
 if(!Array.isArray(list)||!list.length||list.length>chapters.length) throw Error('Invalid chapters');
 // Standalone v2 saves may point at the next gate even though they contain
 // only the first chapter. Multi-chapter saves must select an existing level.
 if(raw.active<0||raw.active>=(raw.version===2?2:list.length))throw Error('Invalid active chapter');
 if(raw.layout!==undefined&&(!Array.isArray(raw.layout)||raw.layout.length!==list.length||
    !raw.layout.every(matchesLayout)||list.some((level,i)=>level?.active!==i)))throw Error('Different chapter layout');
 const result={version:6,levels:[],active:0,layout:saveLayout};
 const notes={};
 let open=true;
 for(const [i,c] of chapters.entries()){
  const st=i<list.length?validate(list[i],i):newState();
  restoreDisplayOrders(list[i],st,c.orders.length);
  // Notes are shared across levels, including the preview of the next gate.
  // Reject inconsistent progress instead of silently discarding it.
  if(!open&&(st.bookmarks?.length||st.furthest||st.found.length||Object.keys(st.legacy).length||
      (raw.version!==2&&raw.active===i)))throw Error('Progress behind a locked gate');
  st.active=i;
  Object.assign(notes,st.notes);
  st.notes=notes;
  result.levels.push(st);
  if(open&&raw.active===i) result.active=i;
  open=open&&countLevel(i,result)>=target(i);
 }
 return result;
}
journey=restore(newState());
let autosaveBlocked='',previousAutosave;
try{
 previousAutosave=localStorage.getItem(key)??null;
 const raw=previousAutosave||localStorage.getItem('hercules.journey.v5')||localStorage.getItem('hercules.journey.v2');
 if(raw)journey=restore(JSON.parse(raw));
 else {
  const first=localStorage.getItem('hercules.aries.v1');
  if(first){
   const old=JSON.parse(first);
   if(old?.notes)journey.levels[0].legacy=old.notes;
  }
 }
}catch{
 // Keep the original bytes intact. The journal can still export this session.
 autosaveBlocked='The previous journey could not be opened.';persist=false;
}
use(journey.active);
// Only an explicitly confirmed import may replace a different stored journey.
function allowSaveAfterImport(){autosaveBlocked='';previousAutosave=undefined}
function save(){
 if(!autosaveBlocked){
  try{
   // A second tab or a page resumed from browser history can hold an older
   // journey. Do not silently overwrite progress made on another page.
   const current=localStorage.getItem(key)??null;
   if(previousAutosave!==undefined&&current!==previousAutosave){
    autosaveBlocked='The saved journey changed in another page. Reload to resume that journey.';
    persist=false;
   }else{
    const data=JSON.stringify(journey);
    if(current!==data)localStorage.setItem(key,data);
    previousAutosave=data;
    persist=true;
   }
  }catch{persist=false}
 }
 if($('warning'))$('warning').textContent=autosaveBlocked?
   autosaveBlocked+' Autosave is paused to protect it. Save this journey from the journal before closing. Loading a valid journey resumes autosave.':
   persist?'':'Storage unavailable. Save a journey file in your journal before closing.';
}
const held=i=>state.found.includes(i)&&!!clean(state.answers[i]);
const count=()=>orders.filter(held).length;
const scores=()=>zodiac.map((_,i)=>i<chapters.length?Math.floor(100*countLevel(i)/chapters[i].orders.length):0);
const canOpen=(i,progress=scores())=>i===0||i>0&&i<12&&progress.slice(0,i).every(n=>n>=50);
const complete=(p=scores())=>p.length===12&&p.every(n=>n===100);
const pct=()=>scores()[state.active];
const signName=()=>zodiac[state.active][0],qualityName=()=>zodiac[state.active][1],following=()=>zodiac[state.active+1]?.[0]||"The final return",unlocked=()=>canOpen(state.active+1);
const missing=()=>Math.max(0,target(state.active)-count());
const progressText=()=>count()===orders.length?'All '+orders.length+' symbols collected. '+qualityName()+' is complete.':count()+' of '+orders.length+' symbols collected.'+(!chapter.finalGate&&count()===target(state.active)?' '+following()+' is open on the celestial wheel.':'');
const groupName=i=>chapter.groups[chapter.groupIndex[i]];
const gateStatus=()=>chapter.finalGate?(complete()?'All twelve qualities complete':'The last Gate'):
 following()+(unlocked()?' is open':' opens at '+target(state.active)+' of '+orders.length);
const isPreview=i=>i===chapters.length&&i<zodiac.length;


// portable.js
// Download personal writing and progress without publishing the answer key.
// Opaque IDs are stable across text edits. They do not encrypt private notes.
function portableJourney(s){
 const levels=s.levels.map((level,i)=>{
  const {unlockedRays,lastRay,...progress}=level;
  const {edition,works}=catalog[i];
  return {...progress,edition,album:unlockedRays.map(n=>works[n-1]),
          returnWork:lastRay==null?null:works[lastRay-1]};
 });
 return {version:7,active:s.active,levels};
}
function restorePortable(raw){
 if(raw?.version!==7)return restore(raw);
 if(!Array.isArray(raw.levels)||!raw.levels.length||raw.levels.length>catalog.length)
  throw Error('Invalid chapters');
 const levels=raw.levels.map((level,i)=>{
  const {edition,album,returnWork,...progress}=level;
  const index=catalog[i];
  if(edition!==index.edition||!Array.isArray(album))throw Error('Different chapter layout');
  function decode(id){
   const value=index.works.indexOf(id);
   if(value<0)throw Error('Unknown painting');
   return value+1;
  }
  return {...progress,unlockedRays:album.map(decode),lastRay:returnWork==null?null:decode(returnWork)};
 });
 return restore({active:raw.active,levels,version:6,layout:saveLayout.slice(0,levels.length)});
}


// reader.js
// Device-only presentation settings. A journey import never changes the reader's type.
const readingKey='hercules.reading.v1';
const settingGroups=[
 ['size','Font size',['Small','Original','Large','Largest']],
 ['spacing','Line spacing',['Close','Original','Open','Wide']],
 ['paper','Paper brightness',['Dim','Original','Bright']]
];
const prefs={};
function usePreferences(input){
 for(const [key,,labels] of settingGroups){
  const v=input?.[key];
  prefs[key]=Number.isInteger(v)&&v>=0&&v<labels.length?v:1;
  document.body.setAttribute('data-'+key,String(prefs[key]));
 }
}
function readingPanel(){
 const controls=settingGroups.map(([key,title,labels])=>
  '<fieldset><legend>'+title+'</legend><div>'+labels.map((label,i)=>
   '<button type="button" id="pref-'+key+i+'">'+label+'</button>').join('')+'</div></fieldset>').join('');
 openPanel('Reading','<section class="readerOptions"><h2>Reading preferences</h2>'+
  '<p id="typeSample">Along the road the light touches the rim of a wheel. In the silence, a bird begins to sing.</p>'+
  controls+'<div class="actions"><button class="pill" id="prefReset">Restore defaults</button>'+
  '<button class="primary" id="prefDone">Done</button></div><p class="small" role="status" id="prefStatus"></p></section>');
 function refresh(){
  for(const [key,,labels] of settingGroups)labels.forEach((label,i)=>{
   const el=$('pref-'+key+i);
   el.setAttribute('aria-pressed',String(prefs[key]===i));
   el.onclick=()=>change({...prefs,[key]:i});
  });
 }
 function change(next){
  usePreferences(next);refresh();
  try{
   localStorage.setItem(readingKey,JSON.stringify(prefs));
   $('prefStatus').textContent='Saved on this device.';
  }catch{$('prefStatus').textContent='Storage unavailable. Settings apply to this session.'}
 }
 refresh();
 click('prefReset',()=>change(null));click('prefDone',shut);
}
let savedPrefs;
try{savedPrefs=JSON.parse(localStorage.getItem(readingKey))}catch{}
usePreferences(savedPrefs);
click('preferences',readingPanel);

// A brief quotation from an already reached scene. Never read notes or free-form input.
const visitKey='hercules.lastVisit.v1',reminderDelay=72*60*60*1000;
function visitTime(){
 try{return Number(window.localStorage.getItem(visitKey))||0}catch{return 0}
}
function recordVisit(){
 if(!persist||autosaveBlocked)return;
 try{window.localStorage.setItem(visitKey,String(Date.now()))}catch{}
}
function resumeReading(){
 const last=visitTime();
 recordVisit();
 if(!last||Date.now()-last<reminderDelay||!persist||!state.page||modal.open||busy)return;
 const page=state.page,atReturn=page===chapter.pages.length-1;
 const earlier=page-1;
 const lines=narrative(chapter,earlier,state.choices);
 const excerpt=lines.slice(-2).join(' ').length<=280?lines.slice(-2).join(' '):lines.at(-1);
 const quote=excerpt.length<=310?excerpt:excerpt.slice(0,305).replace(/\s+\S*$/,'')+'…';
 const title=atReturn?'The return':chapter.pages[page].title;
 openPanel('Welcome back','<article class="returnNote"><div class="eyebrow">Gate '+roman[state.active]+
  ' · '+esc(chapter.sign)+'</div><h2>Where you left off</h2><p class="tiny">From '+esc(chapter.pages[earlier].title)+
  '</p><blockquote>'+esc(quote)+'</blockquote><div class="actions">'+button('resumeStory','Continue · '+title)+
  '<button class="pill" id="resumeHistory">Story so far</button></div></article>');
 click('resumeStory',shut);click('resumeHistory',()=>storySoFar(state.active));
}
function trackReading(resuming){
 if(resuming)resumeReading();else recordVisit();
 // A backgrounded tab can return without a page reload.
 document.addEventListener?.('visibilitychange',()=>{
  if(document.hidden)recordVisit();else if(!busy&&!modal.open)resumeReading();
 });
 window.addEventListener('pagehide',recordVisit);
}


// bookmarks.js
// Store references, never copies of prose, scores or player notes.
// A passage retains the variant that was showing when it was marked.
const ribbon=path('M6 3H18V21L12 16L6 21Z',17);
function passageKey(c,s,n){
 const from=c.pages[n].branch?.from;
 return 'p'+n+(from!=null&&s.choices[from]!=null?'-'+s.choices[from]:'');
}
function markButton(id){
 return '<button class="markPage" id="'+id+'"></button>';
}
function paintMark(node,s,key){
 const on=!!s.bookmarks?.includes(key);
 const label={p:'passage',r:'revelation',e:'return'}[key[0]];
 node.setAttribute('aria-pressed',String(on));
 node.innerHTML=ribbon+(on?'Saved ':'Bookmark ')+label;
 node.setAttribute('aria-label',(on?'Remove bookmark for ':'Bookmark ')+label);
}
function changeMark(s,key){
 const list=s.bookmarks||[];
 if(list.includes(key))list.splice(list.indexOf(key),1);
 else list.push(key);
 if(list.length)s.bookmarks=list;else delete s.bookmarks;
 save();
 // Keep the underlying page button in sync when the Book is open.
 if(s===state){
  if($('storyMark')&&key===currentMark())paintMark($('storyMark'),s,key);
 }
}
function bindMark(id,s,key){
 const node=$(id);
 paintMark(node,s,key);
 node.onclick=()=>{changeMark(s,key);paintMark(node,s,key)};
}
function currentMark(){
 const n=state.page;
 if(n===chapter.pages.length-1){
  const ending=earnedResult(chapter,state)?.ending;
  return ending?'e'+state.unlockedRays.indexOf(ending.ray):null;
 }
 return !reviewing&&state.choices[n]!=null?'r'+n:passageKey(chapter,state,n);
}
function markedText(c,s,key){
 const [n,variant]=key.slice(1).split('-').map(Number);
 if(key[0]==='e'){
  const e=c.endings.find(e=>e.ray===s.unlockedRays[n]);
  return ['Return','Return '+(n+1),[e.revelation]];
 }
 const p=c.pages[n];
 if(key[0]==='r')return ['Revelation',p.secret.title,[p.secret.note,p.secret.deeper].filter(Boolean)];
 const choices=p.branch&&variant!==undefined?{[p.branch.from]:variant}:{};
 return ['Passage',p.title,narrative(c,n,choices)];
}
function bookmarkShelf(){
 const marks=journey.levels.flatMap((s,i)=>(s.bookmarks||[]).map(key=>{
  const c=chapters[i], [label,title,lines]=markedText(c,s,key);
  return {s,key,label:c.sign+' · '+label,title,lines};
 }));
 const list=marks.map(({label,title,lines},i)=>
  '<button class="savedLeaf" id="leaf'+i+'"><span class="tiny">'+esc(label)+'</span><strong>'+
  esc(title)+'</strong><span class="excerpt">'+esc(lines[0])+'</span></button>').join('');
 openPanel('Bookmarks','<section class="keptPage"><h2>Bookmarks</h2>'+
  (list||'<p class="paperText">Choose Bookmark beneath a passage or revelation to keep it here. Your place in the story stays the same.</p>')+'</section>',journal);
 marks.forEach(({s,key,label,title,lines},i)=>click('leaf'+i,()=>{
  openPanel('Bookmarks','<article class="keptPage"><div class="eyebrow">'+esc(label)+'</div><h2>'+esc(title)+'</h2>'+
   paragraphs(lines)+'<div class="actions"><button id="unmark" class="pill">Remove bookmark</button>'+
   '<button class="primary" id="closeLeaf">Return to my place</button></div></article>',bookmarkShelf);
  click('unmark',()=>{changeMark(s,key);bookmarkShelf()});
  click('closeLeaf',shut);
 }));
}


// art.js
// The map and game share the same crop and registration of full images or quarter sheets.
function artPosition(art) {
 const t=art.tile;
 if(t==null)return {size:'cover',position:'center'};
 return {size:'202% 202%',position:(t%2?'100%':'0%')+' '+(t>=2?'100%':'0%')};
}
function paint(element,art){
 const crop=artPosition(art);
 element.style.backgroundImage='url("'+artFiles[art.file]+'")';
 element.style.backgroundSize=crop.size;
 element.style.backgroundPosition=crop.position;
 element.setAttribute('aria-label',art.alt);
}


// return.js
function showReturn(row){
 const act=$('action');
 if(!row){
  const n=outcome(chapter,state.choices).unanswered[0];
  act.innerHTML='<div class="tiny">An open question</div><p>To discover this ending, return to “'+esc(scenes[n][0])+'”. Your symbols and reflections will stay with you.</p>'+button('recover','Return to the question');
  click('recover',()=>go(n));return;
 }
 rememberReturn(row);
 const remaining=orders.length-count();
 const toSky=chapter.finalGate?!remaining:unlocked();
 const onward=conclusionReady()||unlocked();
 act.innerHTML=onward?'':button('next',toSky?'Open the celestial wheel':'Find a missing symbol');
 if(!onward)click('next',()=>toSky?celestial():nextMissing());
 $('extra').innerHTML='<button class="stepbtn" id="remain">'+(pct()===100?'View my symbols':'Review '+signName())+'</button> · <button class="stepbtn" id="seenEndings">My paintings</button>';
 $('extra').insertAdjacentHTML('beforeend',' · <button class="stepbtn" id="pauseEnding">Contemplate</button>');
 click('pauseEnding',()=>contemplateEnding(state.active,row.ending.ray));
 if(conclusionReady()){
  act.insertAdjacentHTML('beforeend',button('finalRead','Open your gift'));
  click('finalRead',()=>openConclusion());
 }else if(unlocked()){
  act.insertAdjacentHTML('beforeend',button('enterGate',(isPreview(state.active+1)?'Preview ':'Enter ')+following()));
  click('enterGate',()=>jump(state.active+1));
 }
 click('remain',()=>quality());click('seenEndings',()=>endingShelf());
}


// ornaments.js
// One gilt rule, engraved from the centre out. Each pair is a half-seal and a flourish.
const gateEngravings={
 aries:[ // Coiled horns
  'M0 13C2 4 0-13 12-13C27-13 26 6 16 6C7 6 9-7 16-6Q20-5 18-1M4 3C8-22 31-10 23 5',
  'M24 2C42-18 59 16 77 0Q91-11 110 0M33-3Q50-13 56 1Q44-4 33-3M55 3Q67 14 82 0'],
 taurus:[ // Crescent above the labyrinth
  'M0-3Q15-3 17-15Q21-1 6 1A8 8 0 0 1 0 14M0 2H4V10H0M0 6H2',
  'M15 5H30V-6H42V3H36V0M19 1H26V-10H46V7H52V-3H65V3H59M55 7H70V0H110'],
 gemini:[ // Golden fruit, twin boughs
  'M0 0C-2-13 17-14 17-1Q15 11 7 11Q-2 10 0 0M8-9Q8-16 17-15Q16-9 8-9M9-6Q14-5 13 0',
  'M21 0Q35 13 57-1T96 0H110M25 2Q34-12 48-5Q36-5 25 2M42 5Q64 12 74 2Q60 5 42 5M55 0L45 0'],
 cancer:[ // Shell and tide
  'M0 13Q-1-12 4-14Q10-14 9-8Q18-9 16-2Q26-1 20 5L0 13M1 11L9-8M2 11L16-2M0 9L5 13',
  'M24 1Q35-14 46-2T69 0C76-8 83-6 85-1Q87 5 80 3Q78 0 81 0M27 4Q36-5 44 3T65 5M87 0H110'],
 leo:[ // Sun and radiating mane
  'M0-7A7 7 0 0 1 0 7M0-16L3-10L10-13L9-6L17-5L12 0L17 5L9 6L10 13L3 10L0 16M0-4A4 4 0 0 1 0 4',
  'M19 0L34-6L30 0L34 6ZM34 0L56-8L49 0L56 8ZM53 0L81-4L75 0L81 4ZM80 0H110'],
 virgo:[ // Ear of wheat
  'M0 15V-8Q6-13 0-16M0 10Q11 9 13 1Q4 2 0 10M0 3Q10 1 10-6Q3-5 0 3M0-3Q7-6 7-12Q2-10 0-3',
  'M14 0H110M18 0Q25-10 39-8Q32 0 18 0Q25 10 39 8Q32 0 18 0M39 0Q48-9 60-7Q52 0 39 0Q48 9 60 7Q52 0 39 0M60 0L83-5L73 0L83 5Z'],
 libra:[ // The beam and two suspended pans
  'M0 13V-14L3-10L0-6M0-8Q8-5 18-8L28 5H8L18-8M8 5Q18 15 28 5M0 11Q4 14 9 14M15-9Q18-14 21-9',
  'M30 0H110M32 0Q41-13 57-10Q53-2 32 0M36 0Q49 12 63 8Q56 1 36 0M54 0Q68-3 74-11Q79-5 69 0Q79 5 74 11Q68 3 54 0M79 0L84-4L89 0L84 4Z']
};
function gateOrnament(slug){
 const pair=gateEngravings[slug];
 if(!pair)return light;
 const half='<path class="engraving" d="'+pair[0]+'"/><path d="'+pair[1]+'"/>'+
  '<path fill="currentColor" d="M92 0l5-3 5 3-5 3zM108 0l3-2 3 2-3 2z"/>';
 return '<svg class="gateOrnament" viewBox="-116 -18 232 36" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45">'+
  half+'<g transform="scale(-1 1)">'+half+'</g></svg>';
}


// story.js
const fill=n=>'<div class="meter" role="progressbar" aria-label="Quality collected" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="100"><b style="width:'+n+'%"></b></div>';
const button=(id,label,style='primary')=>'<button id="'+id+'" class="'+style+'"><span>'+esc(label)+'</span>'+arrow+'</button>';
// Standalone quotations are dialogue. The prose identifies the speaker.
const paragraphs=a=>a.map(t=>t.startsWith('“')?'<blockquote>'+esc(t)+'</blockquote>':'<p>'+esc(t)+'</p>').join('');
const icon=i=>held(i)?'<img alt="" src="'+lib.artwork[lib.ids[i]]+'">':state.found.includes(i)?light:lock;
const where=i=>state.found.includes(i)?lib.names[i]:findScene(i)<=state.furthest?'Revisit · '+scenes[findScene(i)][0]:'Sealed';
// A question can be reopened without deleting a choice, its consequences or its ending.
let reviewing=false;
function go(n){
 if(n<0||n>state.furthest+1||!scenes[n])return;
 reviewing=false;state.revisit=false;state.page=n;state.furthest=Math.max(n,state.furthest);draw(true)
}
function jump(i,confirmed=false){
 if(!canOpen(i)||i>chapters.length)return;
 if(isPreview(i))return threshold(i);
 if(!confirmed&&i>state.active&&i>0&&journey.levels[i].furthest===0){
  const before=journey.levels[i-1],prev=chapters[i-1];
  if(before.furthest<prev.pages.length-1){
   openPanel('The next Gate','<h2>'+prev.sign+' is still unfolding</h2><p>You have collected enough symbols to enter '+chapters[i].sign+'. The next labour reveals part of the ending of '+prev.sign+'. You can finish the story first or come back to it later.</p><div class="actions">'+
     button('finishFirst','Continue '+prev.sign)+'<button class="pill" id="enterEarly">Enter '+chapters[i].sign+' now</button></div>',celestial);
   click('finishFirst',()=>jump(i-1,true));click('enterEarly',()=>jump(i,true));return;
  }
 }
 return crossGate(i)
}
// Each scene belongs to one named stage, including the opening and return.
function footerSteps(current){
 return stages.map((name,i)=>{
  const mark=i===current?' aria-current="step"':'';
  return '<span class="step'+(i<current?' past':'')+'"'+mark+'><i aria-hidden="true"></i>'+esc(name)+'</span>';
 }).join('<span class="stageLine" aria-hidden="true"></span>');
}
// Keep the full choice, revelation and private writing in the Journal.
// The same short reading follows a collection in the story, wheel or study.
function collectionMessage(){
 return persist?'Your reflection has been saved in the Journal.':
  'Your reflection is in the Journal for this session. Save your journey before closing.';
}
function collectedSymbol(i,panel=false){
 const tag=panel?'h2':'h1';
 return '<div class="eyebrow collectionLabel">'+light+'Symbol collected</div>'+
  '<'+tag+'>'+esc(lib.names[i])+'</'+tag+'>'+
  '<div class="prose"><p class="meaning">'+esc(lib.reflections[lib.ids[i]])+'</p>'+
  '<div class="gateRule collectionRule" aria-hidden="true">'+path('M12 3 16 12 12 21 8 12Z',18)+'</div></div>'+
  (panel?'<div class="collectionStatus'+(persist?' stored':'')+'">'+esc(collectionMessage())+'</div>':
   '<div class="collectionStatus" id="collectionNote"></div>');
}
function draw(scroll=false,notice='',{collected=false}={}){
 const n=state.page;
 const [title,stage,,g]=scenes[n];
 const last=n===scenes.length-1;
 const result=last?outcome(chapter,state.choices).winner:null;
 const ending=result?.ending;
 const picture=ending?.art||chapter.pages[n].art;
 $('painting').classList.remove('trophy');
 paint($('painting'),picture);
 $('theatre').classList.toggle('illustrated',!!ending);
 $('story').classList.toggle('atGate',n===0);
 $('story').setAttribute('data-group',g==null?'':chapter.groupIndex?.[g]??'');
 $('back').hidden=n===0;
 $('restart').hidden=n===0&&state.furthest===0;
 $('theatre').classList.toggle('frontispiece',n===0);
 $('symbols').innerHTML=path(signs[state.active])+'<span>'+esc(signName())+'</span>';
 $('symbols').setAttribute('aria-label',zodiac[state.active][0]+' wheel and reflections');
 $('spark').innerHTML='';
 const hasAnswer=state.choices[n]!==undefined;
 $('back').innerHTML=left+(hasAnswer&&!reviewing?'Question':'Back');
 click('back',()=>{
  if(!n)return celestial();
  if(hasAnswer&&!reviewing){reviewing=true;draw(true);return}
  go(n-1);
 });
 $('restart').innerHTML=path('M4 4v6h6M4 10a8 8 0 1 1 2 8',17)+'Replay';click('restart',restart);
 $('steps').innerHTML=footerSteps(stage);
 $('under').innerHTML='<div id="warning" class="saver"></div>';
 const first=n===0,L=lessons[n],chosen=reviewing?undefined:state.choices[n],answered=!!L&&chosen!==undefined,done=answered&&held(g)&&!state.revisit;
 const secret=answered&&!done;
 const gate=first?'<div class="eyebrow chapter"><span>Gate '+roman[state.active]+'</span><div class="sigil">'+path(signs[state.active],31)+'</div><span>'+esc(signName())+'</span></div>':'';
 let context=ending||answered?'':paragraphs(narrative(chapter,n,state.choices)),heading=title;
 if(last&&!ending){
  heading='An unfinished path';
  context='<p>One or more choices remain before this labour can close.</p>';
 }
 if(secret){
  const reply='<blockquote class="echo">'+esc(L.a[chosen])+'</blockquote><p class="leadIn">'+esc(L.replies[chosen])+'</p>';
  const reading='<p class="meaning">'+esc(L.note)+'</p>'+(L.deeper?'<p>'+esc(L.deeper)+'</p>':'');
  heading=L.title;
  context=reply+'<div class="secretRule" aria-hidden="true">'+gateOrnament(chapter.slug)+'</div>'+reading;
 }
 // Only the Teacher's words and the painting belong in the return.
 const scene=done?'<section class="context collectedSymbol">'+collectedSymbol(g)+'</section>':ending?
  '<section class="returnVerse"><h1 class="speaker">'+esc(ending.speaker)+'</h1><p>'+esc(ending.revelation)+'</p></section>':
  '<section class="context'+(secret?' secretMode':'')+'"'+(secret?' aria-label="Secret revelation"':'')+'>'+gate+
  '<h1 class="'+(first?'big':'')+'">'+esc(heading)+'</h1>'+
  (first?'<div class="subtitle">'+esc(chapter.subtitle)+'</div><div class="gateRule" aria-hidden="true">'+gateOrnament(chapter.slug)+'</div>':'')+
  '<div class="prose">'+context+'</div></section>';
 const message=notice?'<div role="status" class="loadedJourney">'+esc(notice)+'</div>':'';
 $('story').innerHTML='<div class="entrance">'+message+scene+'<section id="action" aria-label="Your next action"></section><div id="extra"></div></div>';
 const act=$('action');
 const advance=()=>go(n+1);
 if(first){
  const help=chapter.finalGate?'Complete every quality to close the circle.':gateStatus()+(unlocked()?'.':' symbols.');
  act.innerHTML=button('next',nextLabels[0])+
   '<details class="instructions"><summary>How to play</summary><p>Choose the answer that feels closest to you. Write a private reflection to collect a symbol, or return to it later on the '+esc(signName())+' wheel. '+esc(help)+'</p></details>';
  click('next',advance);
  if(state.active===0&&state.furthest===0){$('extra').innerHTML='<button class="stepbtn" id="oldsave">Already started? Load a journey</button>';click('oldsave',()=>{journeyFiles();$('upload').click()})}
 }else if(last){
  showReturn(result);
  if(ending){
   $('spark').innerHTML='<button id="enlarge" aria-label="View ending artwork">'+path('M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6',18)+'</button>';
   click('enlarge',()=>viewEnding(ending));
  }
 }else if(!answered){
  const buttons=answerOrder(state,n).map(i=>button('c'+i,L.a[i],'choice')).join('');
  act.innerHTML='<h2 class="questionTitle">'+esc(questionAt(chapter,n,state.choices))+'</h2><div class="choices">'+buttons+'</div>';
  if(reviewing&&hasAnswer){
   $('c'+state.choices[n]).setAttribute('aria-pressed','true');
   $('extra').innerHTML='<button class="stepbtn" id="cancelReview">Keep my answer and return →</button>';
   click('cancelReview',()=>{reviewing=false;draw(true)});
  }
  L.a.forEach((v,j)=>click('c'+j,()=>{
    reviewing=false;state.choices[n]=j;state.revisit=held(g);if(!state.found.includes(g))state.found.push(g);draw(true);
  }));
 }else if(state.revisit&&held(g)){
  act.innerHTML=button('next',nextLabels[n]);
  click('next',advance);
  $('extra').innerHTML='<button class="stepbtn" id="reread">View my symbol and reflection</button>';click('reread',()=>reading(g));
 }else if(!done){
  act.innerHTML='<label class="questionTitle" id="star" for="response">'+esc(L.ask)+'</label><textarea rows="2" id="response" maxlength="12000" placeholder="Your private reflection…"></textarea><div class="hint" id="help" role="status"></div><div class="responseActions">'+button('take','Collect symbol')+'<button class="later" id="later">Reflect later</button></div>';
  click('star',()=>$('response').focus());
  const field=$('response');field.value=state.drafts[g]??'';
  field.oninput=()=>{state.drafts[g]=field.value;$('help').textContent='';save()};
  click('take',()=>{const t=clean(field.value);if(!t){$('help').textContent='Write a few words, or continue without collecting.';field.focus();return}
    state.revisit=false;state.answers[g]=t;delete state.drafts[g];draw(true,'',{collected:true})
  });click('later',advance);
 }else{
  $('painting').style.backgroundImage='';$('painting').classList.add('trophy');
  $('painting').setAttribute('aria-label',lib.names[g]);
  $('spark').innerHTML='<button id="artDetail"'+(collected?' class="justCollected"':'')+' aria-label="Read the symbol and explore its 3D study"><img alt="'+esc(lib.names[g])+'" src="'+lib.artwork[lib.ids[g]]+'"></button>';
  act.innerHTML=button('next',nextLabels[n]);
  click('next',advance);click('artDetail',()=>reading(g));
  $('extra').innerHTML='<button class="stepbtn" id="studyNow">Explore the symbol</button>';click('studyNow',()=>reading(g));
  if(!chapter.finalGate&&count()===target(state.active)){
   $('extra').insertAdjacentHTML('beforeend',' · <button class="stepbtn" id="cross">'+(isPreview(state.active+1)?'Preview ':'Enter ')+following()+' →</button>');click('cross',()=>jump(state.active+1))
  }
 }
 if(answered){
  $('extra').insertAdjacentHTML('beforeend',($('extra').innerHTML?' · ':'')+'<button class="stepbtn" id="pauseHere">Contemplate</button>');
  click('pauseHere',()=>contemplateSymbol(state.active,g));
 }
 // The historical furthest page may be a return from a previous telling.
 const gap=orders.findIndex((_,i)=>state.choices[i+1]==null);
 const resume=gap<0?state.furthest:Math.min(state.furthest,gap+1);
 if(n<resume){
  $('under').insertAdjacentHTML('beforeend','<button class="stepbtn" id="resume">Resume at '+scenes[resume][0]+' →</button>');click('resume',()=>go(resume));
 }
 const mark=!done&&currentMark();
 if(mark){
  $('extra').insertAdjacentHTML('beforeend',markButton('storyMark'));
  bindMark('storyMark',state,mark);
 }
 save();
 if(done){
  $('collectionNote').textContent=collectionMessage();
  $('collectionNote').classList.toggle('stored',persist);
 }
 if(typeof refreshDebug==='function')refreshDebug();
 if(scroll){$('story').focus({preventScroll:true});window.scrollTo(0,0);if((notice||!reviewing&&state.choices[n]!==undefined&&!held(g))&&typeof matchMedia==="function"&&matchMedia("(max-width:760px)").matches)$('story').scrollIntoView({block:"start"})}
}
function nextMissing(){
 const i=orders.find(j=>!held(j)&&findScene(j)<=state.furthest);
 if(i===undefined)return quality();
 go(findScene(i))
}


// wheels.js
function noteBox(k){return '<label for="wheelNote">'+noteQ[k]+'</label><textarea rows="2" class="answer" id="wheelNote" placeholder="Your reflection…" maxlength="12000"></textarea><div id="saveNote" class="subtle" role="status"></div>'}
function bindNote(k){
 const a=$('wheelNote');a.value=state.notes[k]||'';
 const msg=()=>{$('saveNote').textContent=persist?(clean(a.value)?'Saved on this device.':'Notes save automatically on this device.'):'Temporary note. Export your journey before closing.'};msg();a.oninput=()=>{state.notes[k]=a.value;save();msg()}
}
const pos=(i,n)=>'left:'+(50+39*Math.sin(i*2*Math.PI/n))+'%;top:'+(50-39*Math.cos(i*2*Math.PI/n))+'%';
function celestial(){
 const p=scores(),total=p.filter(n=>n===100).length;
 const ready=conclusionReady();
 const returns=chapters.filter((c,i)=>conclusionRay(c,journey.levels[i])).length;
 const finish=ready?button('wheelFinal','Open your gift'):
  '<p class="cardhead">Final revelation · '+total+' of 12 complete collections · '+returns+' of 12 endings</p>';
 const marks=zodiac.map(([z],i)=>'<button aria-label="'+z+(canOpen(i)?' · open':' · locked')+'" title="'+z+' · '+p[i]+'%" id="z'+i+'" class="'+(state.active===i?'chosen':canOpen(i)?'foundlight':'')+'" style="'+pos(i,12)+'" '+(canOpen(i)?'':'disabled')+'>'+path(signs[i],26)+'</button>').join('');
 openPanel('Celestial wheel','<div class="wheel"><div><div class="orbit">'+marks+'<div class="core"><span class="number">'+total+'/12</span><span class="tiny">Qualities at 100%</span></div></div><div class="smallcount">Open gates shine in gold.</div></div><div class="orbInfo"><div class="eyebrow">The twelve labours</div><h3>'+ (ready?'The circle is complete':complete(p)?'The last returns':'The journey continues')+'</h3><p>'+(ready?'All twelve qualities are complete. Return to any Gate to read your story, revisit an ending or explore a different path.':'Collect at least half the symbols in a labour to open the next Gate. Collect every symbol and reach one ending in each labour to complete the circle.')+'</p>'+finish+'<button class="pill" id="wheelGallery">Celestial gallery</button><div class="line"></div>'+zodiac.slice(0,chapters.length+1).map(([z,q],i)=>'<div class="row spread small"><span>'+z+' · '+q+'</span><span>'+p[i]+'%</span></div>'+fill(p[i])+'<button class="stepbtn" id="gate'+i+'" '+(canOpen(i)?'':'disabled')+'>'+(canOpen(i)?(isPreview(i)?'Preview ':i===state.active?'Return to ':i===0?'Revisit ':'Enter ')+z+' →':'Locked · Collect '+(target(i-1)-countLevel(i-1))+' more in '+zodiac[i-1][0])+'</button>').join('')+'</div></div><div class="line"></div><div class="orbInfo">'+noteBox('wheel')+'</div><details><summary>Progress across the zodiac</summary>'+zodiac.map(([z,q],i)=>'<p class="row spread small"><span>'+z+' · '+q+'</span><span>'+p[i]+'%'+(canOpen(i)?'':' · Locked')+'</span></p>').join('')+'</details>');
 click('wheelGallery',openConstellation);
 if(ready)click('wheelFinal',()=>openConclusion());
 zodiac.forEach((v,i)=>{if(canOpen(i)){click('z'+i,()=>jump(i));if($('gate'+i))click('gate'+i,()=>jump(i))}});bindNote('wheel')
}
function threshold(i){
 if(!isPreview(i)||!canOpen(i))return;
 const [sign,quality,labour,element]=zodiac[i], k=sign.toLowerCase();
 // Collecting at least half opens the threshold. Only a completed return unlocks
 // the short handoff kept on the preceding chapter's last page.
 const previous=chapters[i-1],level=journey.levels[i-1];
 const passage=conclusionRay(previous,level)?previous.pages.at(-1):null;
 const seal='<div class="seal">'+path(signs[i],78)+'</div>';
 const story=passage?'<section class="thresholdStory"><div class="plate" role="img" id="thresholdArt"></div>'+
   '<div>'+paragraphs(passage.story)+'</div></section>':'';
 openPanel(sign+' · Gate '+roman[i],'<div class="threshold">'+(passage?'':seal)+
  '<div class="eyebrow">'+esc(element)+'</div><h2>'+esc(quality)+'</h2><p>'+esc(labour)+'</p>'+story+
  '<p class="small">The next labour will arrive in a future edition.</p></div>'+
  '<div class="orbInfo">'+noteBox(k)+'</div><div class="actions">'+button('previousGate','Return to '+zodiac[i-1][0])+
  '<button class="pill" id="toSky">Celestial wheel</button></div>',celestial);
 if(passage)paint($('thresholdArt'),passage.art);
 bindNote(k);
 click('previousGate',()=>jump(i-1));
 click('toSky',celestial)
}
function quality(focus=null){
 const local=chapter.slug;
 const i=orders.includes(focus)?focus:null;
 const display=orders.map((j,n)=>{
  const label=esc(where(j));
  const status=state.found.includes(j)?(held(j)?'captured':'foundlight')+' group'+chapter.groupIndex[j]:'';
  return '<button id="s'+j+'" aria-label="'+label+'" title="'+label+'" class="'+status+(i===j?' chosen':'')+
   '" style="'+pos(n,orders.length)+'" '+(findScene(j)>state.furthest?'disabled':'')+'>'+icon(j)+'</button>';
 }).join('');
 let deck='';
 if(i===null){
 deck='<div class="eyebrow">'+zodiac[state.active][3]+'</div><h3>'+qualityName()+'</h3><p>A light marks a revelation you have opened. Select it to write your reflection. You can also return to a scene you missed.</p><div class="cardhead">'+state.found.length+' discovered · '+count()+' collected · '+(orders.length-count())+' remaining</div>'+noteBox(local)
 }else if(!state.found.includes(i)){
 deck='<div class="eyebrow">An overlooked light</div><h3>'+scenes[findScene(i)][0]+'</h3><p>Return to this scene and choose a response to discover its secret.</p><div class="actions">'+button('revisit','Revisit the scene')+'</div>'
 }else{
 const id=lib.ids[i];
 deck='<div class="eyebrow">'+groupName(i)+'</div><h3>'+lib.names[i]+'</h3><p>'+lib.reflections[id]+'</p><label for="answer">'+questionUsed(i)+'</label><textarea id="answer" rows="3" maxlength="12000" placeholder="Write your reflection…"></textarea><div class="hint" id="answerMsg" role="status"></div><div class="actions concise">'+button('collect',held(i)?'Update reflection':'Collect symbol')+(held(i)?'<button id="read" class="pill">Read symbol</button>':'')+'</div>'
 }
 const first=orders.find(j=>state.found.includes(j)&&!held(j))??orders.find(j=>findScene(j)<=state.furthest&&!held(j));
 openPanel(signName()+' · Symbol wheel','<div class="wheel"><div><div class="orbit symbols '+(orders.length>15?'many':'')+'" style="--size:'+Math.min(16,220/orders.length)+'%">'+display+'<div class="core">'+path(signs[state.active],26)+'<span class="number">'+pct()+'%</span><span class="tiny">'+count()+' of '+orders.length+'</span></div></div><div class="smallcount">'+(chapter.finalGate?gateStatus():unlocked()?following()+' is open':'Collect '+missing()+' more to open '+following())+'</div></div><div class="orbInfo" id="spot">'+deck+'</div></div><div class="actions">'+(i!==null?'<button class="pill" id="overview">'+signName()+' overview</button>':first!==undefined?'<button class="pill" id="pending">Find a missing symbol</button>':'')+'<button class="pill" id="access">Celestial wheel</button><button class="pill" id="ret">Return to story</button></div><div class="line"></div><div class="eyebrow">'+chapter.geometry+'</div><div class="actions concise"><button class="pill" id="ring">3D ring</button><button class="pill" id="pent">Composition</button><button class="pill" id="gallery">Symbol plates</button></div><p class="subtle stageNote">Only collected symbols display their artwork. Notes on the wheel are separate from individual symbol answers.</p>',i!==null?()=>quality():null);
 click('access',celestial);click('ret',shut);if(i!==null)click('overview',()=>quality());else if(first!==undefined)click('pending',()=>quality(first));
 ['ring','composition','gallery'].forEach((v,n)=>click(['ring','pent','gallery'][n],()=>exhibition(held(i)?i:orders.find(held)??0,v)));
 orders.forEach(j=>{if(findScene(j)<=state.furthest)click('s'+j,()=>quality(j))});
 if(i===null)bindNote(local);
 else if(!state.found.includes(i))click('revisit',()=>{shut();go(findScene(i))});
 else{
 const a=$('answer');a.value=state.drafts[i]??state.answers[i]??'';
 a.oninput=()=>{state.drafts[i]=a.value;save();$('answerMsg').textContent=held(i)?'Choose Update reflection to keep this change.':'Choose Collect symbol when you are ready.'};
 if(held(i))click('read',()=>reading(i));
 click('collect',()=>{
 const t=clean(a.value);if(!t){$('answerMsg').textContent='Write a reflection before you continue.';a.focus();return}
 saveSymbolReflection(i,t)
 })
 }
}
function saveSymbolReflection(i,text){
 const fresh=!held(i);
 state.answers[i]=text;delete state.drafts[i];draw();
 reading(i,fresh?'new':'detail')
}
function reading(i,view='detail'){
 if(!held(i))return quality(i);
 const id=lib.ids[i];
 const onward=state.page===findScene(i)&&state.choices[state.page]!==undefined;
 const title=signName()+' · '+count()+' / '+orders.length;
 const onwardButton=button('continue',onward?nextLabels[state.page]:'Return to story');
 const actions=onwardButton+
  '<button id="pauseSymbol" class="pill">Contemplate</button>';
 if(view!=='detail'){
  // The wheel and the embedded study can collect a deferred reflection.
  // Leave the reader on the same page when it belongs to another scene.
  const milestone=count()===orders.length||(!chapter.finalGate&&count()===target(state.active));
  openPanel(title,'<article class="reveal collectedSymbol">'+
   '<img class="earnedArt'+(view==='new'?' justCollected':'')+'" src="'+lib.artwork[id]+'" alt="'+esc(lib.names[i])+'">'+
   collectedSymbol(i,true)+(milestone?'<div class="small">'+esc(progressText())+'</div>':'')+
   '<div class="actions">'+onwardButton+'<button id="exploreCollected" class="stepbtn">Explore the symbol</button>'+
   '<button id="pauseSymbol" class="stepbtn">Contemplate</button>'+
   (unlocked()?'<button id="skyNow" class="stepbtn">Celestial wheel</button>':'')+'</div></article>',()=>quality(i));
  click('exploreCollected',()=>reading(i));
 }else{
  openPanel(title,'<article class="reveal"><div class="eyebrow">'+groupName(i)+'</div><h2>'+lib.names[i]+'</h2><img class="earnedArt" src="'+lib.artwork[id]+'" alt="'+lib.names[i]+'"><div class="actions" style="justify-content:center;margin:0 0 20px">'+actions+'<button id="study" class="pill">Rotate in 3D</button>'+(unlocked()?'<button id="skyNow" class="pill">Celestial wheel</button>':'')+'</div><p>'+lib.meanings[id]+'</p><div class="inquiry"><div class="tiny">Contemplate</div><p>'+lib.reflections[id]+'</p></div><div class="inquiry"><div class="tiny">Question</div><p>'+questionUsed(i)+'</p></div><div class="inquiry"><div class="tiny">Your reflection</div><p class="noteEntry">'+esc(state.answers[i])+'</p></div><div class="actions"><button id="edit" class="pill">Edit reflection</button><button id="more" class="pill" >'+signName()+' wheel</button></div></article>',()=>quality(i));
  click('edit',()=>quality(i));click('more',()=>quality());click('study',()=>exhibition(i,'composition',true));
 }
 click('pauseSymbol',()=>contemplateSymbol(state.active,i,()=>reading(i,view==='detail'?'detail':'collected')));
 click('continue',()=>{shut();if(onward)go(state.page+1)});
 if(unlocked())click('skyNow',celestial)
}


// studies.js
const seal='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#180c20"/><path d="M56 74V57a24 24 0 0 1 48 0v17M46 74h68v54H46ZM80 94v13" stroke="#dac49d" fill="none" stroke-width="6"/></svg>');
function maskedSource(i,view,single){
 // Supply only earned artwork to the embedded study, including the textures for the ring.
 const redacted=lib.raw.map((d,j)=>held(j)?d:{...d,source:seal,name:state.found.includes(j)?d.name:'Sealed · '+(orders.indexOf(j)+1)});
 const art={},desc={},ref={},q={};
 lib.ids.forEach((id,j)=>{art[id]=held(j)?lib.artwork[id]:seal;desc[id]=held(j)?lib.meanings[id]:state.found.includes(j)?'You have found this crystal. Answer the question to reveal its artwork.':'This crystal is sealed. Answer the question in this scene to find the symbol.';ref[id]=state.found.includes(j)?lib.reflections[id]:'Return to the story to look for a light.';q[id]=state.found.includes(j)?questionUsed(j):'Where have I passed a light without stopping?'});
 let html=exhibit.replace('START_INDEX',String(i)).replace('OPEN_MODE',view).replace('SOURCE_DATA',()=>JSON.stringify(redacted)).replace('SOURCE_ART',()=>JSON.stringify(art)).replace('SOURCE_MEANING',()=>JSON.stringify(desc)).replace('SOURCE_REFLECTION',()=>JSON.stringify(ref)).replace('SOURCE_QUESTION',()=>JSON.stringify(q));
 // Local files cannot be read back from canvas. Use the masked inline model
 // texture for the ring there, keeping the full-resolution WebP on Pages.
 if(location.protocol==='file:')html=html.replace('im.src=artwork[d.id]','im.src=d.source');
 // Inline images can finish before the ring's separate script registers its
 // renderer. Give that script the requested view even on a warm cache.
 if(view==='ring')html=html.replace('data-initial-view="composition"','data-initial-view="ring"');
 if(single)html=html
  .replace('</head>','<style>header,.composition,.gallery,.ring-panel,#backBoard,#stage .hint{display:none!important}.layout{display:block!important}.detail{max-width:680px;margin:auto;position:static}.stage{max-height:52vh}</style></head>')
  .replace('ready=true;select(',"ready=true;if(program&&!$('modelView').disabled)viewMode='3d';select(");
 return html
}
function exhibition(i,view,single=false){
 if(single&&!held(i))return;
 const z=state.active;
 if(!books[z][1]){
  const up=single?()=>reading(i):()=>quality();
  openPanel('Symbol studies','<p id="studyStatus" role="status">Opening the study…</p>',up);
  const target=$('studyStatus');
  getStudy(z).then(()=>{
   if(target.isConnected&&state.active===z)exhibition(i,view,single);
  }).catch(()=>{
   if(target.isConnected)target.textContent='The study could not open. Check the studies folder and try again.';
  });
  return;
 }
 exhibit=books[z][1];
 openPanel(single?'3D study':signName()+' · Studies','<iframe id="embedded" title="'+signName()+' symbol studies"></iframe>',single?()=>reading(i):()=>quality(),true);
 $('embedded').srcdoc=maskedSource(i,view,single)
}
window.addEventListener('message',e=>{
 const frame=$('embedded'),i=e.data?.index;
 if(!frame||!modal.open||e.source!==frame.contentWindow||!orders.includes(i)||!state.found.includes(i))return;
 if(e.data.kind==='study-slot'){
 frame.contentWindow.postMessage({kind:'study-field',index:i,open:true,collected:held(i),question:questionUsed(i),answer:state.drafts[i]??state.answers[i]??''},'*');
 }else if(typeof e.data.text==='string'&&e.data.text.length<=12000){
 if(e.data.kind==='study-draft'){state.drafts[i]=e.data.text;save()}
 if(e.data.kind==='study-submit'&&clean(e.data.text)){
 saveSymbolReflection(i,clean(e.data.text))
 }
 }
});


// history.js
// Reading the journal never changes the active chapter, choices or collection.
function earnedResult(c,s) {
 if(s.furthest!==c.pages.length-1)return null;
 // A replay can match an old painting before reaching its own return.
 if(s.lastChoices&&c.pages.slice(1,-1).some((_,n)=>s.choices[n+1]!==s.lastChoices[n+1]))return null;
 const row=outcome(c,s.choices).winner;
 return row&&(!s.lastRay||row.ending.ray===s.lastRay)&&s.unlockedRays.includes(row.ending.ray)?row:null;
}
function historyTools(){
 return '<div class="historyTools"><button class="pill" id="readStory">Story so far</button><button class="pill" id="openMarks">Bookmarks</button>'+
  '<button class="pill" id="openShelf">Paintings</button>'+
  '<button class="pill" id="bookSky">Celestial gallery</button>'+
  (conclusionReady()?'<button class="pill" id="bookFinal">Final revelation</button>':'')+'</div>';
}
function folioContents(end,plateId,buttonId){
 return '<div class="plate" id="'+plateId+'" role="img"></div>'+
  (end.speaker?'<h3>'+esc(end.speaker)+'</h3>':'')+'<p class="folioQuestion">'+esc(end.revelation)+'</p>'+
  '<button class="pill" id="'+buttonId+'">Contemplate</button>';
}
function storySoFar(i){
 const available=chapters.map((chapter,j)=>({chapter,j})).filter(({j})=>
  j===state.active||journey.levels[j].furthest>0);
 if(!available.some(({j})=>j===i))return;
 const c=chapters[i],s=journey.levels[i],closing=earnedResult(c,s)?.ending;
 const tabs=available.map(({j,chapter})=>'<button class="pill" id="past'+j+'" aria-pressed="'+(j===i)+'">'+chapter.number+' · '+esc(chapter.sign)+'</button>').join('');
 const last=Math.min(s.furthest,c.pages.length-2);
 const passages=c.pages.slice(0,last+1).map((page,n)=>{
  const marker=!n||c.pages[n-1].stage!==page.stage?'<div class="tiny">'+esc(c.stages[page.stage])+'</div>':'';
  return '<section>'+marker+'<h3>'+esc(page.title)+'</h3>'+paragraphs(narrative(c,n,s.choices))+markButton('passage'+n)+'</section>';
 }).join('');
 const ending=closing?'<section class="folio">'+folioContents(closing,'recapArt','quietRecap')+'</section>':'';
 openPanel('Story so far','<div class="historyTools">'+tabs+'</div><article class="chronicle"><div class="eyebrow">'+esc(c.sign)+'</div><h2>'+esc(c.subtitle)+'</h2>'+passages+ending+
  '<button class="pill" id="storyDone">Back to the journal</button></article>',journal);
 for(let n=0;n<=last;n++)bindMark('passage'+n,s,passageKey(c,s,n));
 for(const {j} of available)click('past'+j,()=>storySoFar(j));
 if(closing){
  paint($('recapArt'),closing.art);
  click('quietRecap',()=>contemplateEnding(i,closing.ray,()=>storySoFar(i)));
 }
 click('storyDone',journal)
}
function endingShelf(up=null){
 // Use the reader’s own order of discovery for both the list and its buttons.
 const known=state.unlockedRays.map(id=>chapter.endings.find(e=>e.ray===id)).filter(Boolean);
 const panels=known.map((end,i)=>{
  const label=esc(chapter.sign+' · Return '+(i+1));
  return '<button aria-label="'+label+'" id="ending'+i+'"><span class="plate" role="img" id="plate'+i+
   '"></span><span class="plateName">'+label+'</span></button>';
 }).join('');
 openPanel('Paintings',panels?'<div class="endingGrid">'+panels+'</div>':
  '<p class="cardhead">Your first painting will appear here when you return from this labour.</p>',up);
 known.forEach((end,i)=>{
  paint($('plate'+i),end.art);
  click('ending'+i,()=>viewEnding(end,()=>endingShelf(up)));
 });
}
function viewEnding(end,up=null){
 if(!state.unlockedRays.includes(end.ray))return;
 openPanel('Contemplation','<article class="folio">'+folioContents(end,'folioArt','quietFolio')+'</article>',up);
 click('quietFolio',()=>contemplateEnding(state.active,end.ray,()=>viewEnding(end,up)));
 paint($('folioArt'),end.art);
}


// conclusion.js
// The conclusion reads one earned return per labour. A replay in progress
// never supplants the last complete route. Journal prose is never scored.
function conclusionRay(c,s){
 if(!s || s.furthest!==c.pages.length-1)return null;
 const n=s.lastRay || earnedResult(c,s)?.ending.ray || s.unlockedRays?.at(-1);
 return c.endings.some(e=>e.ray===n)?n:null;
}
function conclusionReady(){
 return chapters.length===12 && journey.levels.length===12 && complete() &&
   chapters.every((c,i)=>conclusionRay(c,journey.levels[i])!==null);
}

// This is an original coda. Each reading returns to the cart in the first
// scene. Numbers refer to the stable order in rays.json, starting at I.
const finalReturn=(()=>{
 const meanings=[
  null,
  ['The first step','At the first Gate, the strength to begin sent Hercules running. Here it brings him to a halt. A single decision can give another person the time to find their own footing.',
   'Where could one clear decision of yours give someone else room to act?'],
  ['The voice beside the road','At the first Gate a woman’s cry brought Hercules running. This time the voice is quieter. He listens long enough for her to tell him which part of the work she wants to do herself.',
   'Whose answer could change the help you mean to offer?'],
  ['Another use for the reins','Hercules once used the reins to bring a herd under his command. Now the same length of leather can leave a woman free to use both hands. A familiar skill has found another purpose.',
   'What do you already know how to do that could serve someone in an unexpected way?'],
  ['The rhythm of two hands','The horse pulls. Hercules can pull harder or take a step with her until the reins slacken. In that small movement two wills begin to find a rhythm.',
   'Where could you move with a force you have been fighting, long enough to find a different rhythm?'],
  ['The weight of a small sign','A spinning wheel says that something has happened. It says very little about what the woman needs. There is a tenderness in looking twice before deciding what a single sign means.',
   'Which detail would you look at again before you act on a first impression?'],
  ['The length of a promise','The request was for a moment. Nobody knows how long a moment will last on this road. A promise acquires its true length in the time between taking the reins and giving them back.',
   'Which promise still needs a little of your time, long after the first impulse to make it?'],
  ['What the hands remember','The hand gathers the slack, feels the pull and loosens its grip. A quality can be practised until it lives in an ordinary gesture, ready even when there is no time to think.',
   'What small gesture could you practise until someone else could count on it?']
 ];
 // A meeting of two Departments gives a distinct question. The dominant Department also
 // determines the passage above, so exchanging the two changes the reading.
 const meeting={
  12:'Whom could you ask what they need before you take the lead?',
  13:'Where could you hold to a decision and still let someone show you a different way to carry it out?',
  14:'What could you set in motion by giving way for just one step?',
  15:'What single thing would you want to see for yourself before giving the word to begin?',
  16:'What promise needs the courage of a first step from you today?',
  17:'What could you put in place today so the work can go on without your command tomorrow?',
  23:'Whose account of an ordinary difficulty might change the way you arrange your day?',
  24:'Could you make room for a voice that disturbs the peace without asking it to grow quieter?',
  25:'What could you learn by checking one of your assumptions with the person you hope to help?',
  26:'If the person you promised to help no longer needs you in the same way, what would faithfulness ask of you?',
  27:'What kindness could you make dependable enough for someone else to plan around?',
  34:'What could you rearrange so that two people pulling in different directions can both do useful work?',
  35:'What small experiment might reveal a way through a problem you have been trying to think your way around?',
  36:'Which part of a plan could you give up to stay faithful to the purpose that gave rise to it?',
  37:'Which step in a familiar routine could you change to make it useful again?',
  45:'What would you hear if you listened for the precise point at which two accounts begin to differ?',
  46:'How could you remain faithful to a conviction while allowing an opposing voice to change the way you live it?',
  47:'What repeated gesture could help two people find their rhythm again after a quarrel?',
  56:'What evidence would you be willing to seek even if it might unsettle a cherished belief?',
  57:'What would you notice if you watched the same small act closely for seven days?',
  67:'What ordinary task could give a promise a visible form each morning?'
 };

 function trace(){
  return chapters.map((c,i)=>{
   const s=journey.levels[i],ray=conclusionRay(c,s);
   // A deliberately empty snapshot means the old route is unknown.
   const snapshot=s.lastChoices??s.choices;
   const winner=outcome(c,snapshot||{}).winner;
   // An older save can record a painting without retaining its route.
   // In that case use the ending alone, never a guess at the player's words.
   const hits=winner?.ending.ray===ray?echoHits(winner):[];
   return {i,ray,end:c.endings.find(e=>e.ray===ray),hits,sign:zodiac[i][0],quality:zodiac[i][1]};
  });
 }
 function strands(route){
  const groups=new Map();
  for(const entry of route){
   if(!groups.has(entry.ray))groups.set(entry.ray,[]);
   groups.get(entry.ray).push(entry);
  }
  // With equal frequencies the earliest appearance is read first (stable sort).
  return Array.from(groups.values()).sort((a,b)=>b.length-a.length);
 }
 function seal(route){
  const petals=route.map(({ray},i)=>{
   const ink=rays[ray-1].color;
   return '<g transform="rotate('+(i*30)+')" stroke="'+ink+'">'+
    '<path d="M0 -18 Q-51 -79 0 -115 Q51 -79 0 -18 Z" fill="'+ink+'" fill-opacity=".09"/>'+
    '<path d="M0 -27 Q-26 -80 0 -109 Q26 -80 0 -27 Z M0 -32V-100" opacity=".8"/>'+
    '<path d="M0 -112 l5 12 -5 12 -5 -12 Z" fill="'+ink+'" fill-opacity=".7"/>'+
    '<circle cy="-135" r="17" fill="#190f22" stroke-width="1.3"/>'+
    '<g transform="translate(0 -135) rotate('+(-30*i)+') translate(-12 -12)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+signs[i]+'"/></g></g>';
  }).join('');
  return '<svg class="returnSeal" viewBox="-163 -163 326 326" fill="none" aria-hidden="true">'+
   '<circle r="157" stroke="#f4d395" stroke-dasharray="1 3.11"/><circle r="153" stroke="#b48b60" opacity=".7"/>'+
   '<circle r="116" stroke="#dbba7f"/><circle r="89" stroke="#dbba7f" opacity=".35"/>'+petals+
   '<circle r="24" fill="#271424" stroke="#ffda91"/><circle r="20" stroke="#a57e56"/>'+
   '<path d="M0 -18 L4 -4 18 0 4 4 0 18 -4 4 -18 0 -4 -4 Z" fill="#ffdda5"/>'+
   '<circle r="3" fill="#fff9d8"/></svg>';
 }
 function remembered(entry,hit){
  const t=rays[entry.ray-1];
  return '<div class="returnMemory" style="--ray:'+t.color+'"><div class="tiny">'+
   esc(lensLabel(entry.sign,entry.ray))+'</div><p><strong>'+esc(entry.end.title)+'</strong></p>'+
   (hit?'<blockquote>“'+esc(hit.answer)+'”</blockquote><div class="returnMotive">'+esc(hit.motive)+'</div>':
    '<p>'+esc(entry.end.story)+'</p>')+'</div>';
 }
 function reading(group,second=false){
  const ray=group[0].ray;
  const [title,insight]=meanings[ray];
  const candidates=group.filter(e=>e.hits.length);
  const witness=(candidates.length?candidates:group).at(second?-1:0);
  return '<section class="returnReading"><div class="tiny">Department '+roman[ray-1]+' · '+esc(rays[ray-1].name)+'</div>'+
   '<h3>'+title+'</h3><p>'+insight+'</p>'+remembered(witness,witness.hits.at(second?-1:0))+'</section>';
 }
 function names(items){
  if(items.length===1)return items[0];
  return items.slice(0,-1).join(', ')+' and '+items.at(-1);
 }
 // Count each labour once, even when a player has seen several of its endings.
 // The distance from the centre is linear, with one ring per return.
 function frequencies(route){
  const counts=rays.map(()=>0);
  for(const entry of route)counts[entry.ray-1]++;
  const peak=Math.max(...counts);
  const top=counts.flatMap((n,i)=>n===peak?[roman[i]]:[]);
  const summary=top.length===1?
   'Department '+top[0]+' appeared most often, in '+peak+' of '+route.length+' endings.':
   'Departments '+names(top)+' each appeared in '+peak+' endings, tied for the most.';
  return {counts,peak,summary};
 }
 function radar(route,preview){
  const {counts,peak,summary}=frequencies(route);
  const point=(i,r)=>{
   const angle=i*2*Math.PI/counts.length;
   return [(r*Math.sin(angle)).toFixed(2),(-r*Math.cos(angle)).toFixed(2)];
  };
  const radius=n=>114*n/peak;
  const vertices=values=>values.map((n,i)=>point(i,radius(n)).join(',')).join(' ');
  const web=Array.from({length:peak},(_,k)=>
   '<polygon points="'+vertices(counts.map(()=>k+1))+'" opacity="'+(k+1===peak ? .78 : .32)+'"/>').join('');
  const axes=rays.map(({color},i)=>{
   const [x,y]=point(i,114);
   return '<path d="M0 0L'+x+' '+y+'" stroke="'+color+'" opacity=".65"/>'+
    '<g transform="translate('+point(i,138).join(' ')+')">'+
    '<circle r="17" fill="#211626" stroke="'+color+'" stroke-width="1.5"/>'+
    '<text text-anchor="middle" y="5.5" fill="#fff1d2">'+roman[i]+'</text></g>';
  }).join('');
  const marks=counts.map((n,i)=>{
   if(!n)return '';
   const [x,y]=point(i,radius(n));
   return '<circle cx="'+x+'" cy="'+y+'" r="'+(n===peak?6:4.5)+'" fill="'+rays[i].color+'" stroke="#fff1d2" stroke-width="1.5"/>';
  }).join('');
  const rows=counts.map((n,i)=>'<tr data-lens="'+(i+1)+'" class="'+(n===peak?'mostFrequent':'')+'">'+
   '<th scope="row"><span style="--ray:'+rays[i].color+'">'+roman[i]+'</span> '+esc(rays[i].name)+'</th>'+
   '<td>'+n+'</td></tr>').join('');
  const guide=preview?'Each Gate contributes one sample ending.':
    'Only the latest ending you reached in each labour counts.';
  return '<figure class="returnRadar"><figcaption><div class="eyebrow">'+
   (preview?'Twelve sample endings':'Your twelve endings')+'</div><h3>A gift from the twelve Gates</h3>'+
   '<p>'+guide+' These seven approaches are called departments. The chart recalls the ways you met these particular tasks. Another journey can tell a different story.</p></figcaption>'+
   '<div class="radarLayout"><div><svg class="rayWeb" viewBox="-160 -160 320 320" role="img" aria-labelledby="webTitle webDesc">'+
   '<title id="webTitle">Number of endings viewed through each Department</title><desc id="webDesc">'+esc(summary)+
   ' Each ring represents one ending. The adjacent table gives all seven counts.</desc>'+
   '<g fill="none" stroke="#dcbb89">'+web+'</g>'+axes+
   '<polygon class="lensShape" points="'+vertices(counts)+'" fill="#f3bf6b" fill-opacity=".16" stroke="#ffdda5" stroke-width="2.5" stroke-linejoin="round"/>'+
   '<circle r="3" fill="#fff4d8"/>'+marks+'</svg>'+
   '<div class="webScale">Centre 0 · Each ring 1 · Outer ring '+peak+'</div></div>'+
   '<table aria-label="Endings by Department"><thead><tr><th scope="col">Department</th><th scope="col">Endings</th></tr></thead>'+
   '<tbody>'+rows+'</tbody></table></div><p class="webSummary">'+esc(summary)+'</p></figure>';
 }
 function changes(route,groups){
  const first=route[0],last=route.at(-1),firstName=rays[first.ray-1].name,lastName=rays[last.ray-1].name;
  if(groups.length===1)return 'You saw all twelve endings through the same Department, '+firstName+'. Read the two ends of the road together. What changed between '+first.quality+' and '+last.quality+'?';
  const shift=route.find(e=>e.ray!==first.ray);
  const thread=first.ray===last.ray?
   'The first and last scenes came into focus through the same lens, '+firstName+'. At the Gate of '+shift.sign+' the view first shifted towards '+rays[shift.ray-1].name+'.':
   'The first return shows '+first.quality+' through the lens of '+firstName+'. The last shows '+last.quality+' through the lens of '+lastName+'.';
  return thread+' Look again at the woman beside the cart through two of the lenses that appeared most often.';
 }
 function render(route,preview=false){
  const groups=strands(route),[a,b]=groups;
  const lead=a[0].ray,other=b?.[0].ray;
  const question=other?meeting[[lead,other].sort().join('')]:meanings[lead][2];
  return '<article class="finalReturn">'+
   '<div class="returnPrelude">'+seal(route)+'<div><div class="eyebrow">The twelfth return</div>'+
   '<h2>The sound of a wheel</h2><p>Beyond the last Gate a wheel turns in the air. Hercules knows that sound. He remembers the gap in the wall and the people he helped off this road as the thunder of hooves drew near.</p>'+
   '<p>Today the ground is still. A woman beside the fallen cart catches his eye.</p><p><em>“Will you stay a moment? I can lift it if someone holds the mare.”</em></p></div></div>'+
   radar(route,preview)+'<p class="returnPath">'+esc(changes(route,groups))+'</p>'+reading(a)+
   (b?reading(b,true):remembered(route.at(-1),route.at(-1).hits.at(-1)))+
   '<section class="returnClose"><p>Hercules takes the reins and steadies the horse. The woman sets her shoulder to the cart. For a moment the two of them stand as still as the pillars of a Gate.</p>'+
   '<p>Then the wheel touches earth.</p><p>When the woman opens her hand, he gives the reins back. She drives on. He walks beside her until the road divides.</p>'+
   '<p>The Teacher is waiting at the fork. “Hercules, give me an account of what you have done.”</p>'+
   '<p>“I held the mare while she lifted the cart. Then I gave her back the reins.”</p>'+
   '<h3>'+question+'</h3></section>'+
   '<section class="returnVisit"><label for="returnGate">Listen again at any of the twelve Gates</label>'+
   '<select id="returnGate">'+route.map(e=>'<option value="'+e.i+'">'+roman[e.i]+' · '+esc(e.sign)+' · '+esc(e.quality)+'</option>').join('')+'</select>'+
   '<div id="returnWitness" aria-live="polite"></div></section>'+
   '<div class="actions"><button id="leaveReturn" class="pill">Return to the celestial wheel</button></div></article>';
 }
 function visit(e){
  const c=chapters[e.i],book=books[e.i][0];
  const hit=e.hits[0];
  const slot=hit?book.ids.indexOf(c.pages[hit.n].symbol):c.orders[0];
  $('returnWitness').innerHTML=remembered(e,hit)+
   (e.end.solution?'<p>'+esc(solutionLine(e.end))+'</p>':'')+'<p>'+esc(e.end.revelation)+'</p>'+
   (slot>=0?'<button class="pill" id="returnRead" aria-expanded="false" aria-controls="returnWords">Read my reflection · '+esc(book.names[slot])+'</button><div id="returnWords"></div>':'');
  if(slot<0)return;
  let visible=false;
  click('returnRead',()=>{
   visible=!visible;
   $('returnRead').setAttribute('aria-expanded',String(visible));
   $('returnRead').textContent=visible?'Hide my reflection':'Read my reflection · '+book.names[slot];
   // Do not place a private answer in the DOM until the reader asks for it.
   $('returnWords').innerHTML=visible?'<blockquote dir="auto">'+esc(journey.levels[e.i].answers[slot])+'</blockquote>':'';
  });
 }
 function open(up){
  if(!conclusionReady())return;
  const route=trace();
  openPanel('The circle is complete',render(route),up);
  visit(route[0]);
  $('returnGate').onchange=()=>visit(route[Number($('returnGate').value)]);
  click('leaveReturn',celestial);
 }
 return {open,render,remembered,frequencies};
})();
function openConclusion(up=celestial){finalReturn.open(up)}


// constellation.js
// The gallery only reads the small chapter records and the saved discoveries.
// It never activates another chapter or loads a 3D study to display an image.
const celestialGallery = (() => {
 function discoveries(){
  const result=[];
  chapters.forEach((c,z)=>{
   const level=journey.levels[z],book=books[z][0];
   c.orders.forEach((slot,n)=>{
    if(!level.found.includes(slot))return;
    const page=c.pages[n+1],id=book.ids[slot],collected=!!clean(level.answers[slot]);
    const entry={
     key:'s'+z+'-'+slot, z, slot, kind:collected?'symbol':'secret',
     name:collected?book.names[slot]:page.secret.title,
     secret:page.secret,
     question:level.original?.includes(slot)?book.questions[id]:
      level.prior?.includes(slot)?c.legacyPrompts?.[n]||page.reflection:page.reflection
    };
    // Omit all sealed art and its associated commentary from the view model.
    if(collected){
     entry.image=book.artwork[id];
     entry.meaning=book.meanings[id];
     entry.thought=book.reflections[id];
    }
    result.push(entry);
   });
   level.unlockedRays.forEach((id,index)=>{
    const end=c.endings.find(e=>e.ray===id);
    if(!end)return;
    result.push({key:'e'+z+'-'+index,z,kind:'ending',name:'Return '+(index+1),
                 art:end.art,thought:end.revelation});
   });
  });
  return result;
 }

 function label(item,revelation=false){
  const sign=chapters[item.z].sign;
  if(item.kind==='ending')return sign;
  return sign+' · '+(revelation||item.kind==='secret'?'Revelation':'Symbol');
 }
 function nameOf(item){
  return label(item)+' · '+item.name;
 }
 function showArt(element,item){
  if(item.art){
   paint(element,item.art);
  }else if(item.image){
   element.style.backgroundImage='url("'+item.image+'")';
   element.setAttribute('aria-label',item.name);
  }else{
   element.innerHTML=light;
   element.setAttribute('aria-label','Revelation');
  }
 }

 // Concentric rings share roughly equal spacing along and across each orbit.
 // At large counts the catalogue and previous/next buttons remain full-size.
 function geometry(count){
  const bands=Math.max(1,Math.ceil(Math.sqrt(count/14)));
  const pitch=23/bands;
  const rings=Array.from({length:bands},(_,i)=>19.5+(i+.5)*pitch);
  const sum=rings.reduce((a,b)=>a+b,0);
  const points=[];
  let weight=0;
  let diameter=Math.min(13.5,pitch*.82);
  rings.forEach((r,band)=>{
   weight+=r;
   const size=Math.round(weight*count/sum)-points.length;
   if(size>1)diameter=Math.min(diameter,1.66*r*Math.sin(Math.PI/size));
   for(let j=0;j<size;j++){
    const angle=(j+(band%2)*.5)*Math.PI*2/size;
    points.push({x:50+r*Math.sin(angle),y:50-r*Math.cos(angle)});
   }
  });
  return {rings,points,diameter,heart:bands===1?29:22};
 }

 // A quiet engraved sky. All marks are deterministic and stay still.
 function chart(layout){
  const repeated=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
  let seed=437;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const stars=repeated(390,()=>'<circle cx="'+Math.round(random()*1000)+'" cy="'+Math.round(random()*1000)+
   '" r="'+(.4+random()*1.45).toFixed(1)+'" opacity="'+(.15+random()*.7).toFixed(2)+'"/>');
  const ticks=repeated(180,i=>'<path transform="rotate('+2*i+')" d="M0 -495v'+(i%15===0?18:i%5===0?10:4)+'"/>');
  const petals=repeated(12,i=>'<g transform="rotate('+i*30+')">'+
   '<path d="M0 -428Q-173 -246 0 -105Q173 -246 0 -428ZM0 -422V-155"/>'+
   '<path transform="rotate(15)" d="M0 -420V-493M-5 -448L0 -466L5 -448L0 -430Z"/></g>');
  const rings=[494,488,434,427,layout.heart*7.6,...layout.rings.map(r=>r*10)]
   .map(r=>'<circle r="'+r+'"/>').join('');
  const glyphs=zodiac.map(([sign],z)=>{
   const theta=z*2*Math.PI/zodiac.length;
   const x=(459*Math.sin(theta)).toFixed(1),y=(-459*Math.cos(theta)).toFixed(1);
   return '<g id="celGlyph'+z+'" transform="translate('+x+' '+y+')">'+
    '<path transform="scale(1.62) translate(-12 -12)" d="'+signs[z]+'"/></g>';
  }).join('');
  return '<svg class="cel-chart" viewBox="0 0 1000 1000" aria-hidden="true"><g fill="#f3d9b3">'+stars+
   '</g><g transform="translate(500 500)" fill="none" stroke="#f4c989">'+
   '<g stroke-width="1.5" opacity=".52">'+ticks+'</g><g opacity=".23">'+petals+
   '</g><g opacity=".48" stroke-width="1.25">'+rings+'</g>'+
   '<g class="cel-glyphs" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+glyphs+'</g></g></svg>';
 }

 function orbit(items){
  const layout=geometry(items.length);
  const nodes=items.map((item,k)=>{
   const p=layout.points[k],name=esc(nameOf(item));
   return '<button class="cel-node cel-'+item.kind+'" id="celNode'+k+'" tabindex="-1" aria-label="'+name+
    '" title="'+name+'" style="left:'+p.x+'%;top:'+p.y+'%;width:'+layout.diameter+
    '%"><span class="cel-art" id="celTile'+k+'" aria-hidden="true"></span></button>';
  }).join('');
  return chart(layout)+nodes+'<div class="cel-heart" id="celHeart" style="width:'+layout.heart+'%"></div>';
 }

 function open(view={}){
  const all=discoveries();
  const chapterFilter=view.chapter??'all',kind=view.kind??'all';
  const items=all.filter(item=>(chapterFilter==='all'||item.z===Number(chapterFilter))&&
   (kind==='all'||item.kind===kind||kind==='secret'&&item.kind==='symbol'));
  const painted=all.filter(item=>item.kind==='ending').length;
  const held=all.filter(item=>item.kind==='symbol').length;
  const finished=chapters.filter((c,i)=>countLevel(i)===c.orders.length&&journey.levels[i].unlockedRays.length).length;
  const ready=conclusionReady();
  const labourList=zodiac.map(([sign],z)=>{
   const locked=!chapters[z]?' · Forthcoming':!canOpen(z)?' · Locked':'';
   return '<option value="'+z+'">'+roman[z]+' · '+esc(sign+locked)+'</option>';
  }).join('');
  const options=items.map((item,k)=>{
   const name=item.art?nameOf(item):chapters[item.z].sign+' · '+(kind==='secret'?item.secret.title:item.name);
   return '<option value="'+k+'">'+esc(name)+'</option>';
  }).join('');
  const controls='<div class="cel-filters"><label>Labour<select id="celChapter">'+
   '<option value="all">All labours</option>'+labourList+'</select></label>'+
   '<label>Discovery<select id="celKind"><option value="all">All discoveries</option>'+
   '<option value="symbol">Symbols</option><option value="ending">Paintings</option>'+
   '<option value="secret">Revelations</option></select></label></div>';
  const catalogue=items.length?'<label class="cel-catalogue">Browse by name · '+items.length+
   '<select id="celIndex">'+options+'</select></label>':'';
  const heading='<div class="cel-totals" aria-label="All labours"><span><b>'+held+'</b> Symbols</span>'+
   '<span><b>'+painted+'</b> Paintings</span><span><b>'+(all.length-painted)+'</b> Revelations</span></div>';
  const final='<div class="cel-last">'+(ready?'<button class="primary" id="celFinal">Final revelation '+arrow+'</button>':
   '<div class="cel-locked">'+lock+'<span>Final revelation</span><span>'+finished+' / '+zodiac.length+'</span></div>'+
   '<p>Collect every symbol and reach an ending in each of the twelve labours.</p>')+'</div>';
  const choice=items.length?'<div class="cel-steps"><button id="celPrev" aria-label="Previous discovery">'+left+
   '</button><button id="celContemplate" class="primary">Contemplate</button>'+
   '<button id="celNext" aria-label="Next discovery">'+arrow+'</button></div>':'';
  openPanel('Celestial gallery','<section id="constellation">'+
   '<div class="cel-overview">'+heading+controls+'</div>'+
   '<div id="celOrbit" role="group" aria-label="Your discoveries in orbit">'+orbit(items)+'</div>'+
   '<div class="cel-side"><div id="celDetail" aria-live="polite"></div>'+choice+catalogue+final+'</div></section>');
  $('celChapter').value=chapterFilter;
  $('celKind').value=kind;
  const filter=id=>{
   open({chapter:$('celChapter').value,kind:$('celKind').value});
   $(id).focus({preventScroll:true});
  };
  $('celChapter').onchange=()=>filter('celChapter');
  $('celKind').onchange=()=>filter('celKind');
  if(ready)click('celFinal',()=>openConclusion(openConstellation));
  const lit=new Set(all.map(item=>item.z));
  const lightSigns=z=>zodiac.forEach((_,i)=>{
   $('celGlyph'+i).setAttribute('class',i===z?'cel-active':lit.has(i)?'cel-lit':'');
  });
  if(!items.length){
   const z=chapterFilter==='all'?null:Number(chapterFilter);
   lightSigns(z);
   let heading='The first light',note='Choose a response to discover a revelation. Write a reflection to unveil its symbol. Reach the return to earn a painting.';
   if(z!==null&&!chapters[z]){
    heading=zodiac[z][0]+' awaits';
    note='This labour will appear in a future chapter.';
   }else if(z!==null&&!canOpen(z)){
    heading='A sealed Gate';
    note='Collect at least half the symbols in '+zodiac[z-1][0]+' to open '+zodiac[z][0]+'.';
   }else if(kind==='ending'){
    heading='No paintings yet';
    note='Paintings appear here when you return from a labour.';
   }else if(kind==='symbol'){
    heading='No symbols yet';
    note='Write a reflection after a revelation to collect its symbol.';
   }else if(kind==='secret'){
    heading='No revelations yet';
    note='Choose a response in a story scene to discover its revelation.';
   }
   $('celHeart').innerHTML='<div class="cel-empty">'+(z===null?light:path(signs[z]))+'</div>';
   $('celDetail').innerHTML='<div class="tiny">'+(z===null?'Your collection':esc(zodiac[z][0]))+'</div>'+
    '<h2>'+esc(heading)+'</h2><p>'+esc(note)+'</p><button class="pill" id="celReturn">Return to story</button>';
   click('celReturn',shut);
   return;
  }

  let at=0;
  function select(index,focus=false){
   const previous=$('celNode'+at);
   previous.setAttribute('aria-pressed','false');
   previous.tabIndex=-1;
   at=(index+items.length)%items.length;
   const current=items[at],node=$('celNode'+at);
   node.setAttribute('aria-pressed','true');
   node.tabIndex=0;
   if(focus)node.focus({preventScroll:true});
   lightSigns(current.z);
   $('celIndex').value=String(at);
   const action=current.art?'Contemplate painting':'Contemplate '+nameOf(current);
   $('celContemplate').setAttribute('aria-label',action);
   $('celHeart').innerHTML='<button id="celFocus" aria-label="'+esc(action)+
    '"><span id="celCentreArt" class="cel-art" role="img"></span></button>';
   showArt($('celCentreArt'),current);
   click('celFocus',meditate);
   if(current.art){
    $('celDetail').innerHTML='<p class="cel-quote">'+esc(current.thought)+'</p>';
    return;
   }
   const reveal=current.kind==='secret'||kind==='secret';
   const guide=!reveal&&typeof galleryGuide!=='undefined'&&galleryGuide.available(current);
   const title=reveal?current.secret.title:current.name;
   const words=reveal?passage(current.secret,'p'):'<p>'+esc(current.thought)+'</p>';
   $('celDetail').innerHTML='<div class="tiny">'+esc(label(current,reveal))+'</div>'+
    '<h2>'+esc(title)+'</h2>'+words+
    (current.kind==='secret'?'<div class="cel-hint">Write a reflection in this labour to unveil the artwork.</div>':'')+
    (guide?'<button class="pill" id="celGuide">'+light+'Ask the Guide</button>':'');
   if(guide)click('celGuide',()=>galleryGuide.open(current,()=>{
    open({chapter:chapterFilter,kind,key:current.key});
    $('celGuide')?.focus({preventScroll:true});
   }));
  }
  function meditate(){
   contemplate(items,at,k=>{
    open({chapter:chapterFilter,kind,key:items[k].key});
    $('celContemplate').focus({preventScroll:true});
   });
  }
  items.forEach((item,k)=>{
   showArt($('celTile'+k),item);
   $('celNode'+k).setAttribute('aria-pressed','false');
   click('celNode'+k,()=>select(k));
  });
  $('celOrbit').onkeydown=event=>{
   if(event.altKey||event.ctrlKey||event.metaKey)return;
   if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)){
    event.preventDefault();
    select(at+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1),true);
   }
  };
  $('celIndex').onchange=()=>select(Number($('celIndex').value));
  $('celPrev').disabled=$('celNext').disabled=items.length<2;
  click('celPrev',()=>select(at-1));
  click('celNext',()=>select(at+1));
  click('celContemplate',meditate);
  const start=items.findIndex(item=>item.key===view.key);
  select(start<0?items.length-1:start);
 }

 // Some revelations place the connection to the symbol in a second paragraph.
 function passage(secret,tag){
  return [secret.note,secret.deeper].filter(Boolean).map(t=>'<'+tag+'>'+esc(t)+'</'+tag+'>').join('');
 }

 function reading(item){
  if(item.kind==='ending')return '<p class="cel-quote">'+esc(item.thought)+'</p>';
  const secret=item.secret;
  const other=item.kind==='symbol'?'<p>'+esc(item.meaning)+'</p><p class="cel-quote">'+esc(item.thought)+'</p>':'';
  const heading=item.kind==='secret'?'':'<div class="tiny">'+esc(secret.title)+'</div>';
  return heading+passage(secret,'p')+other+'<p class="cel-prompt">'+esc(item.question)+'</p>';
 }

 // One control per meditation. Browsing, reading and quiet mode never restart the audio.
 function soundControl(){
  const button=$('stillSound'),status=$('stillSoundStatus');
  let playing=false,requested=false,revision=0;
  function show(pending,error=false){
   const icon=playing?'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14':
    'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M22 9l-6 6';
   const word=pending?(requested?'Starting…':'Stopping…'):(playing?'On':'Off');
   button.innerHTML=path(icon,19)+'<span class="still-sound-name">Sound</span><span>'+word+'</span>';
   button.setAttribute('aria-pressed',String(playing));
   button.setAttribute('aria-busy',String(pending));
   button.setAttribute('title',(requested?'Turn off':'Turn on')+' meditation sound (M)');
   status.textContent=error?'Sound is unavailable. Select Sound to try again.':'';
  }
  show(false);
  function toggle(){
   const request=++revision;
   requested=!requested;
   show(true);
   const resolve=(on,error)=>{
    if(request!==revision)return;
    playing=requested=!!on;
    show(false,error);
   };
   try{meditationSound.set(requested,resolve)}
   catch{resolve(false,true)}
  }
  click('stillSound',toggle);
  return toggle;
 }

 function contemplate(items,at,up){
  if(at<0||!items[at])return;
  let quiet=false,read=true;
  const exit=()=>up?up(at):shut();
  openPanel('Contemplation','<section id="stillness" tabindex="-1" aria-label="Contemplation">'+
   '<div class="still-tools"><button id="stillExit">'+left+'Exit</button>'+
   '<span id="stillCount"></span><div class="still-actions">'+
   '<button id="stillSound" aria-label="Meditation sound" aria-pressed="false" aria-keyshortcuts="M"></button>'+
   '<button id="stillRead" aria-controls="stillText" aria-keyshortcuts="T"></button></div>'+
   '<span id="stillSoundStatus" role="status" aria-live="polite"></span></div>'+
   '<div id="stillBody"><button id="stillArt" aria-keyshortcuts="H"></button>'+
   '<article id="stillText" tabindex="0" hidden></article></div>'+
   '<div class="still-bottom"><button id="stillPrev" aria-label="Previous discovery" aria-keyshortcuts="ArrowLeft">'+left+'</button>'+
   '<div id="stillLabel" aria-live="polite"></div><button id="stillNext" aria-label="Next discovery" aria-keyshortcuts="ArrowRight">'+arrow+'</button>'+
   '<button id="stillQuiet" title="Tap the passage or artwork, or press H, to bring the controls back" aria-keyshortcuts="H">Hide controls</button></div></section>',exit);

  const frame=$('stillness'),art=$('stillArt'),text=$('stillText');
  const toggleSound=soundControl();
  function present(){
   const item=items[at],sealed=item.kind==='secret',hasText=read;
   frame.classList.toggle('still-quiet',quiet);
   frame.classList.toggle('still-reading',hasText);
   frame.classList.toggle('still-sealed',sealed);
   frame.classList.toggle('still-painting',!!item.art);
   art.setAttribute('aria-label',(quiet?'Show':'Hide')+' controls · '+(item.art?item.art.alt:nameOf(item)));
   art.innerHTML=sealed?
    '<span class="still-verse">'+light+'<strong>'+esc(item.secret.title)+'</strong>'+passage(item.secret,'span')+'</span>':
    '<span class="cel-art" id="stillImage" role="img"></span>';
   if(!sealed)showArt($('stillImage'),item);
   text.hidden=!hasText;
   const heading=item.art?'':'<div class="eyebrow">'+esc(label(item))+'</div><h2>'+esc(item.name)+'</h2>';
   text.innerHTML=hasText?heading+reading(item):'';
   text.scrollTop=0;
   $('stillRead').textContent=read?(sealed?'Focus':'Art only'):'Read';
   $('stillRead').setAttribute('title',read?(sealed?'Focus on the revelation (T)':'Show artwork alone (T)'):'Read the passage (T)');
   $('stillRead').setAttribute('aria-expanded',String(hasText));
   $('stillCount').textContent=item.art?'':(at+1)+' / '+items.length;
   $('stillLabel').innerHTML=item.art?'':'<span class="tiny">'+esc(label(item))+'</span>'+
    '<span>'+esc(item.name)+'</span>';
  }
  function move(step){at=(at+items.length+step)%items.length;present()}
  function toggle(){
   const offset=text.scrollTop;
   quiet=!quiet;
   present();
   text.scrollTop=offset;
   (read?text:art).focus({preventScroll:true});
  }
  text.onclick=()=>{if(quiet)toggle()};
  function toggleRead(){
   read=!read;
   present();
   (read?text:art).focus({preventScroll:true});
  }
  click('stillRead',toggleRead);
  click('stillExit',exit);
  click('stillQuiet',toggle);
  click('stillArt',toggle);
  click('stillPrev',()=>move(-1));
  click('stillNext',()=>move(1));
  $('stillPrev').disabled=$('stillNext').disabled=items.length<2;
  frame.onkeydown=event=>{
   if(event.altKey||event.ctrlKey||event.metaKey)return;
   const key=event.key.toLowerCase();
   if(!['escape','arrowright','arrowleft','h','t','m'].includes(key))return;
   event.preventDefault();
   event.stopPropagation();
   if(event.repeat&&['h','t','m'].includes(key))return;
   if(key==='escape')exit();
   else if(key==='m')toggleSound();
   else if(key==='h')toggle();
   else if(key==='t')toggleRead();
   else if(items.length>1)move(key==='arrowleft'?-1:1);
  };
  present();
  frame.focus({preventScroll:true});
 }

 function atItem(key,up){
  const items=discoveries();
  contemplate(items,items.findIndex(item=>item.key===key),up?()=>up():null);
 }

 return {open,atItem,geometry,discoveries};
})();

function openConstellation(){celestialGallery.open()}
function contemplateSymbol(z,slot,up){celestialGallery.atItem('s'+z+'-'+slot,up)}
function contemplateEnding(z,ray,up){
 const index=journey.levels[z]?.unlockedRays.indexOf(ray)??-1;
 if(index>=0)celestialGallery.atItem('e'+z+'-'+index,up);
}


// journal.js
function download(name,content,type){
 let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
// The gallery and the Book share discovery, legacy-prompt and art permissions.
// Replaying a Gate clears decisions, never the revelations already discovered.
function journalRecords(){
 const groups=chapters.map((c,z)=>({sign:c.sign,z,records:[],earlier:
  Object.entries(journey.levels[z].legacy).filter(([,text])=>clean(text))}));
 for(const entry of celestialGallery.discoveries()){
  if(entry.kind==='ending')continue;
  const {z,slot}=entry,c=chapters[z],s=journey.levels[z],n=c.orders.indexOf(slot)+1;
  // Never combine a current branch question with an earlier answer.
  const previous=s.choices[n]===undefined, path=previous?s.lastChoices||{}:s.choices;
  const option=c.pages[n].options[path[n]];
  const choice=option?[questionAt(c,n,path),option.answer,option.reply]:[];
  groups[z].records.push({...entry,choice,previous,answer:s.answers[slot]});
 }
 const current=groups.splice(state.active,1)[0];
 return [current,...groups.filter(g=>g.records.length||g.earlier.length)];
}

function wheelEntries(){
 const rows=[];
 const add=(key,title)=>{
  if(clean(state.notes[key]))rows.push({key,title,prompt:noteQ[key],text:state.notes[key]});
 };
 add('wheel','Celestial wheel');
 zodiac.forEach(([sign],z)=>add(sign.toLowerCase(),sign));
 return rows;
}

function journal(){
 const local=chapter.slug,day=dayKey(state.active);
 const groups=journalRecords(),wheels=wheelEntries();
 const closing=earnedResult(chapter,state);
 const lastNote=closing?'<section class="journalReturn"><div class="plate" role="img" id="journalPainting"></div><div><h3>'+esc(closing.ending.speaker)+'</h3><p>'+esc(closing.ending.revelation)+'</p></div></section>':'';
 const prose=t=>'<p>'+esc(t)+'</p>';
 const note=(prompt,text)=>'<p class="journalPrompt">'+esc(prompt)+'</p><p class="noteEntry">'+esc(text)+'</p>';
 const record=item=>{
  const {secret,choice,previous,question,answer}=item;
  const path=choice.length?'<details class="journalPath"><summary>'+(previous?'Choice on your last return':'Your choice')+'</summary>'+
   prose(choice[0])+'<p><em>'+esc(choice[1])+'</em></p>'+prose(choice[2])+'</details>':'';
  const collected=item.kind==='symbol';
  const art=collected?'<details class="journalPlate"><summary><img loading="lazy" src="'+esc(item.image)+'" alt="">'+esc(item.name)+'</summary>'+
   '<img loading="lazy" src="'+esc(item.image)+'" alt="'+esc(item.name)+'">'+prose(item.thought)+'</details>':'';
  return '<article class="journalRecord"><h4>'+esc(secret.title)+'</h4>'+prose(secret.note)+
   (secret.deeper?prose(secret.deeper):'')+markButton('journalMark'+item.key)+path+art+
   (collected?note(question,answer):'<p class="journalPrompt">'+esc(question)+'</p><p class="small">No reflection yet.</p>')+'</article>';
 };
 const chapterNotes=({sign,z,records,earlier})=>{
  const used=records.length;
  const label=esc(sign)+' · Secret revelations'+(used?' · '+used:'');
  return '<details open class="journalLeaves"><summary>'+label+'</summary>'+
   (used?records.map(record).join(''):'<p class="small">Your first choice in '+esc(sign)+' will uncover a revelation here.</p>')+
   (earlier.length?'<h4>Earlier journal</h4>'+earlier.map(([k,t])=>note(k,t)).join(''):'')+'</details>';
 };
 const otherDays=chapters.map((c,z)=>z!==state.active&&clean(state.notes[dayKey(z)])?
  '<h4>'+esc(c.sign)+'</h4>'+note(noteQ[dayKey(z)],state.notes[dayKey(z)]):'').join('');
 const practice='<details class="journalPractice"'+(clean(state.notes[day])?' open':'')+'><summary>Daily practice</summary>'+
  prose(chapter.practice)+noteBox(day)+otherDays+'</details>';
 const reflections='<section class="journalWheels"><h3>Wheel reflections</h3>'+
  (wheels.length?wheels.map(({title,prompt,text})=>'<h4>'+esc(title)+'</h4>'+note(prompt,text)).join(''):
  '<p class="small">Notes written on the celestial wheel or a sign’s wheel will appear here.</p>')+'</section>';
 const files='<details class="journalFiles"'+(persist?'':' open')+'><summary>Download or load a journey</summary>'+
  '<div class="actions"><button class="pill" id="journalExport">Download '+esc(signName())+' journal</button><button class="pill" id="portable">Save journey</button><button class="pill" id="import">Load journey</button><input id="upload" type="file" accept=".json,application/json" hidden></div>'+
  '<p class="small">Keep both files private. The journal includes this sign’s entries and your celestial wheel note. A journey file saves all chapters, notes and progress for use on another device.</p></details>';
 openPanel('Book of remembrance','<div class="journalBook"><h2>'+esc(signName())+'</h2>'+historyTools()+
  files+practice+reflections+lastNote+groups.map(chapterNotes).join('')+'</div>');
 if(closing)paint($('journalPainting'),closing.ending.art);
 click('openMarks',bookmarkShelf);
 for(const {z,records} of groups)for(const item of records){
  bindMark('journalMark'+item.key,journey.levels[z],'r'+(chapters[z].orders.indexOf(item.slot)+1));
 }
 click('readStory',()=>storySoFar(state.active));click('openShelf',()=>endingShelf(journal));
 click('bookSky',openConstellation);
 if(conclusionReady())click('bookFinal',()=>openConclusion(journal));
 bindNote(day);
 click('journalExport',()=>{
  // The reading copy remains sign-specific. Include saved writing, never drafts.
  const {records,earlier}=groups[0];
  const doc=['# Hercules · Book of remembrance',signName()+' · '+qualityName()];
  if(closing)doc.push('## The return',closing.ending.speaker,closing.ending.revelation);
  if(records.length)doc.push('## Secret revelations');
  for(const item of records){
   doc.push('### '+item.secret.title,item.secret.note);
   if(item.secret.deeper)doc.push(item.secret.deeper);
   if(item.choice.length)doc.push(item.previous?'Choice on your last return':'Your choice',...item.choice);
   if(item.kind==='symbol')doc.push('#### '+item.name,item.question,item.answer);
  }
  for(const k of [local,day,'wheel'])if(clean(state.notes[k]))doc.push('## '+noteQ[k],state.notes[k]);
  for(const [k,v] of earlier)doc.push('## '+k,v);
  download('Hercules-Journal.md',doc.join('\n\n'),'text/markdown')
 });
 click('portable',()=>download('Hercules-Journey.json',JSON.stringify(portableJourney(journey),null,2),'application/json'));
 click('import',()=>$('upload').click());
 $('upload').onchange=event=>{
  const input=event.target,file=input.files[0];
  // Re-selecting the same file after a cancel or failure must fire change.
  input.value='';
  if(file)return readJourney(file);
 };
}
function journeyFiles(){
 journal();
 const files=contents.querySelector?.('.journalFiles');
 if(files){files.open=true;$('import').focus()}
}
function journeyTotals(s){
 const symbols=s.levels.reduce((sum,_,i)=>sum+countLevel(i,s),0);
 const paintings=s.levels.reduce((sum,l)=>sum+l.unlockedRays.length,0);
 return symbols+(symbols===1?' symbol':' symbols')+' · '+paintings+(paintings===1?' painting':' paintings');
}
function stepLabel(level,total){
 if(!level.page)return 'Opening';
 if(level.page>total)return Object.keys(level.choices).length===total?'Return':'Unfinished path';
 return 'Step '+level.page+' of '+total;
}
function savedPosition(s,i){
 return chapters[i].sign+' · '+stepLabel(s.levels[i],chapters[i].orders.length);
}
async function readJourney(file){
 openPanel('Load journey','<div class="journeyCheck" role="status"><h2>Opening your journey…</h2></div>',journeyFiles);
 // Closing or leaving this view invalidates any outstanding file or chapter read.
 let pending=true;
 disposePanel=()=>{pending=false};
 const failed=message=>{
  if(!pending)return;
  openPanel('Load journey','<section class="journeyCheck"><h2>Journey not loaded</h2>'+
   '<p role="alert">'+message+' Your current journey is unchanged.</p>'+
   button('tryFile','Choose another file')+'</section>',journeyFiles);
  click('tryFile',()=>{journeyFiles();$('upload').click()});
 };
 let text,s;
 try{text=await file.text()}catch{return failed('This file could not be read. Try a local copy.')}
 if(!pending)return;
 try{s=restorePortable(JSON.parse(text.replace(/^\uFEFF/,'')))}catch{
  return failed('Choose a compatible Hercules journey JSON file saved from the Journal.');
 }
 try{await hydrateJourney(s)}catch{
  return failed('A required Gate could not be opened. Check your connection or the extracted game folder.');
 }
 if(!pending)return;
 const i=s.active,level=s.levels[i],totals=journeyTotals(s);
 const later=s.levels.reduce((last,l,k)=>k>last&&l.furthest>0?k:last,i);
 const replay=level.unlockedRays.length>0&&level.page<chapters[i].pages.length-1&&
  chapters[i].orders.some((_,n)=>level.choices[n+1]==null);
 const position=esc(savedPosition(s,i));
 openPanel('Load journey','<section class="journeyCheck"><h2>Load this journey?</h2>'+
  '<p class="summary">'+position+'<br>'+totals+'</p>'+
  (replay?'<p>This save opens during a replay. Your earlier discoveries and paintings are still in the Gallery.</p>':'')+
  '<p>Loading replaces the current journey in this browser. Save a copy first if you want to keep it.</p>'+
  '<div class="actions">'+button('yes','Load selected save')+
  (later>i?'<button class="pill" id="loadLater">Load at '+esc(savedPosition(s,later))+'</button>':'')+
  '<button class="pill" id="no">Cancel</button></div></section>',journeyFiles);
 function accept(index){
  allowSaveAfterImport();reviewing=false;journey=s;use(index);shut();syncAddress(true);
  draw(true,'Journey loaded · '+savedPosition(s,index)+' · '+totals);
 }
 click('no',journeyFiles);
 click('yes',()=>accept(i));
 if(later>i)click('loadLater',()=>accept(later));
}
function restart(){
 openPanel('Replay '+signName(),'<h2>Walk the path of '+signName()+' again?</h2><p>Replay clears the choices and current path in this labour. Your collected symbols, written reflections, open Gates and illustrated endings will stay. Save your journey first if you want to keep an exact copy of this path.</p><div class="actions"><button class="pill" id="cancel">Keep playing</button><button class="primary" id="again">Replay the labour</button></div>');
 click('cancel',shut);
 click('again',()=>{
  reviewing=false;state.page=0;state.revisit=false;state.choices={};state.chain=[];state.order=[];
  state.displayOrders=freshDisplayOrders(orders.length,state.displayOrders);
  shut();draw(true);
 });
}
click('sky',celestial);click('symbols',()=>quality());click('book',journal);click('heavens',openConstellation);


// transitions.js
// One persistent stage. The page address tracks the Gate, while the
// local-file reader stays on its original path to retain browser storage.
let busy=false,backlog=false;
function addressIndex(){
 const key=location.hash.slice(1)||location.pathname.split('/').pop().replace(/\.html$/,'');
 return catalog.findIndex(c=>c.slug===key);
}
function syncAddress(replace=false){
 document.title='Hercules · '+chapter.number+' · '+chapter.sign+' · '+chapter.subtitle;
 if(!window.history)return;
 const url=location.protocol==='file:'?'#'+chapter.slug:chapter.slug+'.html'+location.search;
 try{
  const action=replace||addressIndex()===state.active?'replaceState':'pushState';
  window.history[action]({labour:chapter.slug},'',url);
 }catch{/* Some local file hosts disable the history API. The reader still works. */}
}
function motionEnabled(){
 return typeof $('painting').animate==='function'&&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function destinationArt(i){
 const level=journey.levels[i],c=chapters[i],book=books[i][0],page=level.page;
 const slot=c.orders[page-1];
 if(slot!=null&&level.choices[page]!==undefined&&clean(level.answers[slot])&&!level.revisit)
  return book.artwork[book.ids[slot]];
 const ending=page===c.pages.length-1?outcome(c,level.choices).winner?.ending:null;
 return artFiles[(ending?.art||c.pages[page].art).file];
}
async function warmPicture(i){
 if(typeof Image!=='function')return;
 const image=new Image();
 image.src=destinationArt(i);
 if(image.decode){
  let wake;
  try{
   await Promise.race([image.decode(),new Promise(resolve=>{wake=setTimeout(resolve,2000)})]);
  }catch{/* The accessible passage remains readable when an image fails. */}
  finally{clearTimeout(wake)}
 }
}
function arrive(i,replace=false){
 reviewing=false;
 shut();use(i);syncAddress(replace);draw(true);
}
function transitFrames(opening,delta=0){
 const duration=opening?460:310;
 const easing=opening?'cubic-bezier(.16,.67,.2,1)':'cubic-bezier(.56,.05,.79,.48)';
 const animate=(id,full,closed)=>{
  const frames=opening?[closed,full]:[full,closed];
  return $(id).animate(frames,{duration,easing,fill:'both'});
 };
 // Turn the illumination like a leaf. The corners are always present at rest.
 const plane=[{clipPath:'inset(0% 0% 0% 0%)',opacity:1},
  {clipPath:opening?'inset(0% 0% 0% 100%)':'inset(0% 100% 0% 0%)',opacity:0}];
 const fade=[{opacity:1},{opacity:0}];
 const animations=[
  animate('painting',...plane),animate('spark',...plane),
  animate('iris',{transform:'translateX('+(opening?'-':'')+'50%)',opacity:0},
   {transform:'translateX('+(opening?'':'-')+'50%)',opacity:.8}),
  animate('story',{opacity:1,transform:'translateX(0px)'},
   {opacity:0,transform:'translateX('+(opening?'14':'-14')+'px)'}),
  animate('under',...fade),animate('steps',...fade)
 ];
 if(delta)animations.push(animate('theatre',{transform:'translateY(0)'},{transform:'translateY('+delta+'px)'}));
 return animations;
}
async function aperture(i){
 shut();
 window.scrollTo(0,0);
 const oldTop=$('frame').getBoundingClientRect().top;
 document.documentElement.classList.add('crossing');
 let animations=[];
 try{
  animations=transitFrames(false);
  await Promise.allSettled(animations.map(a=>a.finished));
  arrive(i);
  const delta=oldTop-$('frame').getBoundingClientRect().top;
  animations.forEach(a=>a.cancel());
  animations=transitFrames(true,delta);
  await Promise.allSettled(animations.map(a=>a.finished));
 }finally{
  animations.forEach(a=>a.cancel());
  document.documentElement.classList.remove('crossing');
 }
}
async function crossGate(i){
 if(busy||!canOpen(i)||!chapters[i])return;
 if(i===state.active){shut();syncAddress(true);return}
 const animate=motionEnabled();
 if(loaded(i)&&!animate){arrive(i);return}
 busy=true;
 document.body.inert=true;
 document.documentElement.classList.add('gateLoading');
 const alreadyOpen=modal.open;
 if(alreadyOpen)modal.inert=true;
 let failure=false;
 try{
  await getLabour(i);
  if(animate)await warmPicture(i);
  if(animate)await aperture(i);
  else arrive(i);
 }catch{
  if(!loaded(i))failure=true;
  else if(state.active!==i)arrive(i);
 }finally{
  document.documentElement.classList.remove('gateLoading');
  document.body.inert=false;
  if(alreadyOpen)modal.inert=false;
  busy=false;
 }
 if(failure){
  syncAddress(true);
  openPanel('The Gate is waiting','<h2>'+esc(catalog[i].sign)+'</h2><p>The chapter could not be opened. Check your connection or extract the complete game folder. Your place in '+esc(chapter.sign)+' is safe.</p>'+button('retryGate','Try again'),celestial);
  click('retryGate',()=>jump(i,true));
 }else $('story').focus({preventScroll:true});
 if(backlog){const next=backlog.i;backlog=false;followAddress(next)}
}
function followAddress(i){
 if(busy){backlog={i};return}
 if(i<0||!canOpen(i)){syncAddress(true);return}
 if(i===state.active){shut();return}
 jump(i);
}
async function startReader(){
 try{
  const entry=window.entryLabour;
  if(entry){
   const i=catalog.findIndex(item=>item.slug===entry.chapter.slug);
   registerLabour(i,entry);
  }
  if(needed(journey).length)await hydrateJourney(journey);
 }catch{
  $('story').innerHTML='<h1>One Gate is missing</h1><p>Keep this edition’s pages, shared folder and assets together. Reopen the game after restoring those files. Your save is unchanged.</p>'+button('retryBoot','Reopen the game');
  click('retryBoot',()=>location.reload());
  document.querySelectorAll('header button,footer button').forEach(el=>el.disabled=true);
  return;
 }
 use(journey.active);
 const requested=window.history?addressIndex():-1;
 draw();
 syncAddress(true);
 if(requested>=0&&requested!==state.active){
  if(canOpen(requested))jump(requested);
  else{
   openPanel('A sealed Gate','<h2>'+esc(catalog[requested].sign)+'</h2><p>Collect at least half the symbols in each preceding labour to open this Gate. If you have already reached it, load your saved journey in the journal.</p><div class="actions">'+button('lockedWheel','Celestial wheel')+'<button class="pill" id="lockedLoad">Load journey</button></div>');
   click('lockedWheel',celestial);click('lockedLoad',journal);
  }
 }
 trackReading(requested<0||requested===state.active);
 window.addEventListener('popstate',()=>followAddress(addressIndex()));
}
