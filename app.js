import {createAttachments} from './attachments.js?v=38';
import {importHubMaps} from './migration.js?v=38';
await importHubMaps();
import './install.js?v=38';
import {fresh,validate,uid,detachBranch,attachBranch,path,resetPlacement,toggleBranch,resetMapColors,resetMapPlacements,clipboardColor} from './model.js?v=38';
import {createScene,createNotebooks} from './scene.js?v=38';
import {attachSwipe} from './swipe-sheet.js?v=38';
import {createCloud} from './cloud.js?v=38';
import {markdownZip} from './export.js?v=38';
const previewNamespace=location.pathname==='/preview/mindmaps-files32/'?'mindmap.files32':location.pathname==='/preview/mindmaps-keyboard31/'?'mindmap.keyboard31':location.pathname==='/preview/mindmaps-editor30/'?'mindmap.editor30':location.pathname==='/preview/mindmaps-tools29/'?'mindmap.tools29':location.pathname==='/preview/mindmaps-cloud28/'?'mindmap.cloud-preview28':null;
const $=s=>document.querySelector(s),key=previewNamespace?previewNamespace+'.maps':'mindmaps-preview-v1',status=$('#save-status');let data,loadError=false,failedRaw=null,uiReady=false;
const cloudEnabled=location.pathname==='/mindmap/'||Boolean(previewNamespace);
const statusText={saved:'Сохранено на сервере',syncing:'Синхронизация…',pending:'На устройстве · отправка…',offline:'Без связи · копия на устройстве',auth:'Войди в хаб · копия на устройстве',local:'Сохранено на устройстве',conflict:'Сохранено · есть копия изменений','local-error':'Не сохранено · скачай копию','metadata-error':'Ошибка синхронизации · скачай копию',rejected:'Сервер не принял копию · скачай JSON'};
const cloud=createCloud({key,metaKey:previewNamespace?previewNamespace+'.meta':'mindmap.cloud.v1',enabled:cloudEnabled,canSync:()=>!uiReady||(!searchRoute&&!drag&&!scene.busy&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]')),onStatus:state=>{status.textContent=statusText[state]+(status.dataset.migration==='pending'?' · перенос из хаба ожидается':'');$('#menu-status small').textContent=statusText[state];$('#status-login').hidden=state!=='auth'},beforeMerge:()=>{if(uiReady&&!notebooks.flush())throw Error('draft_not_persisted')},onData:next=>{if(!uiReady)return;closeSearch(false);data=next;history=[];scene.reset();render()}});
try{const raw=localStorage.getItem(key);failedRaw=raw;const local=raw?validate(JSON.parse(raw)):null;data=await cloud.start(local)}catch{data=fresh();loadError=true;status.textContent='Ошибка чтения · скачай копию';cloud.stop()}
export const VERSION=38;$('#version').textContent='Версия '+VERSION;
let copiedColor=null;
let keyboardOpen=false,keyboardOwner=null,keyboardShift={x:0,y:0},normalHeight=window.visualViewport?.height||innerHeight,viewportWidth=innerWidth;
let searchRoute=null;
let history=[],zoom=1,pan={x:0,y:0},contextId=null,job=null,contextSerial=0,contextFrame=0,contextClosing=false,contextSource=null;
const current=()=>data.maps.find(m=>m.id===data.currentMap);
const notebooks=createNotebooks({getMap:current,element,save,onChange:()=>render(),getKeyboardNote:()=>keyboardOpen&&keyboardOwner?.map===current().id?keyboardOwner.node:null});
const attachments=createAttachments({getMap:current,getAccount:()=>cloud.metadata?.account,enabled:cloudEnabled,prepare:async()=>{if(!notebooks.flush())throw Error('Не удалось сохранить конспект.');await cloud.sync(true)},save,onChange:()=>render()});
const scene=createScene({getMap:current,bindNode,element,onFrame:(points,frame)=>{if(!searchRoute){notebooks.draw(points,frame);attachments.draw(points,frame)}},getLayoutHeight:()=>keyboardOpen?normalHeight-$('header').offsetHeight:null});

function save(){if(loadError){status.textContent='Ошибка чтения · скачай копию';return false}return cloud.save(data)}
function element(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function focus(id,remember=true,expand=true){if(scene.busy)return;zoom=1;const m=current();if(!m.nodes.some(n=>n.id===id))return;if(m.focus!==id&&remember)history.push(m.focus);if(expand)m.expanded=[...new Set([...(m.expanded||[]),...path(m,m.focus).map(n=>n.id),...path(m,id).map(n=>n.id)])];m.focus=id;clearKeyboardShift();keyboardOwner=null;pan={x:0,y:0};hideContext();save();render(true)}
function render(animate=false){
 const m=current(),n=m.nodes.find(v=>v.id===m.focus);
 if(searchRoute){
  const shift=searchRoute.reading?Math.min(0,68-canvas.clientHeight/2):0;
  scene.render({animate,pan:{x:0,y:shift},zoom:1,route:searchRoute});
  if(searchRoute.titleHit)markTitle(searchRoute.titleHit);
 }else scene.render({animate,pan,zoom});

}

function activateNode(id){if(scene.busy)return;hideContext();toggleBranch(current(),id);if(id===current().focus){save();render(true)}else focus(id,true,false)}
function bindNode(b,id){
 b.onclick=e=>{if(e.detail===0)activateNode(id)};
 b.oncontextmenu=e=>{e.preventDefault();if(!scene.busy&&!drag)openContext(id,b)};
}
function showNote(id){hideContext();notebooks.toggle(id)}
function openContext(id,b){
 if(!b||contextId===id)return;
 window.getSelection()?.removeAllRanges();
 cancelAnimationFrame(contextFrame);
 const token=++contextSerial,box=$('#context'),r=b.getBoundingClientRect();
 contextClosing=false;contextId=id;contextSource=id;box.hidden=true;
 const bounds=canvas.getBoundingClientRect(),margin=120;
 const fit=(value,start,size)=>start+Math.max(Math.min(margin,size/2),Math.min(size-margin,value-start));
 const cx=r.x+r.width/2,cy=r.y+r.height/2;
 const x=fit(cx,bounds.left,bounds.width);
 const tools=$('#map-tools').getBoundingClientRect();
 const bottom=x-100<tools.right?Math.min(bounds.bottom,tools.top):bounds.bottom;
 const y=fit(cy,bounds.top,bottom-bounds.top);
 const dx=x-cx,dy=y-cy,initial={...pan},start=performance.now();
 const duration=Math.hypot(dx,dy)<.5||matchMedia('(prefers-reduced-motion:reduce)').matches?0:180;
 function move(now){
  if(token!==contextSerial||contextId!==id)return;
  const t=duration?Math.min(1,(now-start)/duration):1,k=t*t*(3-2*t);
  if(dx||dy){
   pan={x:initial.x+dx*k,y:initial.y+dy*k};
   render();
  }
  if(t<1){contextFrame=requestAnimationFrame(move);return}
  revealContext(box,x,y);
 }
 move(start);
}
function revealContext(box,x,y){
 box.hidden=false;box.inert=false;box.style.pointerEvents='';box.style.left=x+'px';box.style.top=y+'px';
 for(const [i,button] of [...box.querySelectorAll('button')].entries()){
  button.style.animation='';button.style.transform='';button.style.opacity='';const angle=-Math.PI/2+i*2*Math.PI/box.querySelectorAll('button').length;button.setAttribute('role','menuitem');
  button.style.setProperty('--action-x',Math.cos(angle)*80+'px');button.style.setProperty('--action-y',Math.sin(angle)*80+'px');
  button.style.setProperty('--origin-x','0px');button.style.setProperty('--origin-y','0px');button.style.animationDelay=i*30+'ms';
 }
}
function hideContext(){
 const box=$('#context');contextId=null;if(box.hidden){cancelAnimationFrame(contextFrame);return}if(contextClosing)return;contextClosing=true;box.inert=true;box.style.pointerEvents='none';const token=++contextSerial,rect=box.getBoundingClientRect(),source=contextSource,items=[...box.querySelectorAll('button')].map(button=>{const style=getComputedStyle(button),matrix=new DOMMatrixReadOnly(style.transform);const item={button,x:matrix.e,y:matrix.f,scale:Math.hypot(matrix.a,matrix.b),opacity:+style.opacity};button.getAnimations().forEach(a=>a.cancel());button.style.animation='none';return item}),start=performance.now(),duration=210;
 function frame(now){if(token!==contextSerial)return;const node=document.querySelector('.node[data-id="'+CSS.escape(source)+'"]'),r=node?.getBoundingClientRect(),x=r?r.x+r.width/2-rect.x:0,y=r?r.y+r.height/2-rect.y:0,t=Math.min(1,(now-start)/duration),ease=t*t*(3-2*t);
  for(const item of items){item.button.style.transform='translate('+(item.x+(x-item.x)*ease)+'px,'+(item.y+(y-item.y)*ease)+'px) scale('+(item.scale*(1-.65*ease))+')';item.button.style.opacity=item.opacity*(1-ease)}
  if(t<1)contextFrame=requestAnimationFrame(frame);else{box.hidden=true;contextClosing=false;box.style.pointerEvents=''}
 }frame(start);
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#context,.node'))hideContext()});document.addEventListener('keydown',e=>{if(e.key==='Escape')hideContext()});
for(const b of $('#context').querySelectorAll('button'))b.onclick=()=>{const id=contextId;hideContext();if(b.dataset.action==='reset'){if(loadError)return;resetPlacement(current(),current().focus,id);validate(data);save();render(true)}else if(b.dataset.action==='note')showNote(id);else if(b.dataset.action==='files')attachments.open(id);else if(b.dataset.action!=='cancel')edit(b.dataset.action,id)};
function edit(action,id){if(loadError){alert('Не удалось прочитать сохранение. Скачай его копию через меню. Изменения заблокированы, чтобы сохранить исходные данные.');return}const m=current(),n=m.nodes.find(v=>v.id===id),fields=$('#fields');job={action,id};fields.replaceChildren();$('#clear-note').hidden=action!=='note';$('#form-error').textContent='';$('#submit').textContent=action==='add'?'Добавить тему':'Сохранить';
 const titles={add:'Новая тема',rename:'Название темы',note:'Конспект темы',color:'Цвет темы',newmap:'Новая карта',mapname:'Название карты'};$('#dialog-title').textContent=titles[action];
 const label=element('label',action==='note'?n.title:action==='color'?'Свой цвет':'Название');label.htmlFor='value';if(action!=='add')fields.append(label);let input;
 input=element(action==='note'?'textarea':'input');input.maxLength=action==='note'?20000:120;input.value=action==='note'?n.note:action==='rename'?n.title:action==='mapname'?m.title:'';if(action!=='note')input.required=true;if(action==='add')input.setAttribute('aria-label','Название новой темы');
 if(action==='note')input.placeholder='Что это такое, где применяется, важные мысли…';input.id='value';fields.append(input);
 if(action==='color'){
  label.remove();input.type='hidden';input.value=n.color||'#e8f0e8';
  const scopeLabel=element('label','Применить к');scopeLabel.htmlFor='color-scope';const scope=element('select');scope.id='color-scope';for(const [value,title]of [['one','Этой теме'],['all','Всем темам карты']]){const option=element('option',title);option.value=value;scope.append(option)}fields.append(scopeLabel,scope);
  const selectedLabel=element('label','Выбранный цвет');selectedLabel.htmlFor='selected-color';const selected=element('output',undefined,'selected-color');selected.id='selected-color';fields.append(selectedLabel,selected);
  const clipboardActions=element('div',undefined,'color-clipboard-actions'),copy=element('button','Скопировать цвет'),paste=element('button','Вставить цвет'),feedback=element('p',undefined,'color-clipboard-status');
  copy.id='color-copy';paste.id='color-paste';copy.type=paste.type='button';feedback.id='color-clipboard-status';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
  copy.onclick=async()=>{const color=clipboardColor(input.value);if(!color)return;copiedColor=color;try{await navigator.clipboard.writeText(color);feedback.textContent='Цвет '+color+' скопирован'}catch{feedback.textContent='Цвет '+color+' скопирован внутри приложения'}};
  paste.onclick=async()=>{let text;try{text=await navigator.clipboard.readText()}catch{if(!copiedColor){feedback.textContent='Нет доступа к буферу. Сначала скопируй цвет в приложении.';return}text=copiedColor}
   if(!input.isConnected||!$('#dialog').open)return;const color=clipboardColor(text);if(!color){feedback.textContent='В буфере нет цвета. Нужен HEX, например #76c6ae, или RGB.';return}input.value=color;input.dispatchEvent(new Event('input'));feedback.textContent='Вставлен цвет '+color+' · нажми «Сохранить»';
  };
  clipboardActions.append(copy,paste);fields.append(clipboardActions,feedback);
  const picker=createColorPicker(input,()=>{job.defaultColor=false});fields.append(picker);
  const reset=element('button','Вернуть стандартный цвет','color-reset');reset.type='button';reset.onclick=()=>{input.value='#e8f0e8';input.dispatchEvent(new Event('input'));job.defaultColor=true};fields.append(reset);
 }
 $('#dialog').showModal();if(action==='note'){input.addEventListener('input',sizeNote);sizeNote()}setTimeout(()=>action==='color'?$('#color-scope').focus():input.focus(),30);
}
$('#form').onsubmit=e=>{e.preventDefault();try{const {action,id}=job,m=current(),n=m.nodes.find(v=>v.id===id),value=$('#value').value.trim();if(!value&&action!=='note')throw Error('Введи название');
 if(action==='add'){m.nodes.push({id:uid(),title:value,parent:id,note:''});m.expanded=[...new Set([...(m.expanded||[]),...path(m,id).map(n=>n.id)])];m.focus=id}
 if(action==='rename'){n.title=value;if(n.id===m.root)m.title=value}
 if(action==='note'){n.note=$('#value').value;delete n.noteBold}
 if(action==='color'){for(const topic of ($('#color-scope').value==='all'?m.nodes:[n])){if(job.defaultColor)delete topic.color;else topic.color=value}}
 if(action==='newmap'){const mapid=uid(),root=uid();data.maps.push({id:mapid,title:value,root,focus:root,nodes:[{id:root,title:value,parent:null,note:''}],links:[]});data.currentMap=mapid;history=[]}
 if(action==='mapname'){m.title=value;m.nodes.find(t=>t.id===m.root).title=value;}validate(data);if(!save())throw Error('Не удалось сохранить на устройстве. Текст остаётся в форме — скачай копию карт.');$('#dialog').close();render(true);if(action==='note')showNote(id);
 }catch(err){$('#form-error').textContent=err.message}};
$('#close').onclick=()=>$('#dialog').close();$('#menu').onclick=()=>{hideContext();const list=$('#map-list');list.replaceChildren();for(const m of data.maps){const row=element('div',undefined,'map-row'),b=element('button',m.title,'menu-row'+(m.id===data.currentMap?' selected':''));b.onclick=()=>{data.currentMap=m.id;history=[];clearKeyboardShift();keyboardOwner=null;pan={x:0,y:0};zoom=1;scene.reset();save();$('#drawer').close();render()};const rename=element('button',undefined,'rename-map map-icon');rename.innerHTML=mapIcon('pen');rename.setAttribute('aria-label','Переименовать карту «'+m.title+'»');rename.title='Переименовать';rename.onclick=()=>{data.currentMap=m.id;$('#drawer').close();edit('mapname',m.root)};const remove=element('button',undefined,'delete-map map-icon');remove.innerHTML=mapIcon('trash');remove.title='Удалить';remove.setAttribute('aria-label','Удалить карту «'+m.title+'»');remove.onclick=()=>{
 if(loadError)return;if(!confirm('Удалить карту «'+m.title+'» со всеми темами и конспектами?'))return;
 const next=JSON.parse(JSON.stringify(data));next.maps=next.maps.filter(v=>v.id!==m.id);
 if(!next.maps.length){const id=uid(),root=uid();next.maps.push({id,title:'Новая карта',root,focus:root,nodes:[{id:root,title:'Новая карта',parent:null,note:''}],links:[]})}
 if(next.currentMap===m.id)next.currentMap=next.maps[0].id;
 try{validate(next);if(!cloud.save(next))throw Error('storage')}catch{status.textContent='Не удалось удалить · сохранение недоступно';return}
 data=next;history=[];clearKeyboardShift();keyboardOwner=null;pan={x:0,y:0};zoom=1;scene.reset();$('#drawer').close();render();$('#menu').click();
 };row.append(b,rename,remove);list.append(row)}$('#drawer').showModal()};$('#new-map').onclick=()=>{$('#drawer').close();edit('newmap',current().root)};
$('#export').onclick=()=>{notebooks.flush();const blob=new Blob([loadError&&failedRaw?failedRaw:JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download='mindmaps-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('#export-markdown').onclick=()=>{notebooks.flush();if(loadError){alert('Не удалось прочитать карты. Скачай исходную JSON-копию.');return}const url=URL.createObjectURL(markdownZip(data)),a=element('a');a.href=url;a.download='mindmaps-markdown-'+new Date().toISOString().slice(0,10)+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('#import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5_000_000)throw Error('Файл слишком большой');const next=validate(JSON.parse(await file.text()));if(!confirm('Заменить текущие карты содержимым копии? Перед этим можно скачать свои карты.'))return;if(!cloud.save(next))throw Error('Не удалось сохранить копию');data=next;loadError=false;cloud.resume();history=[];scene.reset();$('#drawer').close();render()}catch(err){status.textContent='Импорт не выполнен';alert(err.message)}finally{e.target.value=''}};
$('#home').onclick=()=>{setMapTools(false,true);if(loadError)return;suppressGestureClick=false;hideContext();if(drag){clearTimeout(drag.timer);if(drag.mode==='node')restorePlacement(drag.before);drag=null;delete canvas.dataset.dragNode}notebooks.cancelGestures();notebooks.flush();if(document.activeElement?.matches('.notebook-editor'))document.activeElement.blur();pointers.clear();pinch=null;pinching=false;touchFallback=false;delete canvas.dataset.multitouch;const m=current();for(const c of Object.values(m.noteCards||{}))c.open=false;m.expanded=[m.root];m.focus=m.root;clearKeyboardShift();keyboardOwner=null;pan={x:0,y:0};zoom=1;history=[];scene.recenter();save();$('#drawer').close();render(true)};
function restorePlacement(raw){scene.clearPreview();$('#drag-status').hidden=true;const old=JSON.parse(raw);if(old===null)delete current().placements;else current().placements=old}
const canvas=$('#canvas');let drag=null,suppressGestureClick=false;
const pointers=new Map();let pinch=null,pinching=false,touchFallback=false;
const midpoint=()=>{const [a,b]=[...pointers.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
function zoomAt(ratio,from,to){const bounds=canvas.getBoundingClientRect(),camera=scene.camera||{cx:bounds.width/2,cy:bounds.height/2},cx=bounds.left+camera.cx,cy=bounds.top+camera.cy,next=Math.max(.15,Math.min(1.5,zoom*ratio)),factor=next/zoom;pan={x:to.x-cx-(from.x-cx-pan.x)*factor,y:to.y-cy-(from.y-cy-pan.y)*factor};keyboardShift={x:keyboardShift.x*factor,y:keyboardShift.y*factor};zoom=next;render()}
canvas.addEventListener('pointerdown',e=>{
 if(touchFallback||e.pointerType!=='touch'||e.button!==0||scene.busy||e.target.closest('.canvas-tools'))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){
  if(drag){clearTimeout(drag.timer);if(drag.mode==='node')restorePlacement(drag.before);drag=null;delete canvas.dataset.dragNode;render()}
  notebooks.cancelGestures();hideContext();pinching=true;pinch=midpoint();canvas.dataset.multitouch='true';for(const id of pointers.keys())try{canvas.setPointerCapture(id)}catch{}
 }
 if(pinching){canvas.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation()}
},true);
canvas.addEventListener('pointermove',e=>{
 if(touchFallback){e.preventDefault();e.stopImmediatePropagation();return}if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!pinching)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(pointers.size===2){const next=midpoint();if(pinch&&pinch.d>0)zoomAt(next.d/pinch.d,pinch,next);pinch=next}
},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
 if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pinching)return;
 e.stopImmediatePropagation();suppressGestureClick=true;pinch=null;if(pointers.size===0)pinching=false;
},true);
// Prevent native text gestures only after a second finger joins. Touch events
// also recover pinching after a textarea's native scroll cancelled its pointer.
const canvasTouches=e=>[...e.touches].filter(t=>canvas.contains(t.target));
const touchMid=touches=>{const [a,b]=touches;return{x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}};
canvas.addEventListener('touchstart',e=>{const touches=canvasTouches(e);if(touches.length<2||scene.busy)return;if(!pinching){if(drag){clearTimeout(drag.timer);if(drag.mode==='node')restorePlacement(drag.before);drag=null;delete canvas.dataset.dragNode}notebooks.cancelGestures();hideContext();pointers.clear();pinching=true;touchFallback=true;pinch=touchMid(touches)}canvas.dataset.multitouch='true';if(e.cancelable)e.preventDefault()}, {capture:true,passive:false});
canvas.addEventListener('touchmove',e=>{if(!pinching)return;if(e.cancelable)e.preventDefault();if(!touchFallback)return;const touches=canvasTouches(e);if(touches.length===2){const next=touchMid(touches);if(pinch&&pinch.d>0)zoomAt(next.d/pinch.d,pinch,next);pinch=next}else pinch=null}, {capture:true,passive:false});
for(const type of ['touchend','touchcancel'])canvas.addEventListener(type,e=>{if(!canvas.dataset.multitouch)return;if(e.cancelable)e.preventDefault();suppressGestureClick=true;if(touchFallback)pinch=null;if(canvasTouches(e).length===0){pinching=false;touchFallback=false;pinch=null;pointers.clear();delete canvas.dataset.multitouch}}, {capture:true,passive:false});
document.addEventListener('pointerdown',()=>{suppressGestureClick=false},true);
document.addEventListener('click',e=>{if(suppressGestureClick&&e.detail!==0){suppressGestureClick=false;e.preventDefault();e.stopImmediatePropagation()}},true);
canvas.addEventListener('pointerdown',e=>{
 if(pinching||!e.isPrimary||e.button!==0||scene.busy||e.target.closest('.canvas-tools,.notebook'))return;
 window.getSelection()?.removeAllRanges();const b=e.target.closest('.node');hideContext();
 const rect=b?.getBoundingClientRect();drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,pan:{...pan},node:b?.dataset.id,mode:b?'tap':'pan',timer:null,offset:rect?{x:e.clientX-rect.x-rect.width/2,y:e.clientY-rect.y-rect.height/2}:null,before:JSON.stringify(current().placements||null),relation:b?scene.relation(b.dataset.id):null,detached:b?Boolean(current().detached&&Object.hasOwn(current().detached,b.dataset.id)):false,target:null};
 if(b)drag.timer=setTimeout(()=>{if(!drag)return;drag.mode='held';drag.heldAt=performance.now();openContext(drag.node,document.querySelector('.node[data-id="'+CSS.escape(drag.node)+'"]'))},520);
 canvas.setPointerCapture(e.pointerId);e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
 if(drag.mode==='tap'&&distance>10){clearTimeout(drag.timer);drag.mode='pan'}
 if(drag.mode==='held'&&distance>22&&performance.now()-drag.heldAt>=180){hideContext();drag.mode='node';canvas.dataset.dragNode=drag.node}
 if(drag.mode==='node'){
  if(loadError){status.textContent='Ошибка чтения · скачай копию';return}
  const x=e.clientX-drag.offset.x,y=e.clientY-drag.offset.y;
  if(!scene.place(drag.node,x,y)){drag.mode='pan';delete canvas.dataset.dragNode;return}
  const relation=scene.relation(drag.node);if(relation&&!relation.main&&relation.parent&&relation.distance>Math.max((drag.relation?.distance||0)+100,(drag.relation?.distance||0)*1.65))drag.detached=true;
  drag.target=scene.dropTarget(drag.node,x,y);if(drag.target===drag.relation?.parent&&!drag.detached)drag.target=null;
  scene.preview({id:drag.node,detached:drag.detached,target:drag.target});const hint=$('#drag-status');hint.hidden=!drag.target&&!drag.detached;hint.textContent=drag.target?'Отпустить — присоединить к «'+current().nodes.find(n=>n.id===drag.target).title+'»':'Отпустить без связи';
 }
 if(drag.mode==='pan'){pan={x:drag.pan.x+e.clientX-drag.x,y:drag.pan.y+e.clientY-drag.y};render()}
});
function endPointer(e){
 if(!drag||e.pointerId!==drag.pointer)return;const done=drag;drag=null;suppressGestureClick=true;setTimeout(()=>{suppressGestureClick=false},350);clearTimeout(done.timer);delete canvas.dataset.dragNode;
 if(done.mode==='node'){
  if(e.type==='pointercancel'||e.type==='lostpointercapture')restorePlacement(done.before);else{
   const relation=scene.relation(done.node);if(done.target)attachBranch(current(),done.node,done.target);else if(done.detached&&relation&&!relation.main&&!(current().detached&&Object.hasOwn(current().detached,done.node)))detachBranch(current(),done.node,relation.point);
   scene.clearPreview();$('#drag-status').hidden=true;validate(data);save();
  }
  render(true);
 }else if(done.mode==='tap'&&e.type==='pointerup')activateNode(done.node);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,endPointer);
canvas.addEventListener('wheel',e=>{if(e.target.closest('.notebook')&&!e.ctrlKey)return;e.preventDefault();if(scene.busy)return;hideContext();if(e.ctrlKey){zoomAt(Math.exp(-e.deltaY*.005),{x:e.clientX,y:e.clientY},{x:e.clientX,y:e.clientY});return;}pan={x:pan.x-e.deltaX,y:pan.y-e.deltaY};render()},{passive:false});let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(function settle(){if(scene.busy){resize=setTimeout(settle,80);return}render()},80)});uiReady=true;render();

// Use the same handle-only sheet gesture as the other applications.
const drawer=$('#drawer');
const drawerSwipe=attachSwipe(drawer,{handleOnly:true,isOpen:()=>drawer.open,dismiss:()=>drawer.close()});
new MutationObserver(()=>{drawerSwipe.reset();$('#menu').setAttribute('aria-expanded',String(drawer.open))}).observe(drawer,{attributes:true,attributeFilter:['open']});
drawer.addEventListener('click',event=>{if(event.target!==drawer)return;const r=drawer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)drawer.close()});
function showStatus(){drawer.close();$('#status-detail').textContent=status.textContent;$('#status-panel').showModal()}
$('#save-status').onclick=showStatus;$('#menu-status').onclick=showStatus;$('#close-status').onclick=()=>{$('#status-panel').close();$('#save-status').focus()};$('#status-export').onclick=()=>$('#export').click();

// Follow visual viewport panning as well as keyboard resizing. The shell must
// cover offsetTop + height, not just height, after Chromium reveals the caret.
let viewportFrame=0,viewportRetry;
function clearKeyboardShift(){pan.x-=keyboardShift.x;pan.y-=keyboardShift.y;if(drag?.mode==='pan'){drag.pan.x-=keyboardShift.x;drag.pan.y-=keyboardShift.y}keyboardShift={x:0,y:0}}
function rememberKeyboardOwner(target){if(target?.matches('.notebook-editor'))keyboardOwner={map:current().id,node:target.dataset.nodeId}}
function fitKeyboardNotebook(){
 clearKeyboardShift();render();if(!keyboardOpen||!keyboardOwner||keyboardOwner.map!==current().id)return;
 const editor=document.querySelector('.notebook-editor[data-node-id="'+CSS.escape(keyboardOwner.node)+'"]'),card=editor?.closest('.notebook-card');if(!card||card.dataset.open!=='true')return;
 const r=card.getBoundingClientRect(),v=window.visualViewport,top=(v?.offsetTop||0)+$('header').offsetHeight+12,bottom=(v?.offsetTop||0)+(v?.height||innerHeight)-12;
 const dx=r.width>innerWidth-24?12-r.left:r.left<12?12-r.left:r.right>innerWidth-12?innerWidth-12-r.right:0,dy=r.top<top?top-r.top:r.bottom>bottom?bottom-r.bottom:0;
 if(dx||dy){keyboardShift={x:dx,y:dy};pan.x+=dx;pan.y+=dy;render()}
}
function queueViewportLayout(){if(viewportFrame)return;viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;if(scene.busy||drag){clearTimeout(viewportRetry);viewportRetry=setTimeout(queueViewportLayout,80);return}fitKeyboardNotebook()})}
function syncViewport(){
 const v=window.visualViewport,height=v?.height||innerHeight,top=v?.offsetTop||0,active=document.activeElement,editing=active?.matches('input,textarea,select,[contenteditable=true]');
 if(innerWidth!==viewportWidth){clearKeyboardShift();normalHeight=Math.max(innerHeight,height);viewportWidth=innerWidth;keyboardOpen=false}
 normalHeight=Math.max(normalHeight,height,innerHeight);rememberKeyboardOwner(active);const next=(keyboardOpen||editing)&&normalHeight-height>100;
 if(keyboardOpen&&!next)clearKeyboardShift();keyboardOpen=Boolean(next);
 if(!keyboardOpen&&!editing)normalHeight=Math.max(height,innerHeight);
 document.documentElement.dataset.keyboardOpen=String(keyboardOpen);
 document.documentElement.style.setProperty('--visible-top',top+'px');document.documentElement.style.setProperty('--visible-height',height+'px');document.documentElement.style.setProperty('--visible-bottom',(top+height)+'px');
 queueViewportLayout();
}
syncViewport();window.visualViewport?.addEventListener('resize',syncViewport);window.visualViewport?.addEventListener('scroll',syncViewport);window.addEventListener('resize',syncViewport);
document.addEventListener('focusin',event=>{rememberKeyboardOwner(event.target);if(keyboardOpen)queueViewportLayout()});

function sizeNote(){const input=$('#value');if(input?.tagName!=='TEXTAREA')return;input.style.height='auto';input.style.height=Math.min(Math.max(64,input.scrollHeight+2),Math.max(64,Math.min(360,(window.visualViewport?.height||innerHeight)*.46)))+'px'}
$('#clear-note').onclick=()=>{const input=$('#value');if(input?.tagName==='TEXTAREA'){input.value='';sizeNote();input.focus()}};
window.visualViewport?.addEventListener('resize',sizeNote);
for(const dialog of document.querySelectorAll('dialog:not(#drawer)'))dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});

function createColorPicker(input,onChange){
 const box=element('div',undefined,'color-picker'),plane=element('div',undefined,'color-plane'),marker=element('span',undefined,'color-marker'),hue=element('input',undefined,'color-hue');
 plane.id='color-plane';plane.tabIndex=0;plane.setAttribute('role','slider');plane.setAttribute('aria-label','Насыщенность и яркость цвета');plane.setAttribute('aria-valuemin','0');plane.setAttribute('aria-valuemax','100');plane.append(marker);
 hue.id='color-hue';hue.type='range';hue.min='0';hue.max='360';hue.step='1';hue.setAttribute('aria-label','Оттенок цвета');box.append(plane,hue);let h=0,s=0,v=1;
 function read(){const rgb=[1,3,5].map(i=>parseInt(input.value.slice(i,i+2),16)/255),max=Math.max(...rgb),min=Math.min(...rgb),d=max-min;v=max;s=max?d/max:0;if(d){h=(max===rgb[0]?(rgb[1]-rgb[2])/d+(rgb[1]<rgb[2]?6:0):max===rgb[1]?(rgb[2]-rgb[0])/d+2:(rgb[0]-rgb[1])/d+4)*60}paint()}
 function paint(){const selected=$('#selected-color');selected.style.backgroundColor=input.value;selected.setAttribute('aria-label','Выбранный цвет '+input.value);selected.dataset.color=input.value;plane.style.setProperty('--hue',h);marker.style.left=(s*100)+'%';marker.style.top=((1-v)*100)+'%';marker.style.backgroundColor=input.value;hue.value=Math.round(h);hue.style.setProperty('--hue',h);plane.setAttribute('aria-valuenow',Math.round(s*100));plane.setAttribute('aria-valuetext','Насыщенность '+Math.round(s*100)+'%, яркость '+Math.round(v*100)+'%')}
 function commit(){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c,rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];input.value='#'+rgb.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');onChange();paint()}
 function point(e){const r=plane.getBoundingClientRect();s=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));v=1-Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));commit()}
 plane.onpointerdown=e=>{if(e.button!==0)return;plane.focus();plane.setPointerCapture(e.pointerId);point(e)};plane.onpointermove=e=>{if(plane.hasPointerCapture(e.pointerId))point(e)};plane.onpointerup=e=>{if(plane.hasPointerCapture(e.pointerId)){point(e);plane.releasePointerCapture(e.pointerId)}};
 plane.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const step=e.shiftKey?.1:.01;s=Math.max(0,Math.min(1,s+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0)));v=Math.max(0,Math.min(1,v+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0)));commit()};
 hue.oninput=()=>{h=Number(hue.value);commit()};input.addEventListener('input',()=>{onChange();read()});read();return box;
}

// Match the existing pencil and bin silhouettes used in Tasks.
function mapIcon(kind){
 const paths=kind==='pen'?'<path d="M14.5 4.5l5 5"/><path d="M17 2l5 5-12.5 12.5L3 22l2.5-6.5z"/>':'<path d="M9.4 5.7v-.5a2.6 2.6 0 0 1 5.2 0v.5"/><path d="M3.6 8.4l.5-1.6a1.6 1.6 0 0 1 1.5-1.1h12.8a1.6 1.6 0 0 1 1.5 1.1l.5 1.6z"/><path d="M5.9 9.2l.85 9.5a2 2 0 0 0 2 1.8h6.5a2 2 0 0 0 2-1.8l.85-9.5"/><path d="M9.6 11.8v5.9M12 11.8v5.9M14.4 11.8v5.9"/>';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(kind==='pen'?'2':'1.8')+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
}

// Only pull into the canvas when forms/gestures are idle. Notebook drafts flush
// before merging; no active textarea is replaced under the user's fingers.
function syncWhenIdle(){if(loadError||document.hidden||drag||scene.busy||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;cloud.sync()}
setInterval(syncWhenIdle,15000);window.addEventListener('online',()=>cloud.sync(true));window.addEventListener('focus',syncWhenIdle);document.addEventListener('visibilitychange',syncWhenIdle);
$('#status-retry').onclick=()=>{$('#status-panel').close();notebooks.flush();cloud.sync()};
document.addEventListener('focusout',()=>setTimeout(syncWhenIdle,400));

const mapTools=$('#map-tools'),mapActions=$('#map-actions');
function setMapTools(open,focusButton=false){$('.canvas-tools').dataset.expanded=String(open);mapTools.setAttribute('aria-expanded',String(open));mapActions.inert=!open;if(open)mapActions.scrollTop=mapActions.scrollHeight;if(focusButton)(open?$('#home'):mapTools).focus({preventScroll:true})}
mapTools.onclick=e=>{hideContext();setMapTools(mapTools.getAttribute('aria-expanded')!=='true',e.detail===0)};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.canvas-tools'))setMapTools(false)});
document.addEventListener('keydown',e=>{if(mapTools.getAttribute('aria-expanded')!=='true')return;if(e.key==='Escape'){e.preventDefault();setMapTools(false,true)}else if(e.target.closest('.canvas-tools')&&['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();const buttons=[...mapActions.querySelectorAll('button')],at=buttons.indexOf(document.activeElement);buttons[e.key==='Home'?0:e.key==='End'?2:(at+(e.key==='ArrowUp'?-1:1)+3)%3].focus()}});
mapActions.addEventListener('focusout',()=>{setTimeout(()=>{if(!document.activeElement?.closest('.canvas-tools'))setMapTools(false)},0)});
function resetWholeMap(kind){
 if(loadError)return;notebooks.cancelGestures();if(!notebooks.flush())return;
 const next=structuredClone(data),map=next.maps.find(m=>m.id===next.currentMap);
 if(kind==='colors')resetMapColors(map);else resetMapPlacements(map);
 try{validate(next);if(!cloud.save(next))return}catch{status.textContent='Не удалось сохранить сброс';return}
 data=next;setMapTools(false,true);hideContext();if(kind==='positions')scene.recenter();render(kind==='positions');
}
$('#reset-colors').onclick=()=>resetWholeMap('colors');$('#reset-positions').onclick=()=>resetWholeMap('positions');

// A tap outside the active notebook commits IME/selection edits and sends now.
document.addEventListener('pointerdown',event=>{
 const editor=document.activeElement;if(!editor?.matches('.notebook-editor')||event.target.closest('.notebook-card')===editor.closest('.notebook-card'))return;
 editor.blur();if(notebooks.flush())cloud.sync(true);
},{capture:true});

// Travel is temporary. Commit only an explicitly dismissed result.
const searchForm=$('#map-search'),query=$('#query'),reader=$('#search-note'),results=$('#search-results');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let searchToken=0,hits=[],hitIndex=0,hitCount=0;
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,reducedMotion.matches?0:ms));

function leaveRoute(){
 searchToken++;
 reader.hidden=true;
 if(!searchRoute)return;
 searchRoute=null;
 canvas.inert=false;
 delete canvas.dataset.search;
 render(true);
}
function keepSearchPosition(){
 const route=searchRoute,m=current(),id=route.focus;
 const topic=$('.node.active').getBoundingClientRect();
 const note=reader.hidden?null:reader.getBoundingClientRect();
 const mark=reader.querySelector('mark');
 const markTop=note&&mark.getBoundingClientRect().top;
 const scroll=reader.querySelector('div').scrollTop;
 const hit=route.noteHit;
 searchToken++;
 reader.hidden=true;
 searchRoute=null;
 canvas.inert=false;
 delete canvas.dataset.search;
 clearKeyboardShift();
 keyboardOwner=null;
 zoom=1;
 m.focus=id;
 m.expanded=[...new Set([...(m.expanded||[]),...route.expanded])];
 pan={x:0,y:0};
 scene.recenter();
 render();
 const centered=$('.node.active').getBoundingClientRect();
 pan={x:topic.x-centered.x,y:topic.y-centered.y};
 if(note){
  notebooks.land(id,{side:'bottom',w:note.width,h:Math.max(160,note.height),
   offset:note.left-topic.left,dy:note.top-topic.bottom-18,dx:0,open:true});
 }
 render();
 if(note&&hit){
  const rec=notebooks.record(id),editor=rec.text;
  const range=rec.editor.textRange(hit.start,hit.end);
  editor.scrollTop=scroll;
  if(range){
   const bounds=editor.getBoundingClientRect();
   const y=Math.max(bounds.top,Math.min(bounds.bottom-24,markTop));
   editor.scrollTop+=range.getBoundingClientRect().top-y;
   if(globalThis.Highlight&&CSS.highlights)CSS.highlights.set('found-note',new Highlight(range));
  }
 }else if(route.titleHit)markTitle(route.titleHit);
 save();
}
function closeSearch(keep=true){
 if(searchForm.hidden)return;
 if(keep&&searchRoute&&(!reader.hidden||searchRoute.titleHit))keepSearchPosition();
 else leaveRoute();
 searchForm.hidden=true;
 $('#search-open').hidden=false;
 $('#search-open').setAttribute('aria-expanded','false');
 query.value='';
 $('#query-clear').hidden=true;
 hits=[];
 results.hidden=true;
}
$('#search-open').onclick=()=>{
 if(drag||pinching||!notebooks.flush())return;
 hideContext();
 setMapTools(false);
 $('#search-open').hidden=true;
 $('#search-open').setAttribute('aria-expanded','true');
 searchForm.hidden=false;
 query.focus({preventScroll:true});
};
$('#search-close').onclick=()=>{closeSearch();$('#search-open').focus({preventScroll:true})};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!searchForm.hidden){e.preventDefault();closeSearch()}
});
document.addEventListener('pointerdown',e=>{
 if(!searchForm.hidden&&e.target.closest('header'))closeSearch();
},true);
query.oninput=()=>{leaveRoute();results.hidden=true;hits=[];$('#query-clear').hidden=!query.value};
$('#query-clear').onpointerdown=e=>e.preventDefault();
$('#query-clear').onclick=()=>{query.value='';query.oninput();query.focus({preventScroll:true})};
document.addEventListener('pointerdown',()=>CSS.highlights?.delete('found-note'),true);
searchForm.onsubmit=e=>{
 e.preventDefault();
 const term=query.value.trim();
 if(!term||!notebooks.flush())return;
 query.blur();
 hits=[];
 hitCount=0;
 // Escape all metacharacters, including brackets, for literal Unicode matching.
 const pattern=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu');
 for(const node of current().nodes){
  for(const field of ['title','note']){
   // Store offsets by field so single-letter queries on large maps stay compact.
   const offsets=[];
   for(const match of node[field].matchAll(pattern))offsets.push(match.index);
   if(offsets.length){
    hits.push({node,field,base:hitCount,offsets,length:term.length});
    hitCount+=offsets.length;
   }
  }
 }
 results.hidden=false;
 $('#search-prev').disabled=$('#search-next').disabled=hitCount<2;
 if(!hits.length){leaveRoute();results.querySelector('output').textContent='Ничего не найдено';return}
 visitHit(0,true);
};
$('#search-prev').onclick=()=>visitHit((hitIndex+hitCount-1)%hitCount);
$('#search-next').onclick=()=>visitHit((hitIndex+1)%hitCount);

function markTitle(hit){
 let offset=0;
 for(const row of document.querySelectorAll('.node.active .title-row')){
  const text=row.textContent,start=hit.node.title.indexOf(text,offset);
  if(start<0)continue;
  offset=start+text.length;
  const a=Math.max(0,hit.start-start),b=Math.min(text.length,hit.end-start);
  if(b>a)row.replaceChildren(text.slice(0,a),element('mark',text.slice(a,b)),text.slice(b));
 }
}
function layoutReader(){
 if(reader.hidden)return;
 const bottom=searchForm.getBoundingClientRect().top-10;
 const top=Math.max(canvas.getBoundingClientRect().top+4,Math.min(bottom-152,canvas.getBoundingClientRect().top+140));
 reader.style.setProperty('--reader-top',top+'px');
 reader.style.setProperty('--reader-height',Math.max(60,bottom-top)+'px');
}
new ResizeObserver(layoutReader).observe(canvas);
function readHit({node,start,end}){
 reader.classList.remove('pulse');
 reader.querySelector('strong').textContent=node.title;
 const body=reader.querySelector('div'),mark=element('mark');
 const bold=node.noteBold||[];
 const points=[...new Set([0,start,end,node.note.length,...bold.flat()])].sort((a,b)=>a-b);
 body.replaceChildren();
 let run=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],text=node.note.slice(a,points[i]);
  while(run<bold.length&&bold[run][1]<=a)run++;
  if(a===start)body.append(mark);
  const target=a>=start&&a<end?mark:body;
  target.append(bold[run]?.[0]<=a?element('strong',text):text);
 }
 reader.hidden=false;
 layoutReader();
 return {body,mark};
}
async function visitHit(index,restart=false){
 const group=hits.find(g=>index<g.base+g.offsets.length);
 if(!group)return;
 const token=++searchToken,map=current(),offset=group.offsets[index-group.base];
 const hit={node:group.node,field:group.field,start:offset,end:offset+group.length};
 const active=()=>token===searchToken&&map===current();
 query.blur();
 hitIndex=index;
 results.querySelector('output').textContent=(index+1)+' из '+hitCount;
 const sameNote=!restart&&!reader.hidden&&searchRoute?.focus===hit.node.id;
 if(!sameNote)reader.hidden=true;
 // Let the Android keyboard finish resizing the visible area before travelling.
 const until=performance.now()+600;
 while(active()&&keyboardOpen&&performance.now()<until)await nextFrame();
 if(!active())return;
 if(restart||!searchRoute){
  searchRoute={...map,focus:map.root,expanded:[map.root]};
  canvas.dataset.search='true';
  canvas.inert=true;
 }
 const route=searchRoute;
 if(!sameNote){
  route.titleHit=null;
  route.reading=false;
  const target=path(map,hit.node.id).map(n=>n.id);
  if(target[0]!==map.root)target.unshift(map.root);
  const from=path(map,route.focus).map(n=>n.id);
  if(from[0]!==map.root)from.unshift(map.root);
  let split=0;
  while(split<from.length&&from[split]===target[split])split++;
  const steps=restart?target:[...from.slice(split-1,-1).reverse(),...target.slice(split)];
  if(!steps.length)steps.push(hit.node.id);
  for(const id of steps){
   if(!active())return;
   route.focus=id;
   if(!route.expanded.includes(id))route.expanded.push(id);
   render(true);
   while(active()&&scene.busy)await nextFrame();
   await pause(95);
  }
  if(!active())return;
  if(hit.field==='title'){route.titleHit=hit;markTitle(hit);return}
  route.reading=true;
  render(true);
  while(active()&&scene.busy)await nextFrame();
  if(!active())return;
 }
 const lastScroll=reader.querySelector('div').scrollTop;
 route.noteHit=hit;
 const {body,mark}=readHit(hit);
 if(sameNote)body.scrollTop=lastScroll;
 if(!sameNote){body.scrollTop=0;await pause(260)}
 if(!active())return;
 const y=mark.getBoundingClientRect().top-body.getBoundingClientRect().top+body.scrollTop;
 const initial=body.scrollTop,goal=Math.max(0,Math.min(body.scrollHeight-body.clientHeight,y-body.clientHeight/2+12));
 const start=performance.now();
 while(active()){
  const t=reducedMotion.matches?1:Math.min(1,(performance.now()-start)/420);
  body.scrollTop=initial+(goal-initial)*t*t*(3-2*t);
  if(t===1)break;
  await nextFrame();
 }
 if(active())reader.classList.add('pulse');
}
