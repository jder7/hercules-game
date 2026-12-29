'use strict';
// The reader calls this after drawing a page. Normal play does no diagnostic
// work. Only authored choices are inspected, never the text of a journal.
function refreshDebug(){
 if(typeof location==='undefined'||!/(?:^\?|&)debug=1(?:&|$)/.test(location.search))return;
 const c=chapter,s=state,n=s.page,choices=s.choices,here=c.pages[n];
 const pages=c.pages.slice(1,-1),active=s.active;
 const report=outcome(c,choices),total=pages.length,answered=total-report.unanswered.length;
 const earned=s.lastRay,prior=s.lastChoices||{},saved=Object.keys(prior).length?outcome(c,prior).winner:null;
 const matches=saved&&report.winner&&pages.every((_,j)=>prior[j+1]===choices[j+1]);
 let panel=document.getElementById('debugPanel');
 if(!panel){
  panel=document.createElement('aside');
  panel.id='debugPanel';
  panel.tabIndex=-1;
  panel.setAttribute('aria-labelledby','debugTitle');
  document.body.appendChild(panel);
  // Use buttons so that a jump cannot change the Gate in the URL fragment.
  const header=document.querySelector?.('header');
  if(header){
   const jump=document.createElement('button');
   jump.id='debugJump';
   jump.textContent='Debug panel ↓';
   jump.setAttribute('aria-controls','debugPanel');
   jump.onclick=()=>{
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
   };
   header.after(jump);
  }
 }
 const scene=i=>c.prefix+String(i).padStart(2,'0');
 const token=(i,k)=>scene(i)+(Number.isInteger(k)?'ABC'[k]:'');
 // Screen positions are transient. All rules continue to use the authored ID.
 const orderFor=(i,old=false)=>answerOrder(s,i,old);
 const position=(i,k,old=false)=>'Position '+(orderFor(i,old).indexOf(k)+1)+' · '+token(i,k);
 const ordersLine=(i,old=false)=>orderFor(i,old).map(k=>token(i,k)).join(' → ');
 const model=typeof answerAudit==='undefined'?null:answerAudit;
 const comparisons=i=>model?.pairs[scene(i)]||{};
 const colour=id=>rays[id-1].color;
 const number=id=>roman[id-1];
 const name=id=>number(id)+' · '+esc(rays[id-1].name);
 const points=r=>r.points+' / '+r.capacity;
 const percent=r=>(r.strength*100).toFixed(1)+'%';
 const codebook=typeof lifeLaws==='undefined'?{}:lifeLaws;
 const route=map=>pages.flatMap((_,i)=>Number.isInteger(map[i+1])?[token(i+1,map[i+1])]:[]).join(' · ');
 const label=r=>'Department '+name(r.ending.ray);
 const score=r=>label(r)+' · '+points(r)+' ('+percent(r)+')';
 const tone=id=>'<i aria-hidden="true" style="--ink:'+colour(id)+'"></i>';
 const disclosure=(id,title,content,expanded=false)=>{
  const wasOpen=document.getElementById(id)?.open??expanded;
  return '<details id="'+id+'"'+(wasOpen?' open':'')+'><summary>'+title+'</summary>'+content+'</details>';
 };
 function branch(i,map){
  const source=c.pages[i].branch?.from;
  if(!source)return '';
  const variation=variantFor(c,i,map);
  return variation?'Branch from '+token(source,map[source])+' · '+esc(variation.lead):
   'Default branch · '+scene(source)+' unanswered';
 }
 function laws(option){
  const titles=(option.laws||[]).map(id=>'Law '+esc(id)+(codebook[id]?' · '+esc(codebook[id]):''));
  if(!titles.length&&!option.lawNote)return '';
  return '<div class="dbgLaw"><strong>'+titles.join(' &nbsp; / &nbsp; ')+'</strong>'+
   (option.lawNote?'<p>'+esc(option.lawNote)+'</p>':'')+'</div>';
 }
 function contributions(result,i,option){
  // Read the resolver's actual hits, including both weights, in option order.
  return option.rays.map((id,k)=>{
   const row=result.rows.find(r=>r.ending.ray===id);
   const hit=row.hits.find(h=>h.n===i);
   return '<div class="dbgHit">'+tone(id)+'<div><b>'+(k?'Supporting':'Primary')+
    ' · '+name(id)+' · +'+hit.points+'</b>'+(hit.motive?'<p>'+esc(hit.motive)+'</p>':'')+'</div></div>';
  }).join('')+laws(option);
 }
 function resolution(result){
  const best=result.rows[0];
  if(!best.points)return 'No decisions yet. No department leads.';
  let tied=result.rows.filter(r=>r.points*best.capacity===best.points*r.capacity);
  if(tied.length===1)return 'The highest exact fraction stands alone.';
  // The resolver already sorted these rows. Explain which fields actually
  // separate the first row from other rows tied on its exact fraction.
  const ids=tied.map(r=>number(r.ending.ray));
  const reasons=[];
  for(const [get,why] of [
   [r=>r.paired,'a matched bonus pair'],
   [r=>r.primary,'more primary choices'],
   [r=>r.recent,'the latest contributing scene'],
   [r=>r.ending.ray,'the lower department number']
  ]){
   const keep=tied.filter(r=>get(r)===get(best));
   if(keep.length<tied.length)reasons.push(why);
   tied=keep;
   if(tied.length===1)break;
  }
  return 'Exact tie between departments '+ids.join(', ')+'. Department '+number(best.ending.ray)+
   ' leads through '+reasons.join(', then ')+'.';
 }
 function pair(row){
  const names=row.ending.link.map(([i,k])=>{
   const selected=choices[i],needed=token(i,k);
   if(selected===k)return '<span class="dbgMet">'+needed+' matched</span>';
   if(selected===undefined)return '<span>'+needed+' open</span>';
   return '<span>'+needed+' needs a change from '+token(i,selected)+'</span>';
  });
  return '<div class="dbgPair">'+names.join(' · ')+'</div>';
 }
 function standing(row){
  const id=row.ending.ray;
  return '<li style="--ink:'+colour(id)+'"><div class="dbgRank">'+tone(id)+'<b>'+name(id)+'</b>'+
   '<span>'+points(row)+' &nbsp; '+percent(row)+'</span></div>'+
   '<div class="dbgTrack" aria-hidden="true"><div style="width:'+(100*row.strength)+'%"></div></div>'+
   '<div class="dbgMeta">'+row.primary+' primary · '+(row.hits.length-row.primary)+' supporting · '+
   (row.recent?'last at '+scene(row.recent):'no hits')+' · '+
   (row.paired?'<strong class="dbgMet">Pair +2</strong>':'Pair +0')+'</div>'+pair(row)+'</li>';
 }
 function positionSummary(){
  const show=rows=>rows.map(value=>'<td>'+value+'</td>').join('');
  const totals=[0,0,0],selected=[0,0,0],counts=rays.map(()=>[0,0,0]);
  for(let i=1;i<=total;i++){
   orderFor(i).forEach((key,position)=>{
    counts[c.pages[i].options[key].rays[0]-1][position]++;
    totals[position]++;
    if(choices[i]===key)selected[position]++;
   });
  }
  return '<p class="dbgQuiet">Counts include all scheduled questions in this labour. Each cell counts how often a department is primary in that position. The last row counts actual selections so far.</p>'+
   '<div class="dbgTable"><table><thead><tr><th>Primary department</th><th>1st</th><th>2nd</th><th>3rd</th></tr></thead><tbody>'+
   counts.map((row,id)=>'<tr><th scope="row">'+tone(id+1)+name(id+1)+'</th>'+show(row)+'</tr>').join('')+
   '</tbody><tfoot><tr><th scope="row">All options</th>'+show(totals)+'</tr>'+
   '<tr><th scope="row">Selected</th>'+show(selected)+'</tr></tfoot></table></div>'+
   '<p class="dbgQuiet">Letters always refer to the original answers. The order changes on replay. A previously saved choice from the fixed-order edition retains its original position.</p>';
 }
 function orderView(i){
  const prefix=scene(i);
  const selected=choices[i];
  const cards=orderFor(i).map(k=>{
   const option=c.pages[i].options[k];
   return '<li'+(k===selected?' class="dbgSelected"':'')+'><div class="dbgMeta">'+position(i,k)+
    (k===selected?' · Selected':'')+'</div><p class="dbgAnswer">'+esc(option.answer)+'</p>'+
    option.rays.map((id,j)=>'<div>'+tone(id)+(j?'Supporting':'Primary')+' · '+name(id)+' · +'+(2-j)+'</div>').join('')+'</li>';
  }).join('');
  const order='<h3>'+prefix+' · Display order</h3><div class="dbgQuiet">'+esc(questionAt(c,i,choices))+'</div>'+
    '<ol class="dbgCompare">'+cards+'</ol>';
  if(!model)return order;
  const values=comparisons(i);
  const rows=['AB','AC','BC'].map(pair=>{
   const [a,b]=Array.from(pair,letter=>'ABC'.indexOf(letter));
   const entry=values[pair]||{}, score=entry.cosine;
   return '<li><div class="dbgRank dbgPairScore"><b>'+prefix+pair[0]+' ↔ '+prefix+pair[1]+
    '</b><span>'+(Number.isFinite(score)?score.toFixed(3):'Pending')+'</span></div>'+
    '<div class="dbgQuiet">Positions '+(orderFor(i).indexOf(a)+1)+' and '+(orderFor(i).indexOf(b)+1)+'</div>'+
    (entry.note?'<p><strong class="'+(entry.relation==='close'?'dbgCheck':'dbgMeta')+'">'+
     esc(entry.relation[0].toUpperCase()+entry.relation.slice(1))+'</strong> · '+esc(entry.note)+'</p>':'')+'</li>';
  }).join('');
  return order+
    '<h4>Semantic similarity</h4><p class="dbgQuiet">'+
    (model?.model?esc(model.model)+' · Cosine from −1 to 1. Higher values mean closer wording. ':'')+
    'The notes compare intended actions. Neither measure changes the points.</p>'+
    '<ol class="dbgCompare">'+rows+'</ol>';
 }
 function step(p,j){
  const i=j+1,option=p.options[choices[i]],from=branch(i,choices);
  const old=prior[i];
  const change=Number.isInteger(old)?'<p class="dbgQuiet">Last return · '+position(i,old,true)+
   ' · '+ordersLine(i,true)+'</p>':'';
  return '<li'+(i===n?' aria-current="step"':'')+'><div class="dbgMeta">'+token(i,choices[i])+
   ' · '+esc(p.title)+(i===n?' · Current scene':'')+'</div>'+
   '<p class="dbgQuiet">Order · '+ordersLine(i)+'</p>'+change+
   (option?'<strong class="dbgMet">'+position(i,choices[i])+'</strong>':'')+
   (from?'<p class="dbgQuiet">'+from+'</p>':'')+
   '<h4>'+esc(questionAt(c,i,choices))+'</h4>'+
   (option?'<p class="dbgAnswer">“'+esc(option.answer)+'”</p>'+contributions(report,i,option):
    '<p class="dbgQuiet">Unanswered</p>')+'</li>';
 }
 function inspect(i){
  // This is a counterfactual only. Never assign to a journey, save or draw.
  const alternatives=orderFor(i).map(k=>{
   const opt=c.pages[i].options[k];
   const variant={...choices,[i]:k};
   const test=outcome(c,variant),top=test.rows[0];
   const bonuses=test.rows.flatMap(row=>{
    const id=row.ending.ray;
    if(report.rows.find(r=>r.ending.ray===id).paired===row.paired)return [];
    return ['Department '+number(id)+(row.paired?' gains 2':' loses 2')];
   });
   const effects=pages.flatMap((page,j)=>page.branch?.from===i?
    ['<p class="dbgQuiet">'+scene(j+1)+' · '+esc(questionAt(c,j+1,variant))+'</p>']:[]);
   return '<li'+(choices[i]===k?' class="dbgSelected"':'')+'><b class="dbgMeta">'+position(i,k)+
    (choices[i]===k?' · Current choice':'')+'</b><p class="dbgAnswer">“'+esc(opt.answer)+'”</p>'+
    contributions(test,i,opt)+'<div class="dbgForecast"><b>'+(test.winner?'Projected ending':'Provisional lead')+
    '</b><p>'+score(top)+'</p>'+(test.winner?'<p>'+esc(top.ending.title)+'</p>':'')+
    '<p class="dbgQuiet">'+resolution(test)+'</p>'+
    (bonuses.length?'<p>Bonus change · '+bonuses.join(' · ')+'</p>':'')+effects.join('')+'</div></li>';
  });
  document.getElementById('debugOptions').innerHTML=(i===n?'':orderView(i))+
   '<h4>Effect of each alternative</h4><ol class="dbgCompare">'+alternatives.join('')+'</ol>';
 }
 const currentBranch=branch(n,choices);
 const checkpoint=earned?'Department '+name(earned)+' · '+esc(c.endings[earned-1].title)+
  (saved?' · '+points(saved)+' ('+percent(saved)+')':' · Earlier choice details unavailable'):'No return earned yet';
 const progress=scores(),after=active+1;
 const open=zodiac.flatMap(([sign],i)=>canOpen(i,progress)?[esc(sign)+(isPreview(i)?' (preview)':'')]:[]);
 const gate=c.finalGate?'Last Gate · '+(conclusionReady()?'final revelation open':'complete every collection and return'):
  esc(zodiac[after][0])+(canOpen(after,progress)?' open':' locked')+' · '+target(active)+' symbols required';
 const stage=!answered?(earned?'Replay · no new choices':'No choices yet'):
  matches?(n===total+1?'Committed at the return':'Matches the last return'):
  report.winner?'Provisional · ready to return':earned?'Replay · provisional lead':'Provisional lead';
 const focus=here.options?n:report.unanswered[0]??total;
 const picker=pages.map((p,j)=>'<option value="'+(j+1)+'"'+(j+1===focus?' selected':'')+'>'+
  scene(j+1)+' · '+esc(p.title)+'</option>').join('');
 const compare=disclosure('debugCompare','Compare the three possible answers',
  '<p>Compare the effect of each choice without changing your saved journey.</p>'+
  '<label for="debugPick">Scene to inspect</label><select id="debugPick">'+picker+'</select>'+
  '<div id="debugOptions" aria-live="polite"></div>');
 const trace=disclosure('debugTrace','Answer trace · '+answered+' of '+total+
  ' decisions','<ol class="dbgSteps">'+pages.map(step).join('')+'</ol>',true);
 panel.innerHTML='<div class="dbgTop"><div class="dbgMeta">Debug · Chapter '+number(active+1)+' · '+esc(c.sign)+'</div>'+
  '<button id="debugBack">Back to game ↑</button></div>'+
  '<h2 id="debugTitle">'+scene(n)+' · '+esc(here.title)+'</h2>'+
  '<p>'+(currentBranch||'Main path')+'</p>'+
  '<p class="dbgQuiet">'+countLevel(active)+' / '+total+' symbols · '+gate+'</p>'+
  '<p class="dbgQuiet">Open Gates · '+open.join(', ')+'</p>'+
  '<dl class="dbgSummary"><div><dt>'+stage+'</dt><dd>'+(answered?score(report.rows[0]):'Waiting for a choice')+
  '</dd><dd class="dbgQuiet">'+resolution(report)+'</dd></div>'+
  '<div><dt>Last earned return</dt><dd>'+checkpoint+'</dd><dd class="dbgQuiet">'+
  (route(prior)||'No recorded route')+'</dd></div></dl>'+
  (here.options?orderView(n):'')+
  disclosure('debugDistribution','Answer positions across '+esc(c.sign),positionSummary())+
  '<h3>Department scores</h3>'+
  '<p class="dbgQuiet">Each choice adds 2 primary points and 1 supporting point. Each matched pair adds 2 once. '+
  'The reference total adds the strongest contribution per scene and the possible bonus. A pair can require a weaker option. '+
  'The game compares exact fractions before rounding.</p>'+
  '<ol class="dbgRanks">'+report.rows.map(standing).join('')+'</ol>'+
  '<p class="dbgQuiet">Ties favour a matched pair, then more primary choices, the latest contributing scene and the lower department number. '+
  'Private reflections are excluded.</p>'+compare+trace;
 document.getElementById('debugBack').onclick=()=>{
  document.getElementById('debugJump')?.focus({preventScroll:true});
  window.scrollTo(0,0);
 };
 const select=document.getElementById('debugPick');
 select.onchange=()=>inspect(Number(select.value));
 const box=document.getElementById('debugCompare');
 box.ontoggle=()=>{if(box.open)inspect(Number(select.value))};
 if(box.open)inspect(focus);
}
