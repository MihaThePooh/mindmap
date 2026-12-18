import {createNoteEditor} from './notebook-editor.js?v=38';
import {manualPlacements,topicInk} from './model.js?v=38';
import {treeLayout} from './tree-layout.js?v=38';
// One camera transforms a tidy, deliberately expanded tree. Pan and zoom never
// change its layout or circle sizes relative to one another.
export function createScene({getMap,bindNode,element,onFrame,getLayoutHeight}){
 const canvas=document.querySelector('#canvas'),nodeLayer=document.querySelector('#nodes'),edgeLayer=document.querySelector('#edges');
 const measure=document.createElement('canvas').getContext('2d');
 let mapId=null,view=null,points=new Map(),raf=0,generation=0,busy=false,geometry=null,cameraAnchor=null,dragPreview=null,field={x:0,y:0};
 function reset(){cancelAnimationFrame(raf);generation++;mapId=null;view=null;cameraAnchor=null;dragPreview=null;points.clear();busy=false;canvas.setAttribute('aria-busy','false')}
 function render({animate=false,pan,zoom=1,route=null}){
  const map=route||getMap();if(map.id!==mapId){reset();mapId=map.id}
  cancelAnimationFrame(raf);const token=++generation,bounds=canvas.getBoundingClientRect(),topic=map.nodes.find(n=>n.id===map.focus),top=0,layout=treeLayout(map,bounds.width,getLayoutHeight?.()||bounds.height-top);
  if(!route&&(view!==map.focus||!cameraAnchor||geometry?.bounds.width!==bounds.width||geometry?.bounds.height!==bounds.height))cameraAnchor={...layout.anchor};
  layout.anchor=route?layout.poses.get(map.focus):cameraAnchor;
  const cx=bounds.width/2,cy=(top+bounds.height)/2,active=layout.size+(bounds.width<360?16:24);
  const target=new Map([...layout.poses].map(([id,p])=>[id,{x:cx+(p.x-layout.anchor.x)*zoom+pan.x,y:cy+(p.y-layout.anchor.y)*zoom+pan.y,d:(id===map.focus?active:layout.size)*zoom,opacity:1}]));
  geometry={bounds,cx,cy,layout,pan:{...pan},zoom};
  // Snap only the displayed branch while hovering over a possible parent.
  // Stored free coordinates continue to follow the pointer until the drop.
  if(dragPreview?.target&&target.has(dragPreview.id)&&target.has(dragPreview.target)){
   const from=target.get(dragPreview.id),parent=target.get(dragPreview.target),parentNode=map.nodes.find(n=>n.id===dragPreview.target),up=parentNode?.parent?target.get(parentNode.parent):null,angle=up?Math.atan2(parent.y-up.y,parent.x-up.x):-Math.PI/2,gap=Math.max(110*zoom,(from.d+parent.d)/2+36*zoom),branch=descendants(map,dragPreview.id);let snap=null;
   for(let j=0;j<20;j++){const a=angle+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/10,q={x:parent.x+Math.cos(a)*gap,y:parent.y+Math.sin(a)*gap};if([...target].every(([id,p])=>branch.has(id)||Math.hypot(p.x-q.x,p.y-q.y)>(p.d+from.d)/2+10*zoom)){snap=q;break}}
   snap=snap||{x:parent.x+Math.cos(angle)*gap,y:parent.y+Math.sin(angle)*gap};const dx=snap.x-from.x,dy=snap.y-from.y;for(const id of branch){const p=target.get(id);if(p){p.x+=dx;p.y+=dy}}
  }
  const old=new Map(points),changed=old.size!==target.size||[...target].some(([id,p])=>{const before=old.get(id);return !before||Math.hypot(p.x-before.x,p.y-before.y)>.5||Math.abs(p.d-before.d)>.5}),travel=Boolean(animate&&view&&changed&&!matchMedia('(prefers-reduced-motion:reduce)').matches),ids=new Set([...target.keys(),...(travel?[...old.keys()]:[])]),buttons=new Map();
  nodeLayer.replaceChildren();edgeLayer.replaceChildren();
  const rowsFor=text=>{measure.font='500 10px Georgia';const rows=[];let row='';for(const word of text.split(/\s+/)){
   if(row&&measure.measureText(row+' '+word).width>58){rows.push(row);row=''}
   if(measure.measureText(word).width>120){if(row){rows.push(row);row=''}let chunk='';for(const char of word){if(chunk&&measure.measureText(chunk+char).width>58){rows.push(chunk);chunk=''}chunk+=char}row=chunk}else row=row?row+' '+word:word;
  }if(row)rows.push(row);return rows};
  for(const id of ids){const n=map.nodes.find(n=>n.id===id);if(!n)continue;const button=element('button',undefined,'node'+(id===map.focus?' active':'')+(id===topic.parent?' parent':'')),caption=element('span',undefined,'node-caption'),title=element('span',undefined,'node-title'),rows=rowsFor(n.title);
   for(const row of rows)title.append(element('span',row,'title-row'));caption.append(title);
   const count=map.nodes.filter(v=>v.parent===id).length,small=element('small',id===map.root?'Главная тема':id===map.focus?(count?(layout.expanded.has(id)?'Свернуть':'Раскрыть'):n.note?'Есть конспект':''):count?count+' '+(count===1?'тема':count<5?'темы':'тем'):n.note?'Есть конспект':'');if(small.textContent)caption.append(small);
   if(n.color){const ink=topicInk(n.color);Object.assign(button.style,{backgroundColor:n.color,color:ink,borderColor:ink+'88'});small.style.color=ink;small.style.opacity='.78'}
   button.classList.toggle('drop-target',dragPreview?.target===id);button.append(caption);button.dataset.id=id;button.dataset.rows=rows.length;button.title=n.title;button.setAttribute('aria-label',n.title);bindNode(button,id);nodeLayer.append(button);measure.font='500 10px Georgia';const textWidth=Math.max(1,...rows.map(row=>measure.measureText(row).width));buttons.set(id,{button,caption,title,small:small.textContent?small:null,rows:rows.length,textWidth});
  }
  const lines=[],pairs=new Set();
  function edge(a,b,cross=false){const key=[a,b].sort().join('|');if(pairs.has(key)||!buttons.has(a)||!buttons.has(b))return;pairs.add(key);const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.dataset.from=a;line.dataset.to=b;if(cross)line.classList.add('cross');edgeLayer.append(line);lines.push({a,b,line})}
  for(const [a,b] of layout.edges)if(!(dragPreview?.id===b&&(dragPreview.detached||dragPreview.target)))edge(a,b);if(dragPreview?.target)edge(dragPreview.target,dragPreview.id,true);
  if(travel)for(const n of map.nodes)if(n.parent!==null&&old.has(n.id)&&old.has(n.parent))edge(n.parent,n.id);
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d+(b.d-a.d)*t,opacity:a.opacity+(b.opacity-a.opacity)*t});
  function draw(shown){points=shown;onFrame?.(shown,{bounds,zoom,map,busy});
   for(const [id,parts] of buttons){const p=shown.get(id);if(!p)continue;const {button,caption,title,small,rows,textWidth}=parts;
    Object.assign(button.style,{left:p.x+'px',top:p.y+'px',opacity:p.opacity,pointerEvents:busy?'none':''});button.style.setProperty('--diameter',p.d+'px');button.classList.toggle('dragging',canvas.dataset.dragNode===id);
    const scale=Math.min(1.15+.35*Math.max(0,Math.min(1,(p.d/zoom-layout.size)/(active-layout.size))),Math.max(.5,Math.min((p.d/zoom-16)/textWidth,(p.d/zoom-22)/(rows*12+16))))*zoom,subScale=.7*zoom,titleHeight=rows*12*scale,smallHeight=small?12*subScale:0,gap=small?4*zoom:0,total=titleHeight+smallHeight+gap;
    Object.assign(caption.style,{left:'50%',top:'50%',width:Math.max(1,p.d-10)+'px',height:total+'px'});
    Object.assign(title.style,{width:(textWidth+2)+'px',top:titleHeight/2+'px',transform:'translate(-50%,-50%) scale('+scale+')'});
    if(small)Object.assign(small.style,{top:(titleHeight+gap+smallHeight/2)+'px',transform:'translate(-50%,-50%) scale('+subScale+')'});
   }
   for(const {a,b,line} of lines){const p=shown.get(a),q=shown.get(b);if(!p||!q)continue;const dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy),ra=p.d/2+1,rb=q.d/2+1;
    if(length<=ra+rb){line.setAttribute('d',`M${p.x},${p.y}L${p.x},${p.y}`);line.style.opacity=0;continue}line.setAttribute('d',`M${p.x+dx*ra/length},${p.y+dy*ra/length}L${q.x-dx*rb/length},${q.y-dy*rb/length}`);line.style.opacity=Math.min(p.opacity,q.opacity);
   }
  }
  const oldField={...field},nextField={x:cx-layout.anchor.x*zoom+pan.x,y:cy-layout.anchor.y*zoom+pan.y};canvas.style.backgroundSize=24*zoom+'px '+24*zoom+'px';
  function moveField(p){field=p;canvas.style.backgroundPosition=p.x+'px '+p.y+'px'}
  canvas.dataset.depth=topic.parent===null?'root':'nested';canvas.dataset.phase='idle';if(!route)view=map.focus;
  function finish(){moveField(nextField);busy=false;canvas.setAttribute('aria-busy','false');canvas.dataset.phase='idle';for(const [id,{button}]of buttons)if(!target.has(id))button.remove();draw(target)}
  if(!travel){finish();return}
  busy=true;canvas.setAttribute('aria-busy','true');canvas.dataset.phase='travel';const start=performance.now(),duration=420;
  function frame(now){if(token!==generation)return;const t=Math.min(1,(now-start)/duration),ease=t*t*(3-2*t),shown=new Map();
   function pose(id){if(shown.has(id))return shown.get(id);const n=map.nodes.find(n=>n.id===id),from=old.get(id),to=target.get(id);if(!from&&!to)return null;
    if(from&&to){const p=lerp(from,to,ease);shown.set(id,p);return p}
    const parent=ids.has(n?.parent)?pose(n.parent):target.get(map.focus)||old.get(map.focus)||from||to;
    const p=from?lerp(from,{...parent,d:layout.size*zoom*.35,opacity:0},ease):{x:parent.x+(to.x-parent.x)*ease,y:parent.y+(to.y-parent.y)*ease,d:to.d*(.35+.65*ease),opacity:ease};shown.set(id,p);return p;
   }
   for(const id of ids)pose(id);
   moveField({x:oldField.x+(nextField.x-oldField.x)*ease,y:oldField.y+(nextField.y-oldField.y)*ease});draw(shown);if(t<1)raf=requestAnimationFrame(frame);else{canvas.dataset.phase='settle';raf=requestAnimationFrame(()=>{if(token===generation)finish()})}
  }frame(start);
 }
 function place(id,screenX,screenY){if(busy||!geometry||!points.has(id))return false;const map=getMap(),{bounds,layout,zoom,pan}=geometry;
  const world=layout.poses.get(id),current=screenPoint(world),own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null,existing=own(manualPlacements(map),id)||{x:0,y:0};
  if(!map.placements)map.placements=manualPlacements(map);
  Object.defineProperty(map.placements,id,{value:{x:existing.x+(screenX-bounds.left-current.x)/(layout.step*zoom),y:existing.y+(screenY-bounds.top-current.y)/(layout.level*zoom)},writable:true,enumerable:true,configurable:true});render({pan,zoom});return true;
 }
 function screenPoint(p){const {cx,cy,layout,zoom,pan}=geometry;return{x:cx+(p.x-layout.anchor.x)*zoom+pan.x,y:cy+(p.y-layout.anchor.y)*zoom+pan.y}}
 function relation(id){const map=getMap(),n=map.nodes.find(n=>n.id===id),p=geometry?.layout.poses.get(id),up=geometry?.layout.poses.get(n?.parent);if(!n||!p)return null;return{parent:n.parent,main:id===map.root,distance:up?Math.hypot(p.x-up.x,p.y-up.y)*geometry.zoom:0,point:{x:p.x/geometry.layout.step,y:p.y/geometry.layout.level,angle:up?Math.atan2(p.y-up.y,p.x-up.x):map.detached?.[id]?.angle||-Math.PI/2}}}
 function dropTarget(id,clientX,clientY){if(!geometry||id===getMap().root)return null;const excluded=descendants(getMap(),id),{bounds,zoom,layout}=geometry,x=clientX-bounds.left,y=clientY-bounds.top;let best=null,score=Infinity;
  for(const [key,p]of layout.poses){if(excluded.has(key))continue;const q=screenPoint(p),distance=Math.hypot(q.x-x,q.y-y),radius=(key===getMap().focus?layout.size+24:layout.size)*zoom/2+18*zoom;if(distance<=radius&&distance<score){score=distance;best=key}}
  return best;
 }
 function preview(value){dragPreview=value;if(geometry)render({pan:geometry.pan,zoom:geometry.zoom})}
 function clearPreview(){dragPreview=null}
 function descendants(map,id){const result=new Set([id]);let count=0;while(count!==result.size){count=result.size;for(const n of map.nodes)if(result.has(n.parent))result.add(n.id)}return result}
 return{render,reset,place,relation,dropTarget,preview,clearPreview,recenter(){cameraAnchor=null},get camera(){return geometry?{cx:geometry.cx,cy:geometry.cy}:null},get busy(){return busy}};
}

// Notebook geometry belongs to the same scene as its topic, not the viewport.
export function notebookRect(p,c,z){
 const r=p.d/2,gap=18*z,w=c.w*z,h=c.h*z;
 let x=c.side==='right'?p.x+r+gap:c.side==='left'?p.x-r-gap-w:p.x-r+c.offset*z,y=c.side==='top'?p.y-r-gap-h:c.side==='bottom'?p.y+r+gap:p.y-r;
 x+=(c.dx||0)*z;y+=(c.dy||0)*z;
 // Project onto the rounded border rather than the invisible square corner.
 const radius=Math.min(16*z,w/2,h/2),cx=Math.max(x+radius,Math.min(x+w-radius,p.x)),cy=Math.max(y+radius,Math.min(y+h-radius,p.y)),vx=p.x-cx,vy=p.y-cy,length=Math.hypot(vx,vy);
 let ex,ey;if(length){ex=cx+vx*radius/length;ey=cy+vy*radius/length}else{const edges=[{d:p.x-x,x,y:p.y},{d:x+w-p.x,x:x+w,y:p.y},{d:p.y-y,x:p.x,y},{d:y+h-p.y,x:p.x,y:y+h}].sort((a,b)=>a.d-b.d);ex=edges[0].x;ey=edges[0].y}
 const angle=Math.atan2(ey-p.y,ex-p.x);return{x,y,w,h,bx:p.x+Math.cos(angle)*r,by:p.y+Math.sin(angle)*r,ex,ey};
}
// Keep the document badge on the circle, away from the paper and its tools.
export function avoidNotebookBadge(p,q,z,toolbarHeight=40*z){
 const half=16*z,inside=(x,y,h)=>x>=q.x-half&&x<=q.x+q.w+half&&y>=q.y-half&&y<=q.y+h+half;
 if(!inside(q.bx,q.by,toolbarHeight))return q;
 const base=Math.atan2(q.by-p.y,q.bx-p.x),offsets=[0];for(let i=1;i<=16;i++)offsets.push(i*Math.PI/16,-i*Math.PI/16);
 for(const height of [q.h,toolbarHeight])for(const extra of [0,14*z])for(const delta of offsets){const angle=base+delta,bx=p.x+Math.cos(angle)*(p.d/2+extra),by=p.y+Math.sin(angle)*(p.d/2+extra);if(!inside(bx,by,height))return{...q,bx,by}}
 return q;
}
export function defaultNotebook(points,id,bounds,z){
 const p=points.get(id),r=p.d/2,gap=18*z,pad=14;
 const free={right:bounds.width-p.x-r-gap-pad,left:p.x-r-gap-pad,top:p.y-r-gap-pad,bottom:bounds.height-p.y-r-gap-24};
 const candidates=Object.entries(free).map(([side,space])=>{
  const horizontal=side==='right'||side==='left',w=horizontal?Math.min(400*z,Math.max(180*z,space)):Math.min(400*z,bounds.width-28),h=horizontal?Math.min(360*z,Math.max(160*z,bounds.height-(p.y-r)-24)):Math.min(360*z,Math.max(160*z,space));
  const c={side,w:Math.max(180,w/z),h:Math.max(160,h/z),offset:horizontal?0:(Math.max(pad,Math.min(bounds.width-pad-w,p.x-r))-(p.x-r))/z,open:false},q=notebookRect(p,c,z);
  let penalty=Math.max(0,-q.x)*h+Math.max(0,q.x+w-bounds.width)*h+Math.max(0,-q.y)*w+Math.max(0,q.y+h-bounds.height)*w;
  for(const [key,n] of points)if(key!==id){const overlapX=Math.max(0,Math.min(q.x+w,n.x+n.d/2)-Math.max(q.x,n.x-n.d/2)),overlapY=Math.max(0,Math.min(q.y+h,n.y+n.d/2)-Math.max(q.y,n.y-n.d/2));penalty+=overlapX*overlapY*3}
  return{c,score:w*h-penalty*6+(horizontal?50000:0)};
 });return candidates.sort((a,b)=>b.score-a.score)[0].c;
}
// Keep rendered layers bounded even when imported persisted orders are very large.
export function notebookLayers(map){
 const index=new Map(map.nodes.map((n,i)=>[n.id,i]));
 const ordered=Object.entries(map.noteCards||{}).sort((a,b)=>(a[1].order||0)-(b[1].order||0)||(index.get(a[0])||0)-(index.get(b[0])||0));
 return new Map(ordered.map(([id],i)=>[id,(i+1)*4]));
}
export function createNotebooks({getMap,element,save,onChange,getKeyboardNote}){
 const layer=document.querySelector('#notebooks'),records=new Map(),icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg>';
 let frame=null,seenMap=null,rank=0,pendingDelete=null;
 const deletion=document.querySelector('#notebook-delete-panel');deletion.addEventListener('close',()=>{pendingDelete=null});
 document.querySelector('#notebook-delete-cancel').onclick=()=>deletion.close();
 document.querySelector('#notebook-delete-confirm').onclick=()=>{if(!pendingDelete)return;const {map,node,id}=pendingDelete,rec=records.get(id),oldText=node.note,oldBold=node.noteBold,oldCard=map.noteCards?.[id];if(rec){clearTimeout(rec.timer);rec.dirty=false}node.note='';delete node.noteBold;delete map.noteCards[id];if(!Object.keys(map.noteCards).length)delete map.noteCards;if(!save()){node.note=oldText;if(oldBold)node.noteBold=oldBold;if(!map.noteCards)map.noteCards=Object.create(null);Object.defineProperty(map.noteCards,id,{value:oldCard,writable:true,enumerable:true,configurable:true});if(rec)rec.dirty=true;document.querySelector('#notebook-delete-error').textContent='Не удалось удалить: сохранение недоступно.';return}if(rec){rec.editor.destroy();rec.badge.remove();rec.wrap.remove();rec.svg.remove();records.delete(id)}pendingDelete=null;deletion.close();onChange()};
 const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
 function commit(rec){clearTimeout(rec.timer);if(!rec.dirty)return true;const draft=rec.editor.state;rec.node.note=draft.text;if(draft.bold.length)rec.node.noteBold=draft.bold;else delete rec.node.noteBold;if(!save()){return false}rec.dirty=false;rec.badge.classList.toggle('has-note',Boolean(rec.node.note));return true}
 function flush(){let ok=true;for(const rec of records.values())if(!commit(rec))ok=false;return ok}
 function config(id){return own(getMap().noteCards,id)}
 function front(id){const c=config(id);if(!c)return;rank=Math.max(rank,...Object.values(getMap().noteCards||{}).map(v=>v.order||0));if(rank>=999999999){rank=0;for(const item of Object.values(getMap().noteCards||{}).sort((a,b)=>(a.order||0)-(b.order||0)))item.order=++rank}c.order=++rank;const levels=notebookLayers(getMap());for(const [key,item]of records)layers(item,levels.get(key)||0);for(const button of layer.querySelectorAll('.attachment-badge'))button.style.zIndex=String((levels.get(button.dataset.filesId)||0)+3)}
 function layers(rec,base){rec.svg.style.zIndex=String(base);rec.wrap.style.zIndex=String(base+1);rec.badge.style.zIndex=String(base+2)}
 // Search placement is temporary. Keep the saved dimensions until an explicit move or resize.
 let landed=null;
 function land(id,box){
  const m=getMap();
  if(!m.noteCards)m.noteCards=Object.create(null);
  if(!config(id))Object.defineProperty(m.noteCards,id,{value:{...box},writable:true,enumerable:true,configurable:true});
  config(id).open=true;
  landed={map:m,id,box};
  front(id);
 }
 function adoptPlacement(id){
  if(landed?.map===getMap()&&landed.id===id){
   Object.assign(config(id),landed.box);
   landed=null;
  }
 }
 function toggle(id){if(!frame)return;const m=getMap(),p=frame.points.get(id);if(!p)return;const rec=records.get(id);if(rec&&!commit(rec))return;let c=config(id);if(!c){c=defaultNotebook(frame.points,id,frame.bounds,frame.zoom);if(!m.noteCards)m.noteCards=Object.create(null);Object.defineProperty(m.noteCards,id,{value:c,writable:true,enumerable:true,configurable:true})}c.open=!c.open;if(c.open)front(id);save();onChange()}
 let closeSize=null;
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.note-size'))closeSize?.()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSize?.()});
 function make(n){
  const badge=element('button',undefined,'notebook notebook-badge');badge.type='button';badge.innerHTML=icon;badge.dataset.noteId=n.id;badge.setAttribute('aria-label','Конспект: '+n.title);
  const wrap=element('div',undefined,'notebook notebook-wrap'),card=element('section',undefined,'notebook-card'),head=element('div',undefined,'notebook-head'),title=element('strong',n.title),tools=element('div',undefined,'notebook-tools'),move=element('button',undefined,'notebook-move'),remove=element('button',undefined,'notebook-delete');
  move.type=remove.type='button';move.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9V3M9 6l3-3 3 3M15 12h6M18 9l3 3-3 3M12 15v6M9 18l3 3 3-3M9 12H3M6 9l-3 3 3 3"/></svg>';move.setAttribute('aria-label','Переместить конспект: удерживай и тяни');move.title='Удерживай и тяни, чтобы переместить';
  remove.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7"/></svg>';remove.setAttribute('aria-label','Удалить конспект');remove.title='Удалить конспект';tools.append(move,remove);const bold=element('button','Ж','notebook-bold');bold.type='button';bold.setAttribute('aria-label','Жирный текст');bold.setAttribute('aria-pressed','false');tools.prepend(bold);head.append(tools,title);
  const text=element('div',undefined,'notebook-editor');text.dataset.nodeId=n.id;text.setAttribute('aria-label','Конспект: '+n.title);text.dataset.placeholder='Запиши, что важно знать об этой теме…';
  const actions=element('div',undefined,'notebook-actions'),clear=element('button','Очистить'),resize=element('button',undefined,'notebook-resize');for(const b of [clear,resize])b.type='button';resize.setAttribute('aria-label','Изменить размер конспекта');resize.title='Изменить размер';resize.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14v5h5M14 5h5v5M5 19L19 5"/></svg>';actions.append(clear);tools.append(resize);card.append(head,text,actions);wrap.append(card);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),line=document.createElementNS('http://www.w3.org/2000/svg','path');svg.classList.add('notebook-line');svg.setAttribute('aria-hidden','true');svg.append(line);layer.append(svg,wrap,badge);
  const rec={node:n,badge,wrap,card,title,text,line,svg,head,actions,dirty:false,timer:null,wasOpen:null};
  const group=element('div',undefined,'note-size'),menu=element('div',undefined,'size-menu');
  function button(label,value){
   const b=element('button',value);b.type='button';b.title=label;b.setAttribute('aria-label',label);
   b.onpointerdown=e=>e.preventDefault();
   return b;
  }
  const font=button('Размер шрифта','Аа'),less=button('Уменьшить шрифт','−'),more=button('Увеличить шрифт','+'),value=element('output');
  const fold=button('Свернуть конспект','');fold.innerHTML=icon;fold.className='notebook-fold';
  menu.append(less,value,more);group.append(font,menu);bold.after(group);tools.append(fold);
  function hide(){menu.hidden=true;font.setAttribute('aria-expanded','false');if(closeSize===hide)closeSize=null}
  hide();
  function showSize(size){
   value.textContent=size;less.disabled=size<=12;more.disabled=size>=32;
  }
  font.onclick=()=>{
   const opening=menu.hidden;closeSize?.();if(!opening)return;
   showSize(parseInt(getComputedStyle(text).fontSize,10));
   menu.hidden=false;font.setAttribute('aria-expanded','true');closeSize=hide;
  };
  for(const [b,step] of [[less,-1],[more,1]])b.onclick=()=>{
   const size=Number(value.textContent)+step;
   config(n.id).fontSize=size;text.style.fontSize=size+'px';showSize(size);save();
  };
  rec.hideSize=hide;
  fold.onclick=badge.onclick=()=>{hide();toggle(n.id)};wrap.onpointerdown=()=>{front(n.id);save()};remove.onclick=()=>{pendingDelete={map:getMap(),node:n,id:n.id};document.querySelector('#notebook-delete-title').textContent='Удалить конспект темы «'+n.title+'»?';document.querySelector('#notebook-delete-error').textContent='';deletion.showModal()};rec.editor=createNoteEditor(text,{text:n.note,bold:n.noteBold||[],onChange:()=>{rec.dirty=true;clearTimeout(rec.timer);rec.timer=setTimeout(()=>commit(rec),350)},onSelection:active=>bold.setAttribute('aria-pressed',String(active))});bold.onpointerdown=e=>{e.preventDefault()};bold.onclick=()=>rec.editor.bold();text.onblur=()=>commit(rec);clear.onclick=()=>{rec.editor.clear();commit(rec);text.focus({preventScroll:true})};
  let moving=null;
  move.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();adoptPlacement(n.id);const c=config(n.id);moving={x:e.clientX,y:e.clientY,dx:c.dx||0,dy:c.dy||0,active:false,timer:null};moving.timer=setTimeout(()=>{if(moving){moving.active=true;move.classList.add('moving')}},350);move.setPointerCapture(e.pointerId)};
  move.onpointermove=e=>{if(!moving?.active)return;const c=config(n.id);c.dx=Math.max(-100000,Math.min(100000,moving.dx+(e.clientX-moving.x)/frame.zoom));c.dy=Math.max(-100000,Math.min(100000,moving.dy+(e.clientY-moving.y)/frame.zoom));onChange()};
  function endMove(cancel){if(!moving)return;clearTimeout(moving.timer);if(cancel){const c=config(n.id);c.dx=moving.dx;c.dy=moving.dy;onChange()}else if(moving.active)save();moving=null;move.classList.remove('moving')}
  move.onpointerup=()=>endMove(false);move.onpointercancel=()=>endMove(true);move.onlostpointercapture=()=>endMove(true);
  move.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();adoptPlacement(n.id);const c=config(n.id);c.dx=Math.max(-100000,Math.min(100000,(c.dx||0)+(e.key==='ArrowRight'?16:e.key==='ArrowLeft'?-16:0)));c.dy=Math.max(-100000,Math.min(100000,(c.dy||0)+(e.key==='ArrowDown'?16:e.key==='ArrowUp'?-16:0)));save();onChange()};
  let sizing=null;
  resize.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();adoptPlacement(n.id);const c=config(n.id);sizing={x:e.clientX,y:e.clientY,start:{...c,w:parseFloat(rec.wrap.style.width),h:parseFloat(rec.wrap.style.height)},original:{w:c.w,h:c.h,dx:c.dx||0,dy:c.dy||0}};resize.setPointerCapture(e.pointerId)};
  resize.onpointermove=e=>{if(!sizing)return;const c=config(n.id);Object.assign(c,resizeNotebook(sizing.start,(e.clientX-sizing.x)/frame.zoom,(e.clientY-sizing.y)/frame.zoom));onChange()};
  resize.onpointerup=()=>{if(sizing){sizing=null;save()}};resize.onpointercancel=()=>{if(sizing){Object.assign(config(n.id),sizing.original);sizing=null;onChange()}};
  resize.onlostpointercapture=resize.onpointercancel;resize.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();adoptPlacement(n.id);const c=config(n.id);Object.assign(c,resizeNotebook({...c,w:parseFloat(rec.wrap.style.width),h:parseFloat(rec.wrap.style.height)},e.key==='ArrowLeft'?-16:e.key==='ArrowRight'?16:0,e.key==='ArrowDown'?16:e.key==='ArrowUp'?-16:0));save();onChange()};rec.cancelGestures=()=>{endMove(true);resize.onpointercancel()};return rec;
 }
 function draw(points,{bounds,zoom,map,busy}){
  if(seenMap!==map){landed=null;flush();for(const r of records.values()){clearTimeout(r.timer);r.editor.destroy();r.badge.remove();r.wrap.remove();r.svg.remove()}records.clear();seenMap=map;rank=Math.max(0,...Object.values(map.noteCards||{}).map(c=>c.order||0))}
  frame={points,bounds,zoom};const levels=notebookLayers(map);
  for(const n of map.nodes){let c=config(n.id);if(!n.note&&!c&&!records.has(n.id))continue;let rec=records.get(n.id);if(!rec){rec=make(n);records.set(n.id,rec)}const p=points.get(n.id);rec.node=n;rec.title.textContent=n.title;rec.text.setAttribute('aria-label','Конспект: '+n.title);rec.badge.setAttribute('aria-label','Конспект: '+n.title);
   if(!p||p.opacity<.01){
    rec.badge.hidden=rec.wrap.hidden=true;rec.svg.style.display='none';
    if(!c?.open){
     if(landed?.id===n.id)landed=null;
     rec.card.dataset.open='false';rec.wasOpen=false;rec.card.inert=true;
     rec.wrap.classList.remove('search-landed');
    }
    continue
   }
   c=c||defaultNotebook(points,n.id,bounds,zoom);layers(rec,levels.get(n.id)||0);const open=Boolean(c.open),now=performance.now();if(rec.wasOpen===true&&!open){rec.closingZoom=rec.renderZoom||zoom;rec.closingWidth=rec.renderWidth;rec.closingHeight=rec.renderHeight;rec.closingUntil=now+240}if(open)rec.closingUntil=0;const cardZoom=!open&&now<rec.closingUntil?rec.closingZoom:zoom;rec.renderZoom=cardZoom;const found=landed?.map===map&&landed.id===n.id;
   if(!open)rec.hideSize();
   const size=c.fontSize;
   rec.text.style.fontSize=Number.isInteger(size)&&size>=12&&size<=32?size+'px':'';
   if(found&&!open)landed=null;
   rec.wrap.classList.toggle('search-landed',Boolean(found&&open));
   const effective={...c,...(found&&open?landed.box:{})};if(getKeyboardNote?.()===n.id){effective.w=Math.min(c.w,(bounds.width-28)/cardZoom);effective.h=Math.min(c.h,Math.max(120,((window.visualViewport?.height||innerHeight)-100)/cardZoom))}if(!open&&now<rec.closingUntil){effective.w=rec.closingWidth||effective.w;effective.h=rec.closingHeight||effective.h}rec.wrap.style.width=effective.w+'px';const metricsKey=effective.w+'|'+n.title;if(rec.metricsKey!==metricsKey){rec.metricsKey=metricsKey;rec.minHeight=rec.head.offsetHeight+rec.actions.offsetHeight+26;rec.toolbarHeight=rec.head.firstElementChild.offsetHeight}effective.h=Math.max(effective.h,rec.minHeight);rec.renderWidth=effective.w;rec.renderHeight=effective.h;const q=avoidNotebookBadge(p,notebookRect(p,effective,cardZoom),zoom,(rec.toolbarHeight||40)*cardZoom);
   rec.badge.hidden=rec.wrap.hidden=false;rec.svg.style.display='';rec.badge.setAttribute('aria-expanded',String(open));rec.badge.title=(open?'Свернуть':'Развернуть')+' конспект';Object.assign(rec.badge.style,{left:q.bx+'px',top:q.by+'px',transform:'translate(-50%,-50%) scale('+zoom+')',opacity:p.opacity,pointerEvents:busy?'none':''});
   Object.assign(rec.wrap.style,{left:q.x+'px',top:q.y+'px',width:effective.w+'px',height:effective.h+'px',transform:'scale('+cardZoom+')',opacity:p.opacity,pointerEvents:open&&!busy?'auto':'none'});
   rec.card.style.transformOrigin=((q.bx-q.x)/cardZoom)+'px '+((q.by-q.y)/cardZoom)+'px';if(rec.wasOpen===null&&open)rec.card.getBoundingClientRect();rec.card.dataset.open=String(open);rec.wasOpen=open;rec.card.inert=!open;rec.badge.classList.toggle('has-note',Boolean(n.note));
   rec.line.setAttribute('d',`M${q.bx} ${q.by}L${q.ex} ${q.ey}`);rec.svg.style.opacity=open?p.opacity:0;

  }
 }
 window.addEventListener('pagehide',flush);return{draw,toggle,flush,land,record:id=>records.get(id),cancelGestures(){for(const rec of records.values())rec.cancelGestures?.()}};
}

// The right/top edges stay fixed while the user pulls the left/bottom corner.
export function resizeNotebook(c,deltaX,deltaY){
 const w=Math.max(180,Math.min(1600,c.w-deltaX)),h=Math.max(160,Math.min(1600,c.h+deltaY));
 return{w,h,dx:Math.max(-100000,Math.min(100000,(c.dx||0)+(c.side==='left'?0:c.w-w))),dy:Math.max(-100000,Math.min(100000,(c.dy||0)+(c.side==='top'?h-c.h:0)))};
}
