// A complete, transient map camera. Saved per-topic placements remain untouched.
export function graphPoints(map){
 const points=new Map(),children=new Map(map.nodes.map(n=>[n.id,[]]));
 for(const n of map.nodes)if(n.parent!==null)children.get(n.parent)?.push(n.id);
 const weights=new Map();
 function weight(id){const value=Math.max(1,children.get(id).reduce((sum,k)=>sum+weight(k),0));weights.set(id,value);return value}weight(map.root);
 function walk(id,x,y,begin,span){points.set(id,{x,y});const kids=children.get(id);let cursor=begin;
  for(const child of kids){const slice=id===map.root?span/kids.length:span*weights.get(child)/weights.get(id),angle=cursor+slice/2,saved=map.positions?.[id]?.[child],self=map.positions?.[id]?.[id];
   const dx=saved?saved.x-(self?.x||0):Math.cos(angle),dy=saved?saved.y-(self?.y||0):Math.sin(angle);
   const length=Math.max(300,Math.min(900,130*weights.get(child))),magnitude=Math.hypot(dx,dy)||1;
   walk(child,x+dx/magnitude*length,y+dy/magnitude*length,angle-slice*.4,Math.min(Math.PI,slice*.8));cursor+=slice;
  }
 }
 walk(map.root,0,0,-Math.PI/2-Math.PI/Math.max(1,children.get(map.root).length),Math.PI*2);return points;
}
export function createOverview({canvas,getMap,onSelect}){
 let active=false,scale=1,center={x:0,y:0},points=new Map();const ns='http://www.w3.org/2000/svg';
 function enter(){const map=getMap();points=graphPoints(map);center={...points.get(map.focus)};scale=1;active=true;canvas.dataset.overview='true';document.querySelector('#context').hidden=true;render()}
 function render(){if(!active)return;const map=getMap(),bounds=canvas.getBoundingClientRect(),nodes=document.querySelector('#nodes'),edges=document.querySelector('#edges');nodes.replaceChildren();edges.replaceChildren();
  const screen=p=>({x:(p.x-center.x)*scale+bounds.width/2,y:(p.y-center.y)*scale+bounds.height*.5});
  const diameter=74*scale;
  for(const [a,b] of [...map.nodes.filter(n=>n.parent!==null).map(n=>[n.parent,n.id]),...map.links]){const p=screen(points.get(a)),q=screen(points.get(b)),dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);if(length<=diameter)continue;const line=document.createElementNS(ns,'path'),r=diameter/2/length;line.setAttribute('d',`M${p.x+dx*r},${p.y+dy*r}L${q.x-dx*r},${q.y-dy*r}`);edges.append(line)}
  for(const topic of map.nodes){const p=screen(points.get(topic.id)),b=document.createElement('button');b.className='node overview-node'+(topic.id===map.focus?' active':'');b.dataset.id=topic.id;b.setAttribute('aria-label',topic.title);Object.assign(b.style,{left:p.x+'px',top:p.y+'px',width:'74px',height:'74px',transform:`translate(-50%,-50%) scale(${scale})`});b.textContent=topic.title;b.onclick=e=>{if(e.detail===0)onSelect(topic.id)};nodes.append(b)}
  canvas.style.backgroundSize=Math.max(12,24*scale)+'px '+Math.max(12,24*scale)+'px';canvas.style.backgroundPosition=(bounds.width/2-center.x*scale)+'px '+(bounds.height*.5-center.y*scale)+'px';
 }
 function zoom(ratio,from,to){const bounds=canvas.getBoundingClientRect(),x=from.x-bounds.left-bounds.width/2,y=from.y-bounds.top-bounds.height*.5,world={x:center.x+x/scale,y:center.y+y/scale};scale=Math.max(.06,Math.min(2,scale*ratio));center={x:world.x-(to.x-bounds.left-bounds.width/2)/scale,y:world.y-(to.y-bounds.top-bounds.height*.5)/scale};render()}
 function pan(dx,dy){center.x-=dx/scale;center.y-=dy/scale;render()}
 function exit(){active=false;delete canvas.dataset.overview;canvas.style.backgroundSize='';}
 return{enter,render,zoom,pan,exit,get active(){return active},get scale(){return scale}};
}
