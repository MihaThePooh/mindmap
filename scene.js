import {branchAngle} from './model.js?v=14';
// A topic is a depth layer: entering enlarges its parent into the foreground;
// returning shrinks that foreground and gathers the old neighborhood from outside.
export function createScene({getMap,bindNode,element}){
 const canvas=document.querySelector('#canvas'),nodeLayer=document.querySelector('#nodes'),edgeLayer=document.querySelector('#edges');
 let mapId=null,layouts=new Map(),headings=new Map(),points=new Map(),view=null,raf=0,generation=0,busy=false,fieldPositions=new Map(),fieldOffset={x:0,y:0},labelPoses=new Map(),geometry=null;
 const textMeasure=document.createElement('canvas').getContext('2d');
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function reset(){cancelAnimationFrame(raf);generation++;labelPoses.clear();layouts.clear();headings.clear();points.clear();fieldPositions.clear();fieldOffset={x:0,y:0};view=null;mapId=null;busy=false;canvas.setAttribute('aria-busy','false')}
 const children=(m,id)=>m.nodes.filter(n=>n.parent===id);
 function ancestor(m,a,b){let node=m.nodes.find(n=>n.id===b);while(node){if(node.id===a)return true;node=m.nodes.find(n=>n.id===node.parent)}return false}
 function render({animate,pan,zoom=1}){
  const m=getMap(),n=m.nodes.find(v=>v.id===m.focus);if(mapId!==m.id){reset();mapId=m.id}
  cancelAnimationFrame(raf);const token=++generation,previous=view,back=previous&&ancestor(m,n.id,previous);
  const kids=children(m,n.id),parent=m.nodes.find(v=>v.id===n.parent),cross=m.links.filter(l=>l.includes(n.id)).map(l=>m.nodes.find(v=>v.id===l.find(id=>id!==n.id))).filter(v=>v.id!==n.parent&&!kids.some(k=>k.id===v.id));
  const neighbors=[...kids,...cross],bounds=canvas.getBoundingClientRect(),mobile=bounds.width<600;
  const baseCx=bounds.width/2,baseCy=Math.max(bounds.height*.44,Math.min(bounds.height*.58,document.querySelector('#note-preview')?.hidden?0:document.querySelector('#note-preview').getBoundingClientRect().bottom-bounds.top+220)),cx=baseCx+pan.x,cy=baseCy+pan.y,normalSize=mobile?74:94,activeSize=mobile?110:132,foregroundSize=Math.min(bounds.width*.86,mobile?350:430);
  const rx=Math.max(90,Math.min(245,(bounds.width-normalSize)/2-12)),ry=Math.max(115,Math.min(185,bounds.height*.25));
  // Derive every layer's heading from its position in the parent's layer.
  // Reconstruct ancestors on reload so orientation does not depend on tap history.
  function layoutFor(id){
   const topic=m.nodes.find(v=>v.id===id),siblings=children(m,id),links=m.links.filter(l=>l.includes(id)).map(l=>m.nodes.find(v=>v.id===l.find(k=>k!==id))).filter(v=>v.id!==topic.parent&&!siblings.some(k=>k.id===v.id));
   const list=[...siblings,...links];
   const heading=topic.parent===null?-Math.PI/2:branchAngle(m,topic.parent,id,layoutFor(topic.parent).get(id)??-Math.PI/2);
   if(!layouts.has(id))layouts.set(id,new Map());const slots=layouts.get(id);
   if(headings.has(id)){const delta=Math.atan2(Math.sin(heading-headings.get(id)),Math.cos(heading-headings.get(id)));if(Math.abs(delta)>1e-8)for(const [key,angle] of slots)slots.set(key,angle+delta)}
   headings.set(id,heading);
   for(const [i,v] of list.entries())if(!slots.has(v.id)){
    const begin=heading-Math.PI/2-.22,span=Math.PI+.44;
    let angle=topic.parent===null?-Math.PI/2+i*2*Math.PI/list.length:begin+(list.length===1?span/2:i*span/(list.length-1));
    const gap=a=>Math.min(Math.PI,...[...slots.values()].map(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))));
    if(gap(angle)<.45){let score=-1;for(let j=0;j<64;j++){const a=topic.parent===null?-Math.PI+j*2*Math.PI/64:begin+j*span/63;if(gap(a)>score){score=gap(a);angle=a}}}
    slots.set(v.id,angle);
   }
   return slots;
  }
  const angles=layoutFor(n.id),entry=parent?branchAngle(m,parent.id,n.id,layoutFor(parent.id).get(n.id)??-Math.PI/2):-Math.PI/2;
  const vx=-Math.cos(entry)*rx,vy=-Math.sin(entry)*ry,margin=foregroundSize*.02;
  const sideMargin=foregroundSize*.15;
  const tx=Math.abs(vx)<.001?Infinity:((vx>0?bounds.width+sideMargin:-sideMargin)-baseCx)/vx;
  const ty=Math.abs(vy)<.001?Infinity:((vy>0?bounds.height+margin:-margin)-baseCy)/vy;
  const reach=Math.min(tx,ty),foreground={x:baseCx+vx*reach,y:baseCy+vy*reach,d:foregroundSize,opacity:.72};
  // A diagonal foreground is a broad corner, not a narrow clipped button.
  const corner=(foreground.x<0||foreground.x>bounds.width)?foreground.y<bounds.height*.24||foreground.y>bounds.height*.76:foreground.x<bounds.width*.24||foreground.x>bounds.width*.76;
  if(parent&&corner){
   foreground.d=Math.min(bounds.width*1.2,mobile?580:720);
   foreground.x=foreground.x<baseCx?-bounds.width*.06:bounds.width*1.06;
   foreground.y=foreground.y<baseCy?-bounds.height*.02:bounds.height*1.02;
  }
  foreground.x+=pan.x;foreground.y+=pan.y;
  const parentDiameter=foreground.d;
  const targets=new Map([[n.id,{x:cx,y:cy,d:activeSize,opacity:1}]]);
  if(parent)targets.set(parent.id,foreground);
  for(const v of neighbors){const a=angles.get(v.id);targets.set(v.id,{x:cx+rx*Math.cos(a),y:cy+ry*Math.sin(a),d:normalSize,opacity:1})}
  for(const [id,p] of targets){const items=m.positions&&Object.hasOwn(m.positions,n.id)?m.positions[n.id]:null,saved=items&&Object.hasOwn(items,id)?items[id]:null;if(saved&&id!==parent?.id){p.x=cx+saved.x*rx;p.y=cy+saved.y*ry}}
  // Retain every ancestor and sibling branch in the same scene. Only the
  // camera changes; visiting a layer never removes the rest of the map.
  let cursor=n;
  while(cursor.parent!==null){
   const up=m.nodes.find(v=>v.id===cursor.parent),child=targets.get(cursor.id);
   if(!targets.has(up.id)){
    const angle=branchAngle(m,up.id,cursor.id,layoutFor(up.id).get(cursor.id)??-Math.PI/2);
    targets.set(up.id,{x:child.x-Math.cos(angle)*rx*1.7,y:child.y-Math.sin(angle)*ry*1.7,d:normalSize,opacity:1});
   }
   cursor=up;
  }
  const parentDistance=parent?Math.hypot(foreground.x-baseCx,foreground.y-baseCy):0,parentInitial=parent?Math.hypot(foreground.x-pan.x-baseCx,foreground.y-pan.y-baseCy)||1:1,depth=Math.min(1,parentDistance/parentInitial),prominence=depth*depth*(3-2*depth);
  const placementsFor=id=>m.positions&&Object.hasOwn(m.positions,id)?m.positions[id]:null;
  function expand(id){
   const origin=targets.get(id),slots=layoutFor(id),placements=placementsFor(id),self=placements&&Object.hasOwn(placements,id)?placements[id]:null,spread=id===parent?.id?1+.65*prominence:1.65;
   for(const topic of children(m,id)){
    if(!targets.has(topic.id)){
     const saved=placements&&Object.hasOwn(placements,topic.id)?placements[topic.id]:null,angle=slots.get(topic.id),dx=saved?saved.x-(self?.x||0):Math.cos(angle),dy=saved?saved.y-(self?.y||0):Math.sin(angle);
     targets.set(topic.id,{x:origin.x+dx*rx*spread,y:origin.y+dy*ry*spread,d:normalSize,opacity:1});
    }
    expand(topic.id);
   }
  }
  expand(m.root);
  // Approaching the foreground parent by panning restores a readable topic,
  // while all of its connections stay attached through the depth change.
  if(parent)targets.get(parent.id).d=activeSize+(parentDiameter-activeSize)*prominence;
  for(const [id,p] of targets){const placements=placementsFor(n.id),saved=placements&&Object.hasOwn(placements,id)?placements[id]:null;if(saved&&id!==parent?.id){p.x=cx+saved.x*rx;p.y=cy+saved.y*ry}}
  for(const [id,p] of targets){p.x=baseCx+(p.x-baseCx-pan.x)*zoom+pan.x;p.y=baseCy+(p.y-baseCy-pan.y)*zoom+pan.y;p.d*=zoom}
  geometry={bounds,cx:baseCx+pan.x,cy:baseCy+pan.y,rx:rx*zoom,ry:ry*zoom,pan:{...pan},parent:parent?.id,zoom};
  const old=new Map(points),navigating=Boolean(animate&&previous&&!reduced()&&(previous!==n.id||[...targets].some(([id,p])=>{const a=old.get(id);return !a||Math.hypot(a.x-p.x,a.y-p.y)>.5})));
  const oldLabels=new Map(labelPoses);
  const travelMs=468,revealMs=312,selectedStart=old.get(n.id)||(back?foreground:{x:cx,y:cy-ry,d:normalSize,opacity:1});
  // The repeated grid has no outer edge or allocated bitmap. Its origin is
  // translated together with the field, including animated focus changes.
  const fieldStart={...fieldOffset};
  if(!fieldPositions.has(n.id))fieldPositions.set(n.id,previous?{x:fieldOffset.x+cx-selectedStart.x-pan.x,y:fieldOffset.y+cy-selectedStart.y-pan.y}:{x:0,y:0});
  const baseField=fieldPositions.get(n.id),fieldTarget={x:baseField.x+pan.x,y:baseField.y+pan.y};
  function moveField(value){fieldOffset=value;canvas.style.backgroundPosition=value.x+'px '+value.y+'px'}
  const visibleIds=new Set([...targets.keys(),...(navigating?[...old.keys()]:[])]),nodes=new Map();nodeLayer.replaceChildren();edgeLayer.replaceChildren();
  for(const id of visibleIds){const topic=m.nodes.find(v=>v.id===id);if(!topic)continue;
   const b=element('button',undefined,'node'+(id===n.id?' active':'')+(id===n.parent?' parent':'')+(cross.some(v=>v.id===id)?' cross':''));const caption=element('span',undefined,'node-caption');const title=element('span',undefined,'node-title');
   textMeasure.font='500 10px Georgia';let row='';const rows=[];
   for(const word of topic.title.split(/\s+/)){const next=row?row+' '+word:word;if(row&&textMeasure.measureText(next).width>60){rows.push(row);row=word}else row=next}if(row)rows.push(row);
   for(const [i,row] of rows.entries())title.append(element('span',row+(i<rows.length-1?' ':''),'title-row'));caption.append(title);b.append(caption);
   const count=children(m,id).length,sub=element('small',id===n.id?'Конспект':id===n.parent?'Назад':topic.note?'Есть конспект':count?count+' '+(count===1?'связь':count<=4?'связи':'связей'):topic.note?'Есть заметка':'');if(sub.textContent)caption.append(sub);
   b.dataset.rows=rows.length;b.dataset.id=id;b.setAttribute('aria-label',topic.title);bindNode(b,id);nodes.set(id,b);nodeLayer.append(b);
  }
  const edges=[],pairs=new Set();
  function edge(a,b,isCross=false){const key=[a,b].sort().join('|');if(pairs.has(key)||!nodes.has(a)||!nodes.has(b))return;pairs.add(key);const line=document.createElementNS('http://www.w3.org/2000/svg','path');if(isCross)line.classList.add('cross');line.dataset.from=a;line.dataset.to=b;edgeLayer.append(line);edges.push({a,b,line})}
  for(const topic of m.nodes)if(topic.parent!==null)edge(topic.parent,topic.id);
  for(const [a,b] of m.links)edge(a,b,true);
  if(navigating)for(const id of old.keys()){const topic=m.nodes.find(v=>v.id===id);if(topic?.parent)edge(topic.parent,id)}
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d+(b.d-a.d)*t,opacity:a.opacity+(b.opacity-a.opacity)*t});
  function outside(id,target){let dx=target.x-cx,dy=target.y-cy;const factor=Math.max((bounds.width/2+normalSize)/Math.max(1,Math.abs(dx)),(bounds.height+normalSize)/Math.max(1,Math.abs(dy)));const scale=Math.min(8,Math.max(2,factor));return{x:cx+dx*scale,y:cy+dy*scale,d:normalSize,opacity:0}}
  // Text uses the same fixed-size letterforms in every phase. Only transforms
  // change; there is no clone/original hand-off at the end of a journey.
  const metrics=new Map();
  for(const [id,b] of nodes){
   const title=b.querySelector('.node-title'),small=b.querySelector('small');textMeasure.font='500 10px Georgia';
   const width=Math.max(...[...title.children].map(row=>textMeasure.measureText(row.textContent.trim()).width));
   metrics.set(id,{width,rows:title.children.length,small:small?.textContent||'',long:m.nodes.find(v=>v.id===id).title.length>45});
  }
  function labelAt(id,p){
   const v=metrics.get(id),near=id===parent?.id;
   let scale=near?(v.long ? .9 : Math.min(2,1.2+.8*Math.max(0,p.d/zoom-activeSize)/Math.max(1,parentDiameter-activeSize))):Math.min(id===n.id?1.2:1,Math.max(.7,(p.d/zoom-22)/Math.max(1,v.width)));
   if(near){const x=p.x-pan.x,visibleWidth=Math.max(0,Math.min(bounds.width,x+p.d/2)-Math.max(0,x-p.d/2));scale=Math.min(scale,Math.max(.7,(visibleWidth-24)/Math.max(1,v.width+2)))}
   const subScale=near?1:.7,titleHeight=v.rows*12*scale,subHeight=v.small?12*subScale:0,gap=v.small?5:0;
   const width=Math.max(v.width*scale,v.small.length*6*subScale)+16,height=titleHeight+subHeight+gap;
   let x=p.x-pan.x,y=p.y-pan.y;
   if(near){
    const dx=baseCx-x,dy=baseCy-y,len=Math.hypot(dx,dy)||1,offset=Math.max(0,p.d/2-55);
    x+=dx/len*offset;y+=dy/len*offset;
    x=Math.max(width/2+12,Math.min(bounds.width-width/2-12,x));
    y=Math.max(height/2+12,Math.min(bounds.height-height/2-12,y));
    const atCorner=(p.x-pan.x<bounds.width*.24||p.x-pan.x>bounds.width*.76)&&(p.y-pan.y<bounds.height*.24||p.y-pan.y>bounds.height*.76);
    if(atCorner&&p.d/zoom>activeSize*1.5){x=p.x-pan.x<baseCx?width/2+12:bounds.width-width/2-12;y=p.y-pan.y<baseCy?height/2+18:bounds.height-height/2-30;}
    if(Math.abs(x-baseCx)<width/2+activeSize/2+8&&Math.abs(y-baseCy)<height/2+activeSize/2+8){
     if(Math.abs(x-baseCx)>20)x=x<baseCx?12+width/2:bounds.width-12-width/2;
     else y=baseCy+(y<baseCy?-1:1)*(activeSize/2+height/2+12);
    }
    for(const obstacle of [canvas.querySelector('.canvas-tools'),document.querySelector('#note-preview')].filter(el=>el&&!el.hidden)){const tools=obstacle.getBoundingClientRect(),left=tools.left-bounds.left,top=tools.top-bounds.top;
     if(x+width/2>left-8&&x-width/2<left+tools.width+8&&y+height/2>top-8&&y-height/2<top+tools.height+8)y=top<baseCy?top+tools.height+height/2+12:top-height/2-12;
    }
   }
   if(near)return{x:p.x+(x+pan.x-p.x)*prominence,y:p.y+(y+pan.y-p.y)*prominence,scale:(1.2+(scale-1.2)*prominence)*zoom,subScale:(.7+(subScale-.7)*prominence)*zoom};
   return{x:x+pan.x,y:y+pan.y,scale:scale*zoom,subScale:subScale*zoom};
  }
  const endLabels=new Map([...targets].map(([id,p])=>[id,labelAt(id,p)]));
  function draw(shown,t=1){
   points=shown;const currentLabels=new Map();
   for(const [id,b] of nodes){const p=shown.get(id);if(!p)continue;
    b.style.left=p.x+'px';b.style.top=p.y+'px';b.style.setProperty('--diameter',p.d+'px');b.style.opacity=p.opacity;b.style.pointerEvents=busy?'none':'';
    b.classList.toggle('foreground',id===parent?.id);b.classList.toggle('dragging',canvas.dataset.dragNode===id);
    const from=oldLabels.get(id),to=endLabels.get(id),oldPoint=old.get(id),target=targets.get(id),v=metrics.get(id);
    let label=to||from;
    if(navigating&&from&&oldPoint){
     const dest=to||{x:p.x,y:p.y,scale:0,subScale:0},reference=target||p;
     label={x:p.x+(from.x-oldPoint.x)*(1-t)+(dest.x-reference.x)*t,y:p.y+(from.y-oldPoint.y)*(1-t)+(dest.y-reference.y)*t,scale:from.scale+(dest.scale-from.scale)*t,subScale:from.subScale+(dest.subScale-from.subScale)*t};
    }else if(to&&target)label={...to,x:p.x+to.x-target.x,y:p.y+to.y-target.y};
    if(!label)continue;currentLabels.set(id,label);
    const caption=b.querySelector('.node-caption'),title=b.querySelector('.node-title'),small=b.querySelector('small'),border=id===n.id?2:1.5;
    const th=v.rows*12*label.scale,sh=small?12*label.subScale:0,gap=small?5:0,total=th+sh+gap;
    const width=Math.max(v.width*label.scale,v.small.length*6*label.subScale)+16;
    Object.assign(caption.style,{left:(label.x-p.x+p.d/2-border)+'px',top:(label.y-p.y+p.d/2-border)+'px',width:width+'px',height:total+'px'});
    Object.assign(title.style,{width:Math.max(v.width+2,1)+'px',top:th/2+'px',transform:'translate(-50%,-50%) scale('+label.scale+')'});
    if(small)Object.assign(small.style,{top:(th+gap+sh/2)+'px',transform:'translate(-50%,-50%) scale('+label.subScale+')'});
   }
   labelPoses=currentLabels;
   for(const e of edges){const a=shown.get(e.a),b=shown.get(e.b);if(!a||!b)continue;const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),ra=Math.max(a.d,18)/2+1,rb=Math.max(b.d,18)/2+1;
    if(length<=ra+rb){e.line.setAttribute('d',`M${a.x},${a.y} L${a.x},${a.y}`);e.line.style.opacity=0;continue}
    const ux=dx/length,uy=dy/length;e.line.setAttribute('d',`M${a.x+ux*ra},${a.y+uy*ra} L${b.x-ux*rb},${b.y-uy*rb}`);e.line.style.opacity=Math.min(a.opacity,b.opacity)}
  }
  function finish(){moveField(fieldTarget);busy=false;canvas.dataset.phase='idle';canvas.setAttribute('aria-busy','false');for(const [id,b] of nodes)if(!targets.has(id))b.remove();draw(new Map(targets))}
  view=n.id;canvas.dataset.depth=parent?'nested':'root';canvas.dataset.direction=back?'back':'forward';
  if(!navigating){finish();return}
  busy=true;canvas.setAttribute('aria-busy','true');canvas.dataset.phase='travel';const start=performance.now();
  // Retained topics follow their visible geometry. On return, unseen siblings
  // start beyond the viewport rather than being emitted by the central topic.
  const arrivals=new Map();for(const [id,target] of targets){
   if(id===n.id||old.has(id))continue;
   arrivals.set(id,id===n.parent?{...foreground,opacity:0}:back?outside(id,target):{x:cx,y:cy,d:normalSize*.3,opacity:0});
  }
  // On return the closing branch and its descendants converge to the same
  // moving topic, reversing the earlier outward reveal.
  let closing=m.nodes.find(v=>v.id===previous);
  while(closing&&closing.parent!==n.id&&closing.parent!==null)closing=m.nodes.find(v=>v.id===closing.parent);
  const collapse=targets.get(closing?.id)||targets.get(previous)||{x:cx,y:cy};
  const travelEnds=new Map();for(const [id,from] of old){
   if(id===n.id)travelEnds.set(id,targets.get(id));
   else if(targets.has(id))travelEnds.set(id,targets.get(id));
   else{const dx=from.x-selectedStart.x,dy=from.y-selectedStart.y;travelEnds.set(id,back?{x:collapse.x,y:collapse.y,d:0,opacity:0}:{x:cx+dx*3.1,y:cy+dy*3.1,d:from.d*2.2,opacity:0})}
  }
  function frame(now){if(token!==generation)return;const elapsed=now-start,t=Math.min(1,elapsed/travelMs),ease=t*t*(3-2*t),opening=Math.max(0,Math.min(1,(elapsed-travelMs)/revealMs)),out=1-Math.pow(1-opening,3),shown=new Map();
   for(const id of visibleIds){
    if(id===n.id){shown.set(id,lerp(selectedStart,targets.get(id),ease));continue}
    if(old.has(id)){shown.set(id,lerp(old.get(id),travelEnds.get(id),ease));continue}
    if(targets.has(id))shown.set(id,lerp(arrivals.get(id),targets.get(id),out));
   }
   moveField({x:fieldStart.x+(fieldTarget.x-fieldStart.x)*ease,y:fieldStart.y+(fieldTarget.y-fieldStart.y)*ease});
   if(t===1)canvas.dataset.phase=back?'gather':'reveal';draw(shown,ease);
   if(elapsed<travelMs+revealMs)raf=requestAnimationFrame(frame);else finish();
  }frame(start);
 }
 function place(id,screenX,screenY){
  if(busy||!geometry||id===geometry.parent)return false;
  const m=getMap();if(!points.has(id))return false;
  if(!m.positions)m.positions=Object.create(null);if(!Object.hasOwn(m.positions,view))Object.defineProperty(m.positions,view,{value:Object.create(null),writable:true,enumerable:true,configurable:true});
  Object.defineProperty(m.positions[view],id,{value:{x:(screenX-geometry.bounds.left-geometry.cx)/geometry.rx,y:(screenY-geometry.bounds.top-geometry.cy)/geometry.ry},writable:true,enumerable:true,configurable:true});
  render({animate:false,pan:geometry.pan,zoom:geometry.zoom});return true;
 }
 return{render,reset,place,get busy(){return busy}};
}
