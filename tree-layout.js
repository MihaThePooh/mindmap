import {manualPlacements} from './model.js?v=38';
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
 const poses=new Map([[map.root,{x:0,y:0}]]),edges=[],roots=children.get(map.root),rx=Math.max(100,Math.min(240,(width-size)/2-14)),ry=Math.max(100,Math.min(width<600?180:210,(availableHeight-size-40)/2));
 // Allocate each row in tree order, including hidden siblings. Keep children
 // near their parent and move the row outward only as far as its sector needs.
 function branch(id,origin,angle,half){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  poses.set(id,origin);
  let row=[{id,side:0,visible:true}],distance=0;
  while(row.length){
   const next=[];
   for(const parent of row){
    const kids=children.get(parent.id);
    for(const [i,child] of kids.entries()){
     next.push({id:child,parent:parent.id,side:parent.side+(i-(kids.length-1)/2)*step,
      visible:parent.visible&&expanded.has(parent.id)});
    }
   }
   if(!next.length)break;
   // Pack adjacent groups in both directions to avoid bias to one side.
   let high=-Infinity,low=Infinity;
   for(const item of next)item.right=high=Math.max(item.side,high+step);
   for(let i=next.length-1;i>=0;i--){
    const item=next[i];low=Math.min(item.side,low-step);item.side=(low+item.right)/2;
   }
   const extent=Math.max(Math.abs(next[0].side),Math.abs(next.at(-1).side));
   distance=Math.max(distance+level,half ? (extent*Math.cos(half)+step/2)/Math.sin(half)-Math.hypot(origin.x,origin.y) : extent/.8+size);
   for(const item of next)if(item.visible){
    poses.set(item.id,{x:origin.x+cos*distance-sin*item.side,y:origin.y+sin*distance+cos*item.side});
    edges.push([item.parent,item.id]);
   }
   if(!next.some(item=>item.visible&&expanded.has(item.id)))break;
   row=next;
  }
 }
 // The root ring is elliptical. Use its actual angular gaps for clearance.
 const heading=a=>Math.atan2(ry*Math.sin(a),rx*Math.cos(a));
 const gap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 for(const [index,id] of roots.entries()){
  const angle=-Math.PI/2+index*2*Math.PI/roots.length,saved=own(canonical,id);
  const origin={x:Math.cos(angle)*rx+(saved?.x||0)*step,y:Math.sin(angle)*ry+(saved?.y||0)*level};
  edges.push([map.root,id]);
  const delta=2*Math.PI/roots.length;
  const half=roots.length<3?Math.PI*.42:Math.min(gap(heading(angle),heading(angle-delta)),gap(heading(angle),heading(angle+delta)))/2;
  branch(id,origin,Math.atan2(origin.y,origin.x),half);
 }
 for(const [id,free] of Object.entries(map.detached||{})){
  branch(id,{x:free.x*step,y:free.y*level},free.angle,null);
 }
 function adjust(id,dx,dy){const p=poses.get(id),alreadyCanonical=byId.get(id).parent===map.root,saved=alreadyCanonical?null:own(offsets,id);dx+=(saved?.x||0)*step;dy+=(saved?.y||0)*level;p.x+=dx;p.y+=dy;
  if(expanded.has(id))for(const child of children.get(id))adjust(child,dx,dy);
 }
 adjust(map.root,0,0);for(const id of Object.keys(map.detached||{}))adjust(id,0,0);
 const neighborhood=[map.focus,...(expanded.has(map.focus)?children.get(map.focus):[])].map(id=>poses.get(id)),anchor=map.focus===map.root?{...poses.get(map.root)}:{x:(Math.min(...neighborhood.map(p=>p.x))+Math.max(...neighborhood.map(p=>p.x)))/2,y:(Math.min(...neighborhood.map(p=>p.y))+Math.max(...neighborhood.map(p=>p.y)))/2};
 const cross=[];
 return{poses,anchor,edges,cross,size,step,level,expanded};
}
