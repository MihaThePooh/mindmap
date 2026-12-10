export const fresh=()=>({version:1,currentMap:'welding',maps:[{id:'welding',title:'Сварка',root:'root',focus:'root',nodes:[{id:'root',title:'Сварка',parent:null,note:''},{id:'tech',title:'Технологии',parent:'root',note:''},{id:'use',title:'Применение',parent:'root',note:''},{id:'process',title:'Процесс',parent:'root',note:''},{id:'docs',title:'Документы',parent:'root',note:''},{id:'mig',title:'MIG / MAG',parent:'tech',note:''},{id:'tig',title:'TIG',parent:'tech',note:''},{id:'mma',title:'MMA',parent:'tech',note:''},{id:'laser',title:'Лазерная сварка',parent:'tech',note:''},{id:'electrodes',title:'Электроды',parent:'mma',note:''},{id:'equipment',title:'Оборудование',parent:'mma',note:''},{id:'materials',title:'Материалы',parent:'mma',note:''},{id:'coating',title:'Обмазка',parent:'electrodes',note:''},{id:'diameter',title:'Диаметр',parent:'electrodes',note:''},{id:'building',title:'Строительство',parent:'use',note:''},{id:'furniture',title:'Мебель',parent:'use',note:''},{id:'pipes',title:'Трубы',parent:'use',note:''},{id:'auto',title:'Автомобили',parent:'use',note:''},{id:'instruments',title:'Приборы',parent:'use',note:''},{id:'gost',title:'ГОСТ',parent:'docs',note:''},{id:'naks',title:'НАКС',parent:'docs',note:''},{id:'standards',title:'Стандарты',parent:'docs',note:''}],links:[]}]});
const check=(ok,message)=>{if(!ok)throw Error(message)};
export const uid=()=>globalThis.crypto.randomUUID();
export function validate(data){
 check(data?.version===1&&Array.isArray(data.maps)&&data.maps.length>0&&data.maps.length<=100,'Это не поддерживаемая копия карт');
 const mapIds=new Set();let total=0;
 for(const m of data.maps){
  check(typeof m.id==='string'&&!mapIds.has(m.id),'Повторяющийся идентификатор карты');mapIds.add(m.id);
  check(typeof m.title==='string'&&m.title.trim()&&m.title.length<=120,'Некорректное название карты');
  check(Array.isArray(m.nodes)&&m.nodes.length>0&&(total+=m.nodes.length)<=10000,'Слишком много тем');
  const ids=new Map();for(const n of m.nodes){check(typeof n.id==='string'&&!ids.has(n.id),'Повторяющийся идентификатор темы');ids.set(n.id,n);check(typeof n.title==='string'&&n.title.trim()&&n.title.length<=120&&typeof n.note==='string'&&n.note.length<=20000,'Некорректная тема');if(n.color!==undefined)check(typeof n.color==='string'&&/^#[0-9a-f]{6}$/i.test(n.color),'Некорректный цвет темы')}
  for(const n of m.nodes)if(n.noteBold!==undefined){check(Array.isArray(n.noteBold)&&n.noteBold.length<=10000,'Некорректное форматирование конспекта');let end=0;for(const range of n.noteBold){check(Array.isArray(range)&&range.length===2&&Number.isSafeInteger(range[0])&&Number.isSafeInteger(range[1])&&range[0]>=end&&range[0]<range[1]&&range[1]<=n.note.length,'Некорректное форматирование конспекта');end=range[1]}}
  for(const n of m.nodes)if(n.files!==undefined)check(Array.isArray(n.files)&&n.files.length<=100&&new Set(n.files).size===n.files.length&&n.files.every(id=>typeof id==='string'&&/^[0-9a-f]{32}$/.test(id)),'Некорректные вложения');
  check(ids.has(m.root)&&ids.get(m.root).parent===null&&ids.has(m.focus),'Не найдена главная тема');
  const roots=new Set([m.root]);if(m.detached!==undefined){check(m.detached&&typeof m.detached==='object'&&!Array.isArray(m.detached),'Некорректные свободные темы');for(const [id,p]of Object.entries(m.detached)){check(id!==m.root&&ids.has(id)&&ids.get(id).parent===null&&p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.angle)&&Math.abs(p.x)<=100000&&Math.abs(p.y)<=100000,'Некорректная свободная тема');roots.add(id)}}
  for(const n of m.nodes){const seen=new Set();let at=n;while(at.parent!==null){check(!seen.has(at.id),'Нельзя замыкать ветви в круг');seen.add(at.id);check(ids.has(at.parent),'Не найдена родительская тема');at=ids.get(at.parent)}check(roots.has(at.id),'Тема не связана с картой')}
  if(m.noteCards!==undefined){check(m.noteCards&&typeof m.noteCards==='object'&&!Array.isArray(m.noteCards),'Некорректные карточки конспектов');for(const [id,p] of Object.entries(m.noteCards))check(ids.has(id)&&p&&['right','left','top','bottom'].includes(p.side)&&typeof p.open==='boolean'&&Number.isFinite(p.w)&&p.w>=180&&p.w<=1600&&Number.isFinite(p.h)&&p.h>=160&&p.h<=1600&&Number.isFinite(p.offset)&&Math.abs(p.offset)<=2000,'Некорректная карточка конспекта')}
  for(const c of Object.values(m.noteCards||{})){for(const axis of ['dx','dy'])if(c[axis]!==undefined)check(Number.isFinite(c[axis])&&Math.abs(c[axis])<=100000,'Некорректное смещение конспекта');if(c.order!==undefined)check(Number.isSafeInteger(c.order)&&c.order>=0&&c.order<=1000000000,'Некорректный слой конспекта')}
  if(m.expanded!==undefined)check(Array.isArray(m.expanded)&&m.expanded.length<=m.nodes.length&&new Set(m.expanded).size===m.expanded.length&&m.expanded.every(id=>ids.has(id)),'Некорректные раскрытые ветви');
  if(m.placements!==undefined){check(m.placements&&typeof m.placements==='object'&&!Array.isArray(m.placements),'Некорректные положения тем');for(const [id,p]of Object.entries(m.placements))check(ids.has(id)&&p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=100000&&Math.abs(p.y)<=100000,'Некорректное положение темы')}
  for(const field of ['positions','treePositions']){
  if(m[field]!==undefined){
   check(m[field]&&typeof m[field]==='object'&&!Array.isArray(m[field]),'Некорректные положения тем');let placements=0;
   for(const [center,items] of Object.entries(m[field])){
    check(ids.has(center)&&items&&typeof items==='object'&&!Array.isArray(items),'Некорректная область карты');
    for(const [id,p] of Object.entries(items))check(++placements<=20000&&ids.has(id)&&p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=100000&&Math.abs(p.y)<=100000,'Некорректное положение темы');
   }
  }
  }
  check(Array.isArray(m.links)&&m.links.length<=10000,'Некорректные связи');const pairs=new Set();for(const l of m.links){check(Array.isArray(l)&&l.length===2&&l[0]!==l[1]&&l.every(id=>ids.has(id)),'Некорректная связь');const k=[...l].sort().join('\u0000');check(!pairs.has(k),'Повторяющаяся связь');pairs.add(k)}
 }
 check(mapIds.has(data.currentMap),'Карта не найдена');return data;
}
export function move(m,id,parent){
 check(id!==m.root,'Главную тему переносить нельзя');check(m.nodes.some(n=>n.id===parent),'Тема не найдена');
 const n=m.nodes.find(n=>n.id===id);check(n,'Тема не найдена');let at=m.nodes.find(n=>n.id===parent);
 while(at){check(at.id!==id,'Нельзя переносить тему внутрь её ветви');at=m.nodes.find(n=>n.id===at.parent)}n.parent=parent;
}
export function path(m,id){const out=[];let n=m.nodes.find(n=>n.id===id);while(n){out.unshift(n);n=m.nodes.find(v=>v.id===n.parent)}return out}

export function resetPlacement(m,view,id){
 check(m.nodes.some(n=>n.id===view)&&m.nodes.some(n=>n.id===id),'Тема не найдена');
 m.placements=manualPlacements(m);delete m.placements[id];
 for(const field of ['positions','treePositions']){
 if(m[field]&&Object.hasOwn(m[field],view)&&Object.hasOwn(m[field][view],id)){
  delete m[field][view][id];if(!Object.keys(m[field][view]).length)delete m[field][view];
  if(!Object.keys(m[field]).length)delete m[field];
 }
 }
}

// Positions use the same normalized ellipse as automatic layout slots.
export function branchAngle(m,parent,child,fallback){
 const slots=m.positions&&Object.hasOwn(m.positions,parent)?m.positions[parent]:null;
 const own=id=>slots&&Object.hasOwn(slots,id)?slots[id]:null;
 const origin=own(parent)||{x:0,y:0},point=own(child)||{x:Math.cos(fallback),y:Math.sin(fallback)};
 const dx=point.x-origin.x,dy=point.y-origin.y;
 return Math.hypot(dx,dy)>1e-6?Math.atan2(dy,dx):fallback;
}

// Legacy per-view placements are retained in the save. Resolve them in a fixed
// order once, so changing focus cannot choose a different position for a topic.
export function manualPlacements(m){
 const result=Object.create(null);
 if(m.placements){for(const [id,p] of Object.entries(m.placements))result[id]={...p};return result}
 for(const items of Object.values(m.treePositions||{}))for(const [id,p] of Object.entries(items))result[id]={...p};
 return result;
}
export function toggleBranch(m,id){
 check(m.nodes.some(n=>n.id===id),'Тема не найдена');
 const opened=new Set(m.expanded||path(m,m.focus).map(n=>n.id));
 for(const n of path(m,m.focus).slice(0,-1))opened.add(n.id);
 if(opened.has(id)){
  const below=new Set([id]);let count=0;while(count!==below.size){count=below.size;for(const n of m.nodes)if(below.has(n.parent))below.add(n.id)}
  for(const key of below)opened.delete(key);
 }else for(const n of path(m,id))opened.add(n.id);
 opened.add(m.root);m.expanded=[...opened];
}

export function detachBranch(m,id,point){
 check(id!==m.root,'Главную тему отсоединить нельзя');const n=m.nodes.find(n=>n.id===id);check(n,'Тема не найдена');
 check(point&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&Number.isFinite(point.angle)&&Math.abs(point.x)<=100000&&Math.abs(point.y)<=100000,'Некорректное положение темы');
 n.parent=null;if(!m.detached)m.detached=Object.create(null);Object.defineProperty(m.detached,id,{value:{...point},writable:true,enumerable:true,configurable:true});
 m.placements=manualPlacements(m);delete m.placements[id];
}
export function attachBranch(m,id,parent){
 move(m,id,parent);if(m.detached&&Object.hasOwn(m.detached,id)){delete m.detached[id];if(!Object.keys(m.detached).length)delete m.detached}
 m.placements=manualPlacements(m);delete m.placements[id];
 m.expanded=[...new Set([...(m.expanded||[]),...path(m,parent).map(n=>n.id)])];
}
export function topicInk(color){
 const value=String(color).replace('#',''),rgb=[0,2,4].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
 return (l+.05)/.05>=1.05/(l+.05)?'#17211d':'#ffffff';
}

export function resetMapColors(map){for(const node of map.nodes)delete node.color;return map}
export function resetMapPlacements(map){
 // Detached anchors define standalone tree origins; keep their hierarchy intact.
 for(const field of ['placements','positions','treePositions'])delete map[field];
 return map;
}

export function clipboardColor(text){
 if(typeof text!=='string')return null;const value=text.trim();
 const hex=value.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
 if(hex){const code=hex[1];return '#'+(code.length===3?[...code].map(c=>c+c).join(''):code).toLowerCase()}
 const rgb=value.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
 if(rgb&&rgb.slice(1).every(n=>Number(n)<=255))return '#'+rgb.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
 return null;
}
