import {validate,uid} from './model.js?v=20';
const KEY='mindmaps-preview-v1',MARK='mindmap.hub-import.v1';
export function mergeMaps(local,incoming){
 const result=local?validate(structuredClone(local)):{version:1,currentMap:incoming.currentMap,maps:[]},source=validate(structuredClone(incoming));
 let selected=source.currentMap;
 for(const map of source.maps){
  const existing=result.maps.find(m=>m.id===map.id);
  if(existing&&JSON.stringify({...existing,focus:map.focus})===JSON.stringify(map))continue;
  const identical=result.maps.find(m=>JSON.stringify({...m,id:map.id,focus:map.focus,title:map.title})===JSON.stringify(map));
  if(identical){if(selected===map.id)selected=identical.id;continue}
  if(existing){map.id=uid();if(source.currentMap===existing.id)selected=map.id;map.title+=' · из хаба'}
  result.maps.push(map);
 }
 result.currentMap=selected;return validate(result);
}
export async function importHubMaps(){
 if(location.hostname!=='michaelperov.com'||location.pathname!=='/mindmap/')return;
 try{if(localStorage.getItem(MARK))return}catch{return}
 const frame=document.createElement('iframe'),nonce=crypto.randomUUID();frame.hidden=true;frame.src='https://hub.michaelperov.com/mindmap/migration-source.html';
 try{
  const raw=await new Promise((resolve,reject)=>{
   const done=(error,value)=>{clearTimeout(timer);window.removeEventListener('message',receive);error?reject(error):resolve(value)};
   const receive=e=>{if(e.origin!=='https://hub.michaelperov.com'||e.source!==frame.contentWindow||e.data?.type!=='mindmap-copy'||e.data.nonce!==nonce)return;done(null,e.data.raw)};
   const timer=setTimeout(()=>done(Error('Migration unavailable')),7000);window.addEventListener('message',receive);
   frame.onload=()=>frame.contentWindow.postMessage({type:'mindmap-copy-request',nonce},'https://hub.michaelperov.com');document.body.append(frame);
  });
  if(raw!==null){if(typeof raw!=='string'||raw.length>5_000_000)throw Error('Invalid map copy');const incoming=validate(JSON.parse(raw)),localRaw=localStorage.getItem(KEY),local=localRaw?validate(JSON.parse(localRaw)):null;
   // Keep the original local copy as well as the untouched source on the hub.
   if(localRaw&&!localStorage.getItem('mindmap.before-hub-import'))localStorage.setItem('mindmap.before-hub-import',localRaw);
   localStorage.setItem(KEY,JSON.stringify(mergeMaps(local,incoming)));
  }
  localStorage.setItem(MARK,'1');
 }catch{document.querySelector('#save-status').dataset.migration='pending'}finally{frame.remove()}
}
