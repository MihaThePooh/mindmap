// A topic is a depth layer: entering enlarges its parent into the foreground;
// returning shrinks that foreground and gathers the old neighborhood from outside.
export function createScene({getMap,bindNode,element}){
 const canvas=document.querySelector('#canvas'),nodeLayer=document.querySelector('#nodes'),edgeLayer=document.querySelector('#edges');
 let mapId=null,layouts=new Map(),points=new Map(),view=null,raf=0,generation=0,busy=false,fieldPositions=new Map(),fieldOffset={x:0,y:0};
 // Freeze endpoint text layouts; interpolate their geometry instead of reflowing
 // words and changing font families on every diameter update.
 function snapshot(button,selector='.node-caption'){
  const source=button.querySelector(selector);if(!source)return null;const rect=source.getBoundingClientRect(),area=canvas.getBoundingClientRect(),clone=source.cloneNode(true);
  for(const [i,el] of [source,...source.querySelectorAll('*')].entries()){
   const copy=[clone,...clone.querySelectorAll('*')][i],style=getComputedStyle(el);
   for(const name of style)copy.style.setProperty(name,style.getPropertyValue(name));
  }
  Object.assign(clone.style,{position:'absolute',left:'0',top:'0',margin:'0',transform:'translate(-50%,-50%)',maxWidth:'none',pointerEvents:'none'});
  clone.classList.add('motion-caption');clone.setAttribute('aria-hidden','true');
  return{clone,x:rect.x-area.x+rect.width/2,y:rect.y-area.y+rect.height/2,font:parseFloat(getComputedStyle(source).fontSize),visible:getComputedStyle(source).visibility!=='hidden'};
 }
 const textMeasure=document.createElement('canvas').getContext('2d');
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function reset(){cancelAnimationFrame(raf);generation++;layouts.clear();points.clear();fieldPositions.clear();fieldOffset={x:0,y:0};view=null;mapId=null;busy=false;canvas.setAttribute('aria-busy','false')}
 const children=(m,id)=>m.nodes.filter(n=>n.parent===id);
 function ancestor(m,a,b){let node=m.nodes.find(n=>n.id===b);while(node){if(node.id===a)return true;node=m.nodes.find(n=>n.id===node.parent)}return false}
 function render({animate,pan}){
  const m=getMap(),n=m.nodes.find(v=>v.id===m.focus);if(mapId!==m.id){reset();mapId=m.id}
  cancelAnimationFrame(raf);const token=++generation,previous=view,back=previous&&ancestor(m,n.id,previous);
  const kids=children(m,n.id),parent=m.nodes.find(v=>v.id===n.parent),cross=m.links.filter(l=>l.includes(n.id)).map(l=>m.nodes.find(v=>v.id===l.find(id=>id!==n.id))).filter(v=>v.id!==n.parent&&!kids.some(k=>k.id===v.id));
  const neighbors=[...kids,...cross],bounds=canvas.getBoundingClientRect(),mobile=bounds.width<600;
  const baseCx=bounds.width/2,baseCy=bounds.height*.38,cx=baseCx+pan.x,cy=baseCy+pan.y,normalSize=mobile?74:94,activeSize=mobile?110:132,foregroundSize=Math.min(bounds.width*.86,mobile?350:430);
  const rx=Math.max(90,Math.min(245,(bounds.width-normalSize)/2-12)),ry=Math.max(115,Math.min(185,bounds.height*.25));
  // Derive every layer's heading from its position in the parent's layer.
  // Reconstruct ancestors on reload so orientation does not depend on tap history.
  function layoutFor(id){
   const topic=m.nodes.find(v=>v.id===id),siblings=children(m,id),links=m.links.filter(l=>l.includes(id)).map(l=>m.nodes.find(v=>v.id===l.find(k=>k!==id))).filter(v=>v.id!==topic.parent&&!siblings.some(k=>k.id===v.id));
   const list=[...siblings,...links];
   const heading=topic.parent===null?-Math.PI/2:(layoutFor(topic.parent).get(id)??-Math.PI/2);
   if(!layouts.has(id))layouts.set(id,new Map());const slots=layouts.get(id);
   for(const [i,v] of list.entries())if(!slots.has(v.id)){
    const begin=heading-Math.PI/2-.22,span=Math.PI+.44;
    let angle=topic.parent===null?-Math.PI/2+i*2*Math.PI/list.length:begin+(list.length===1?span/2:i*span/(list.length-1));
    const gap=a=>Math.min(Math.PI,...[...slots.values()].map(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))));
    if(gap(angle)<.45){let score=-1;for(let j=0;j<64;j++){const a=topic.parent===null?-Math.PI+j*2*Math.PI/64:begin+j*span/63;if(gap(a)>score){score=gap(a);angle=a}}}
    slots.set(v.id,angle);
   }
   return slots;
  }
  const angles=layoutFor(n.id),entry=parent?(layoutFor(parent.id).get(n.id)??-Math.PI/2):-Math.PI/2;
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
  const targets=new Map([[n.id,{x:cx,y:cy,d:activeSize,opacity:1}]]);
  if(parent)targets.set(parent.id,foreground);
  for(const v of neighbors){const a=angles.get(v.id);targets.set(v.id,{x:cx+rx*Math.cos(a),y:cy+ry*Math.sin(a),d:normalSize,opacity:1})}
  const old=new Map(points),navigating=Boolean(animate&&previous&&!reduced()&&(previous!==n.id||[...targets].some(([id,p])=>{const a=old.get(id);return !a||Math.hypot(a.x-p.x,a.y-p.y)>.5})));
  const oldCaptions=new Map();if(navigating)for(const b of nodeLayer.querySelectorAll('.node'))oldCaptions.set(b.dataset.id,{title:snapshot(b,'.node-title'),small:snapshot(b,'small')});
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
   const count=children(m,id).length,sub=element('small',id===n.id?'Текущая тема':id===n.parent?'Назад':count?count+' '+(count===1?'связь':count<=4?'связи':'связей'):topic.note?'Есть заметка':'');if(sub.textContent)caption.append(sub);
   b.dataset.id=id;b.setAttribute('aria-label',topic.title);bindNode(b,id);nodes.set(id,b);nodeLayer.append(b);
  }
  const edges=[],pairs=new Set();
  function edge(a,b,isCross=false){const key=[a,b].sort().join('|');if(pairs.has(key)||!nodes.has(a)||!nodes.has(b))return;pairs.add(key);const line=document.createElementNS('http://www.w3.org/2000/svg','path');if(isCross)line.classList.add('cross');line.dataset.from=a;line.dataset.to=b;edgeLayer.append(line);edges.push({a,b,line})}
  for(const id of targets.keys())if(id!==n.id)edge(n.id,id,cross.some(v=>v.id===id));
  if(navigating)for(const id of old.keys()){const topic=m.nodes.find(v=>v.id===id);if(topic?.parent)edge(topic.parent,id)}
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d+(b.d-a.d)*t,opacity:a.opacity+(b.opacity-a.opacity)*t});
  function outside(id,target){let dx=target.x-cx,dy=target.y-cy;const factor=Math.max((bounds.width/2+normalSize)/Math.max(1,Math.abs(dx)),(bounds.height+normalSize)/Math.max(1,Math.abs(dy)));const scale=Math.min(8,Math.max(2,factor));return{x:cx+dx*scale,y:cy+dy*scale,d:normalSize,opacity:0}}
  function draw(shown){
   points=shown;for(const [id,b] of nodes){const p=shown.get(id);if(!p)continue;b.style.left=p.x+'px';b.style.top=p.y+'px';b.style.setProperty('--diameter',p.d+'px');b.style.opacity=p.opacity;b.style.pointerEvents=busy?'none':'';b.disabled=busy;
    const near=p.d>activeSize*1.35;b.classList.toggle('foreground',near);if(!near)b.querySelector('.node-caption').style.visibility='';b.style.paddingTop='';
    const titleLength=m.nodes.find(v=>v.id===id).title.length;
    b.style.fontSize=near?(titleLength>45?9:titleLength>24?16:Math.min(20,12+(p.d-activeSize)*.035))+'px':'';
    if(!near){
     const title=b.querySelector('.node-title'),probe=textMeasure,available=Math.max(24,b.querySelector('.node-caption').clientWidth-2);
     for(let attempt=0;attempt<12;attempt++){
      const style=getComputedStyle(title);probe.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      const longest=Math.max(...[...title.querySelectorAll('.title-row')].map(row=>probe.measureText(row.textContent).width));
      if(longest<=available||parseFloat(style.fontSize)<=7)break;
      b.style.fontSize=Math.max(7,parseFloat(style.fontSize)*.94)+'px';
     }
    }
    if(near){
     const caption=b.querySelector('.node-caption');const visible=Math.hypot(p.x-Math.max(0,Math.min(bounds.width,p.x)),p.y-Math.max(0,Math.min(bounds.height,p.y)))<=p.d/2;caption.style.visibility=visible?'':'hidden';let width=Math.min(180,bounds.width-32,Math.max(130,p.d*.55));b.style.setProperty('--caption-width',width+'px');
     let height=caption.offsetHeight;const dx=cx-p.x,dy=cy-p.y,length=Math.hypot(dx,dy)||1,offset=Math.max(0,p.d/2-55);
     let x=Math.max(width/2+12,Math.min(bounds.width-width/2-12,p.x+dx/length*offset));
     let y=Math.max(height/2+12,Math.min(bounds.height-height/2-12,p.y+dy/length*offset));
     const atCorner=(p.x<bounds.width*.24||p.x>bounds.width*.76)&&(p.y<bounds.height*.24||p.y>bounds.height*.76);
     if(atCorner){
      if(titleLength<=20){const range=document.createRange();range.selectNodeContents(caption.querySelector('.node-title'));width=Math.min(width,Math.max(120,range.getBoundingClientRect().width+16));b.style.setProperty('--caption-width',width+'px');height=caption.offsetHeight;}
      x=p.x<cx?width/2+12:bounds.width-width/2-12;y=p.y<cy?height/2+18:bounds.height-height/2-30;
     }
     // Keep a long return label out of the selected topic's hit area.
     if(Math.abs(x-cx)<width/2+activeSize/2+8&&Math.abs(y-cy)<height/2+activeSize/2+8){
      if(Math.abs(x-cx)>20){
       width=Math.max(60,Math.min(width,(x<cx?cx:bounds.width-cx)-activeSize/2-24));b.style.setProperty('--caption-width',width+'px');b.style.fontSize=Math.min(parseFloat(b.style.fontSize),14)+'px';height=caption.offsetHeight;
       x=x<cx?12+width/2:bounds.width-12-width/2;
      }else y=cy+(y<cy?-1:1)*(activeSize/2+height/2+12);
      y=Math.max(height/2+12,Math.min(bounds.height-height/2-12,y));
     }
     const tools=canvas.querySelector('.canvas-tools').getBoundingClientRect(),left=tools.left-bounds.left,top=tools.top-bounds.top;
     if(x+width/2>left-8&&x-width/2<left+tools.width+8&&y+height/2>top-8&&y-height/2<top+tools.height+8)y=Math.max(height/2+12,top-height/2-12);
     b.style.setProperty('--label-x',(x-p.x+p.d/2)+'px');b.style.setProperty('--label-y',(y-p.y+p.d/2)+'px');
    }
   }
   for(const e of edges){const a=shown.get(e.a),b=shown.get(e.b);if(!a||!b)continue;const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),ra=Math.max(a.d,18)/2+1,rb=Math.max(b.d,18)/2+1;
    if(length<=ra+rb){e.line.setAttribute('d',`M${a.x},${a.y} L${a.x},${a.y}`);e.line.style.opacity=0;continue}
    const ux=dx/length,uy=dy/length;e.line.setAttribute('d',`M${a.x+ux*ra},${a.y+uy*ra} L${b.x-ux*rb},${b.y-uy*rb}`);e.line.style.opacity=Math.min(a.opacity,b.opacity)}
  }
  let captionMotions=[];
  function prepareCaptions(){
   draw(new Map(targets));
   for(const [id,b] of nodes){
    const fromPoint=old.get(id)||targets.get(id),toPoint=targets.get(id)||old.get(id);
    if(!fromPoint||!toPoint)continue;
    for(const kind of ['title','small']){
     const selector=kind==='title'?'.node-title':'small';
     const a=oldCaptions.get(id)?.[kind],z=targets.has(id)?snapshot(b,selector):null;
     const startCaption=a||z,endCaption=z||a;if(!startCaption||!endCaption)continue;
     // One continuously visible title; no opacity hand-off through zero.
     const part=kind==='title'?startCaption:endCaption,el=part.clone.cloneNode(true);
     el.style.visibility='visible';el.style.zIndex='3';nodeLayer.append(el);
     captionMotions.push({id,b,el,part,ax:startCaption.x-(a?fromPoint:toPoint).x,ay:startCaption.y-(a?fromPoint:toPoint).y,zx:endCaption.x-(z?toPoint:fromPoint).x,zy:endCaption.y-(z?toPoint:fromPoint).y,fromFont:startCaption.font,toFont:endCaption.font});
    }
   }
  }
  function drawCaptions(shown,t){
   for(const motion of captionMotions){const p=shown.get(motion.id);if(!p)continue;
    motion.b.querySelector('.node-caption').style.visibility='hidden';
    const x=p.x+motion.ax+(motion.zx-motion.ax)*t,y=p.y+motion.ay+(motion.zy-motion.ay)*t,font=motion.fromFont+(motion.toFont-motion.fromFont)*t;
    const {el,part}=motion;el.style.left=x+'px';el.style.top=y+'px';el.style.transform='translate(-50%,-50%) scale('+font/part.font+')';el.style.opacity=p.opacity*(part.visible?1:0);
   }
  }
  function finish(){for(const motion of captionMotions)motion.el.remove();captionMotions=[];moveField(fieldTarget);busy=false;canvas.dataset.phase='idle';canvas.setAttribute('aria-busy','false');for(const [id,b] of nodes)if(!targets.has(id))b.remove();draw(new Map(targets))}
  view=n.id;canvas.dataset.depth=parent?'nested':'root';canvas.dataset.direction=back?'back':'forward';
  if(!navigating){finish();return}
  prepareCaptions();busy=true;canvas.setAttribute('aria-busy','true');canvas.dataset.phase='travel';const start=performance.now();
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
   if(t===1)canvas.dataset.phase=back?'gather':'reveal';draw(shown);drawCaptions(shown,ease);
   if(elapsed<travelMs+revealMs)raf=requestAnimationFrame(frame);else finish();
  }frame(start);
 }
 return{render,reset,get busy(){return busy}};
}
