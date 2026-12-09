// A tidy tree shows only the chosen path and the immediate topics at each level.
// Opening a branch allocates space before drawing; camera gestures never reflow it.
export function treeLayout(map,width){
 const byId=new Map(map.nodes.map(n=>[n.id,n])),children=new Map(map.nodes.map(n=>[n.id,[]]));
 for(const n of map.nodes)if(n.parent!==null)children.get(n.parent).push(n.id);
 const expanded=new Set();let at=byId.get(map.focus);
 while(at){expanded.add(at.id);at=byId.get(at.parent)}
 const size=width<360?64:width<600?74:88,step=size+(width<360?16:width<600?22:34),level=width<600?200:240;
 const weights=new Map(),poses=new Map(),edges=[];
 function measure(id){const kids=expanded.has(id)?children.get(id):[];const weight=kids.length?kids.reduce((sum,k)=>sum+measure(k),0):1;weights.set(id,weight);return weight}
 measure(map.root);
 function place(id,left,depth){const count=weights.get(id);poses.set(id,{x:(left+count/2)*step,y:-depth*level});let cursor=left;
  if(expanded.has(id))for(const child of children.get(id)){edges.push([id,child]);place(child,cursor,depth+1);cursor+=weights.get(child)}
 }
 place(map.root,0,0);
 const own=(object,key)=>object&&Object.hasOwn(object,key)?object[key]:null,offsets=own(map.treePositions,map.focus);
 function adjust(id,dx,dy){const p=poses.get(id),saved=own(offsets,id);dx+=(saved?.x||0)*step;dy+=(saved?.y||0)*level;p.x+=dx;p.y+=dy;
  if(expanded.has(id))for(const child of children.get(id))adjust(child,dx,dy);
 }
 const anchor={...poses.get(map.focus)};adjust(map.root,0,0);
 const cross=map.links.filter(([a,b])=>poses.has(a)&&poses.has(b));
 return{poses,anchor,edges,cross,size,step,level,expanded};
}
