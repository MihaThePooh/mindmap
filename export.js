import {noteMarkdown} from './notebook-editor.js?v=33';
// A dependency-free ZIP of UTF-8 Markdown files; JSON remains the exact backup.
const encoder=new TextEncoder();
const line=s=>String(s).replace(/[\r\n\t]+/g,' ').replace(/([\\`*_{}\[\]<>#|])/g,'\\$1');
export function markdown(map){
 const ids=new Map(map.nodes.map(n=>[n.id,n])),children=new Map();for(const n of map.nodes){if(!children.has(n.parent))children.set(n.parent,[]);children.get(n.parent).push(n)}
 const out=['# '+line(map.title),'','## Структура',''];
 const stack=[...map.nodes.filter(n=>n.parent===null)].reverse().map(n=>({n,depth:0}));
 while(stack.length){const {n,depth}=stack.pop();out.push('  '.repeat(Math.min(depth,40))+'- '+line(n.title));for(const child of [...(children.get(n.id)||[])].reverse())stack.push({n:child,depth:depth+1})}
 out.push('','## Конспекты','');
 for(const n of map.nodes){if(!n.note)continue;const path=[],seen=new Set();let at=n;while(at&&!seen.has(at.id)){seen.add(at.id);path.unshift(at.title);at=ids.get(at.parent)}out.push('### '+line(n.title),'','Путь: '+path.map(line).join(' → '),'',noteMarkdown(n.note,n.noteBold||[]),'')}
 for(const n of map.nodes)if(n.files?.length){out.push('### Вложения: '+line(n.title),'');for(const id of n.files)out.push('- '+id+' (скачай через приложение)');out.push('')}
 if(map.links.length){out.push('## Дополнительные связи','');for(const [a,b] of map.links)out.push('- '+line(ids.get(a).title)+' ↔ '+line(ids.get(b).title));out.push('')}
 return out.join('\n')+'\n';
}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return(crc^0xffffffff)>>>0}
function header(size){const bytes=new Uint8Array(size);return{bytes,view:new DataView(bytes.buffer)}}
export function markdownZip(data){
 const chunks=[],central=[];let offset=0,index=0;
 for(const map of data.maps){
  const safe=map.title.normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,70)||'Карта';
  const name=encoder.encode(String(++index).padStart(3,'0')+'-'+safe+'.md'),body=encoder.encode(markdown(map)),crc=crc32(body),local=header(30),dir=header(46);
  local.view.setUint32(0,0x04034b50,true);local.view.setUint16(4,20,true);local.view.setUint16(6,0x800,true);local.view.setUint16(12,33,true);local.view.setUint32(14,crc,true);local.view.setUint32(18,body.length,true);local.view.setUint32(22,body.length,true);local.view.setUint16(26,name.length,true);
  dir.view.setUint32(0,0x02014b50,true);dir.view.setUint16(4,20,true);dir.view.setUint16(6,20,true);dir.view.setUint16(8,0x800,true);dir.view.setUint16(14,33,true);dir.view.setUint32(16,crc,true);dir.view.setUint32(20,body.length,true);dir.view.setUint32(24,body.length,true);dir.view.setUint16(28,name.length,true);dir.view.setUint32(42,offset,true);
  chunks.push(local.bytes,name,body);central.push(dir.bytes,name);offset+=30+name.length+body.length;
 }
 const end=header(22),centralSize=central.reduce((n,x)=>n+x.length,0);end.view.setUint32(0,0x06054b50,true);end.view.setUint16(8,index,true);end.view.setUint16(10,index,true);end.view.setUint32(12,centralSize,true);end.view.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end.bytes],{type:'application/zip'});
}
