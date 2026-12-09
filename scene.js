import {manualPlacements,topicInk} from './model.js?v=19';
import {treeLayout} from './tree-layout.js?v=19';
// One camera transforms a tidy, deliberately expanded tree. Pan and zoom never
// change its layout or circle sizes relative to one another.
export function createScene({getMap,bindNode,element}){
 const canvas=document.querySelector('#canvas'),nodeLayer=document.querySelector('#nodes'),edgeLayer=document.querySelector('#edges');
 const measure=document.createElement('canvas').getContext('2d');
 let mapId=null,view=null,points=new Map(),raf=0,generation=0,busy=false,geometry=null,cameraAnchor=null,dragPreview=null,field={x:0,y:0};
 function reset(){cancelAnimationFrame(raf);generation++;mapId=null;view=null;cameraAnchor=null;dragPreview=null;points.clear();busy=false;canvas.setAttribute('aria-busy','false')}
 function render({animate=false,pan,zoom=1}){
  const map=getMap();if(map.id!==mapId){reset();mapId=map.id}
  cancelAnimationFrame(raf);const token=++generation,bounds=canvas.getBoundingClientRect(),topic=map.nodes.find(n=>n.id===map.focus),note=document.querySelector('#note-preview'),top=note.hidden?0:note.getBoundingClientRect().bottom-bounds.top+16,layout=treeLayout(map,bounds.width,bounds.height-top);
  if(view!==map.focus||!cameraAnchor||geometry?.bounds.width!==bounds.width||geometry?.bounds.height!==bounds.height)cameraAnchor={...layout.anchor};layout.anchor=cameraAnchor;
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
  function draw(shown){points=shown;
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
  canvas.dataset.depth=topic.parent===null?'root':'nested';canvas.dataset.phase='idle';view=map.focus;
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
