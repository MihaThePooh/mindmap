import {manualPlacements} from './model.js?v=22';
// Independent outward trees occupy separate sectors around the root. Expanding
// another sector does not move previously opened branches in world coordinates.
export function treeLayout(map,width,availableHeight=900){
 const byId=new Map(map.nodes.map(n=>[n.id,n])),children=new Map(map.nodes.map(n=>[n.id,[]]));
 for(const n of map.nodes)if(n.parent!==null)children.get(n.parent).push(n.id);
 const expanded=new Set([map.root]);
 for(const id of (map.expanded||[map.focus])){let at=byId.get(id);while(at){expanded.add(at.id);at=byId.get(at.parent)}}
 let ancestor=byId.get(map.focus)?.parent;while(ancestor!==null&&ancestor!==undefined){expanded.add(ancestor);ancestor=byId.get(ancestor).parent}
 const size=width<360?64:width<600?74:88,step=size+(width<360?16:width<600?22:34),level=width<600?200:240;
 const own=(object,key)=>object&&Object.hasOwn(object,key)?object[key]:null,canonical=manualPlacements(map),offsets=canonical;
 const weights=new Map(),poses=new Map([[map.root,{x:0,y:0}]]),edges=[],roots=children.get(map.root),rx=Math.max(100,Math.min(240,(width-size)/2-14)),ry=Math.max(100,Math.min(width<600?180:210,(availableHeight-size-40)/2));
 function measure(id){const kids=expanded.has(id)?children.get(id):[];const count=kids.length?kids.reduce((sum,k)=>sum+measure(k),0):1;weights.set(id,count);return count}
 for(const id of roots)measure(id);
 for(const [index,id] of roots.entries()){
  const angle=-Math.PI/2+index*2*Math.PI/roots.length,saved=own(canonical,id),origin={x:Math.cos(angle)*rx+(saved?.x||0)*step,y:Math.sin(angle)*ry+(saved?.y||0)*level},heading=Math.atan2(origin.y,origin.x),axis={x:Math.cos(heading),y:Math.sin(heading)},normal={x:-Math.sin(heading),y:Math.cos(heading)},half=Math.min(Math.PI*.42,Math.PI/roots.length*.84),leaves=weights.get(id),advance=Math.max(level,(leaves-1)*step/(2*Math.tan(half))-Math.hypot(origin.x,origin.y)+size);
  poses.set(id,origin);edges.push([map.root,id]);
  function place(parent,left,depth){let cursor=left;if(expanded.has(parent))for(const child of children.get(parent)){
    const count=weights.get(child),side=(cursor+count/2-leaves/2)*step,distance=depth*advance;
    poses.set(child,{x:origin.x+axis.x*distance+normal.x*side,y:origin.y+axis.y*distance+normal.y*side});edges.push([parent,child]);place(child,cursor,depth+1);cursor+=count;
  }}
  place(id,0,1);
 }
 for(const [id,free] of Object.entries(map.detached||{})){
  const origin={x:free.x*step,y:free.y*level},angle=free.angle,axis={x:Math.cos(angle),y:Math.sin(angle)},normal={x:-Math.sin(angle),y:Math.cos(angle)},leaves=measure(id),advance=Math.max(level,(leaves-1)*step/1.6+size);
  poses.set(id,origin);
  function placeFree(parent,left,depth){let cursor=left;if(expanded.has(parent))for(const child of children.get(parent)){const count=weights.get(child),side=(cursor+count/2-leaves/2)*step,distance=depth*advance;poses.set(child,{x:origin.x+axis.x*distance+normal.x*side,y:origin.y+axis.y*distance+normal.y*side});edges.push([parent,child]);placeFree(child,cursor,depth+1);cursor+=count}}
  placeFree(id,0,1);
 }
 function adjust(id,dx,dy){const p=poses.get(id),alreadyCanonical=byId.get(id).parent===map.root,saved=alreadyCanonical?null:own(offsets,id);dx+=(saved?.x||0)*step;dy+=(saved?.y||0)*level;p.x+=dx;p.y+=dy;
  if(expanded.has(id))for(const child of children.get(id))adjust(child,dx,dy);
 }
 adjust(map.root,0,0);for(const id of Object.keys(map.detached||{}))adjust(id,0,0);
 const neighborhood=[map.focus,...(expanded.has(map.focus)?children.get(map.focus):[])].map(id=>poses.get(id)),anchor=map.focus===map.root?{...poses.get(map.root)}:{x:(Math.min(...neighborhood.map(p=>p.x))+Math.max(...neighborhood.map(p=>p.x)))/2,y:(Math.min(...neighborhood.map(p=>p.y))+Math.max(...neighborhood.map(p=>p.y)))/2};
 const cross=[];
 return{poses,anchor,edges,cross,size,step,level,expanded};
}
