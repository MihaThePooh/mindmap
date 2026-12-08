import './install.js?v=9';
import {fresh,validate,uid,move,path} from './model.js';
import {createScene} from './scene.js?v=9';
import {attachSwipe} from './swipe-sheet.js?v=9';
const $=s=>document.querySelector(s),key='mindmaps-preview-v1',status=$('#save-status');let data,loadError=false,failedRaw=null;
try{const raw=localStorage.getItem(key);failedRaw=raw;data=raw?validate(JSON.parse(raw)):fresh();status.textContent=raw?'Сохранено на устройстве':'Пример · на устройстве'}catch{data=fresh();loadError=true;status.textContent='Ошибка чтения · скачай копию'}
let history=[],pan={x:0,y:0},contextId=null,job=null;
const current=()=>data.maps.find(m=>m.id===data.currentMap);
const scene=createScene({getMap:current,bindNode,element});
function save(){try{if(loadError)throw Error('Сохранение недоступно: сначала скачай копию');localStorage.setItem(key,JSON.stringify(data));status.textContent='Сохранено на устройстве';return true}catch{status.textContent='Не сохранено · скачай копию';return false}}
function element(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function focus(id,remember=true){if(scene.busy)return;const m=current();if(!m.nodes.some(n=>n.id===id))return;if(m.focus!==id&&remember)history.push(m.focus);m.focus=id;pan={x:0,y:0};hideContext();save();render(true)}
function render(animate=false){
 const m=current(),n=m.nodes.find(v=>v.id===m.focus);
 scene.render({animate,pan});

}
function bindNode(b,id){let timer=null,held=false,start=null;
 b.addEventListener('pointerdown',e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY};held=false;if(id!=='+')timer=setTimeout(()=>{held=true;openContext(id,b)},520)});
 b.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10){clearTimeout(timer);held=true}});
 for(const name of ['pointerup','pointercancel','pointerleave'])b.addEventListener(name,()=>clearTimeout(timer));
 b.onclick=()=>{if(held){held=false;return}if(id==='+')edit('add',current().focus);else if(id===current().focus)openContext(id,b);else focus(id)};
 b.oncontextmenu=e=>{e.preventDefault();clearTimeout(timer);openContext(id,b)};
}
function openContext(id,b){if(id==='+')return;contextId=id;const r=b.getBoundingClientRect(),box=$('#context');box.hidden=false;box.style.left=Math.max(12,Math.min(innerWidth-box.offsetWidth-12,r.left+r.width/2-box.offsetWidth/2))+'px';box.style.top=Math.max(90,Math.min(innerHeight-box.offsetHeight-12,r.bottom+10))+'px'}
function hideContext(){$('#context').hidden=true;contextId=null}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#context,.node'))hideContext()});document.addEventListener('keydown',e=>{if(e.key==='Escape')hideContext()});
for(const b of $('#context').querySelectorAll('button'))b.onclick=()=>{const id=contextId;hideContext();if(b.dataset.action!=='cancel')edit(b.dataset.action,id)};
function edit(action,id){if(loadError){alert('Не удалось прочитать сохранение. Скачай его копию через меню. Изменения заблокированы, чтобы сохранить исходные данные.');return}const m=current(),n=m.nodes.find(v=>v.id===id),fields=$('#fields');job={action,id};fields.replaceChildren();$('#form-error').textContent='';$('#submit').textContent=action==='link'?'Связать':action==='add'?'Добавить':'Сохранить';
 const titles={add:'Новая тема',rename:'Название темы',note:'Заметка к теме',move:'Перенести ветвь',link:'Связать с темой',newmap:'Новая карта',mapname:'Название карты'};$('#dialog-title').textContent=titles[action];
 const label=element('label',action==='note'?n.title:action==='add'?'Связь с темой «'+n.title+'»':action==='move'?'Новая родительская тема':action==='link'?'Дополнительная связь':'Название');label.htmlFor='value';fields.append(label);let input;
 if(action==='move'||action==='link'){input=element('select');for(const v of m.nodes.filter(v=>v.id!==id)){const o=element('option',path(m,v.id).map(t=>t.title).join(' › '));o.value=v.id;input.append(o)}if(action==='move'&&n.parent)input.value=n.parent;fields.append(element('p',action==='move'?'Все дочерние темы переедут вместе с ветвью.':'Дополнительная связь не меняет положение темы в основной ветви.'))}
 else{input=element(action==='note'?'textarea':'input');input.maxLength=action==='note'?20000:120;input.value=action==='note'?n.note:action==='rename'?n.title:action==='mapname'?m.title:'';if(action!=='note')input.required=true;input.placeholder=action==='add'?'Например, электроды':''}
 input.id='value';fields.append(input);$('#dialog').showModal();setTimeout(()=>input.focus(),30);
}
$('#form').onsubmit=e=>{e.preventDefault();try{const {action,id}=job,m=current(),n=m.nodes.find(v=>v.id===id),value=$('#value').value.trim();if(!value&&action!=='note')throw Error('Введи название');
 if(action==='add'){m.nodes.push({id:uid(),title:value,parent:id,note:''});m.focus=id}
 if(action==='rename'){n.title=value;if(n.id===m.root)m.title=value}
 if(action==='note')n.note=value;
 if(action==='move'){move(m,id,value);scene.reset();}
 if(action==='link'){if(m.links.some(l=>l.includes(id)&&l.includes(value))||n.parent===value||m.nodes.find(t=>t.id===value).parent===id)throw Error('Эти темы уже связаны');m.links.push([id,value])}
 if(action==='newmap'){const mapid=uid(),root=uid();data.maps.push({id:mapid,title:value,root,focus:root,nodes:[{id:root,title:value,parent:null,note:''}],links:[]});data.currentMap=mapid;history=[]}
 if(action==='mapname'){m.title=value;m.nodes.find(t=>t.id===m.root).title=value;}validate(data);save();$('#dialog').close();render(true);
 }catch(err){$('#form-error').textContent=err.message}};
$('#close').onclick=()=>$('#dialog').close();$('#menu').onclick=()=>{hideContext();const list=$('#map-list');list.replaceChildren();for(const m of data.maps){const row=element('div',undefined,'map-row'),b=element('button',m.title,'menu-row'+(m.id===data.currentMap?' selected':''));b.onclick=()=>{data.currentMap=m.id;history=[];pan={x:0,y:0};scene.reset();save();$('#drawer').close();render()};const rename=element('button','Название','rename-map');rename.onclick=()=>{data.currentMap=m.id;$('#drawer').close();edit('mapname',m.root)};row.append(b,rename);list.append(row)}$('#drawer').showModal()};$('#close-menu').onclick=()=>$('#drawer').close();$('#new-map').onclick=()=>{$('#drawer').close();edit('newmap',current().root)};
$('#export').onclick=()=>{const blob=new Blob([loadError&&failedRaw?failedRaw:JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download='mindmaps-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('#import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5_000_000)throw Error('Файл слишком большой');const next=validate(JSON.parse(await file.text()));if(!confirm('Заменить текущие карты содержимым копии? Перед этим можно скачать свои карты.'))return;localStorage.setItem(key,JSON.stringify(next));data=next;loadError=false;history=[];scene.reset();status.textContent='Сохранено на устройстве';$('#drawer').close();render()}catch(err){status.textContent='Импорт не выполнен';alert(err.message)}finally{e.target.value=''}};
$('#home').onclick=()=>focus(current().root);
const canvas=$('#canvas');let drag=null;canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary||scene.busy||e.target.closest('.node,button'))return;hideContext();drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:{...pan}};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;pan={x:drag.pan.x+e.clientX-drag.x,y:drag.pan.y+e.clientY-drag.y};render()});for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(scene.busy)return;pan={x:pan.x-e.deltaX,y:pan.y-e.deltaY};render()},{passive:false});let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(function settle(){if(scene.busy){resize=setTimeout(settle,80);return}render()},80)});render();

// Use the same handle-only sheet gesture as the other applications.
const drawer=$('#drawer');
const drawerSwipe=attachSwipe(drawer,{handleOnly:true,isOpen:()=>drawer.open,dismiss:()=>drawer.close()});
new MutationObserver(()=>{drawerSwipe.reset();$('#menu').setAttribute('aria-expanded',String(drawer.open))}).observe(drawer,{attributes:true,attributeFilter:['open']});
drawer.addEventListener('click',event=>{if(event.target!==drawer)return;const r=drawer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)drawer.close()});
function showStatus(){drawer.close();$('#status-detail').textContent=status.textContent;$('#status-panel').showModal()}
$('#save-status').onclick=showStatus;$('#menu-status').onclick=showStatus;$('#close-status').onclick=()=>{$('#status-panel').close();$('#save-status').focus()};$('#status-export').onclick=()=>$('#export').click();

// Keep fixed controls inside the visual viewport, including browser/PWA insets.
function syncViewport(){const v=window.visualViewport;document.documentElement.style.setProperty('--visible-height',(v?.height||innerHeight)+'px');document.documentElement.style.setProperty('--visible-bottom',((v?.offsetTop||0)+(v?.height||innerHeight))+'px')}
syncViewport();window.visualViewport?.addEventListener('resize',syncViewport);window.visualViewport?.addEventListener('scroll',syncViewport);window.addEventListener('resize',syncViewport);
