import {validate,fresh,uid} from './model.js?v=31';
const KEY='mindmaps-preview-v1',META='mindmap.cloud.v1',copy=v=>structuredClone(v),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Concurrent edits never silently overwrite an entire map. Keep both versions.
export function mergeDocuments(base,local,remote){
 const out=copy(remote),before=new Map((base?.maps||[]).map(m=>[m.id,m])),left=new Map(local.maps.map(m=>[m.id,m])),right=new Map(remote.maps.map(m=>[m.id,m]));let conflicts=0;
 for(const id of new Set([...before.keys(),...left.keys(),...right.keys()])){
  const b=before.get(id),l=left.get(id),r=right.get(id);if(same(l,b)||same(l,r))continue;
  if(same(r,b)){const index=out.maps.findIndex(m=>m.id===id);if(index>=0){if(l)out.maps[index]=copy(l);else out.maps.splice(index,1)}else if(l)out.maps.push(copy(l));continue}
  if(l){const extra=copy(l);if(r||b){extra.id=uid();extra.title=extra.title.slice(0,90)+' · сохранённая копия';conflicts++}out.maps.push(extra)}
  // A local deletion concurrent with a remote edit keeps the edited map.
 }
 if(!out.maps.length)return{data:freshEmpty(),conflicts};
 out.currentMap=out.maps.some(m=>m.id===local.currentMap)?local.currentMap:out.maps[0].id;
 return{data:validate(out),conflicts};
}
function freshEmpty(){const id=uid(),root=uid();return{version:1,currentMap:id,maps:[{id,title:'Новая карта',root,focus:root,nodes:[{id:root,title:'Новая карта',parent:null,note:''}],links:[]}]}}
export function createCloud({storage=localStorage,fetcher=fetch,url=new URL('api/document',location.href),onData=()=>{},onStatus=()=>{},beforeMerge=()=>{},canSync=()=>true,enabled=true,key=KEY,metaKey=META}={}){
 let doc=null,meta=null,task=null,timer=null,generation=0,stopped=false,blocked=false,conflicts=0,deferredRemote=false,rerun=false;
 const status=(state)=>onStatus(state,conflicts);
 try{const raw=storage.getItem(metaKey);meta=raw?JSON.parse(raw):null;if(meta&&(!meta.account||!Number.isSafeInteger(meta.revision)||!meta.base))throw Error();if(meta)validate(meta.base)}catch{blocked=true;status('metadata-error')}
 function persist(){storage.setItem(key,JSON.stringify(doc));if(meta)storage.setItem(metaKey,JSON.stringify(meta))}
 function save(next){try{doc=copy(validate(next));generation++;if(meta)meta.pending=true;persist();status(enabled?'pending':'local');if(enabled)schedule(600);return true}catch{status('local-error');return false}}
 async function request(method,body){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);try{const response=await fetcher(url,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:controller.signal});if(response.status===401||response.status===403){const error=Error('auth');error.auth=true;throw error}if(!response.ok&&response.status!==409){const error=Error('server');error.rejected=[400,413].includes(response.status);throw error}const result=await response.json();if(typeof result.account!=='string'||!Number.isSafeInteger(result.revision)||result.revision<0||(result.data===null)!==(result.revision===0))throw Error('response');if(result.data)validate(result.data);return{...result,conflict:response.status===409}}finally{clearTimeout(timeout)}}
 function reconcile(remote){
  beforeMerge();const local=doc;if(!meta&&local&&!storage.getItem(key+'.before-cloud'))storage.setItem(key+'.before-cloud',JSON.stringify(local));
  if(meta&&meta.account!==remote.account){storage.setItem('mindmap.account-backup.'+meta.account,JSON.stringify(local));doc=remote.data||freshEmpty();meta=null;generation++}
  else if(remote.data){const merged=local?mergeDocuments(meta?.base||null,local,remote.data):{data:copy(remote.data),conflicts:0};doc=merged.data;conflicts+=merged.conflicts}
  else doc=doc||fresh();
  meta={account:remote.account,revision:remote.revision,base:copy(remote.data||doc),pending:!same(doc,remote.data)};persist();if(!same(local,doc))onData(copy(doc));
 }
 async function run(){
  if(!enabled||blocked||stopped)return;if(!canSync()&&(!meta||deferredRemote)){schedule(1500);return}status('syncing');
  try{
   let remote;if(canSync()){remote=await request('GET');if(!canSync()){if(!meta||remote.account!==meta.account){status('pending');schedule(1500);return}}else{reconcile(remote);deferredRemote=false}}
   for(let attempt=0;attempt<5;attempt++){
    if(!meta.pending){status(conflicts?'conflict':'saved');return}
    const sent=copy(doc),stamp=generation;remote=await request('PUT',{account:meta.account,revision:meta.revision,data:sent});
    if(remote.account!==meta.account)throw Error('account_changed');
    if(remote.conflict){if(!canSync()){deferredRemote=true;status('pending');schedule(1500);return}reconcile(remote);continue}
    meta.revision=remote.revision;meta.base=copy(sent);meta.pending=generation!==stamp;persist();
    if(!meta.pending){status(conflicts?'conflict':'saved');return}
   }
   status('pending');schedule(1500);
  }catch(error){status(error.auth?'auth':error.rejected?'rejected':'offline');schedule(10000)}
 }
 function sync(immediate=false){if(task){if(immediate)rerun=true;return task}task=run().finally(()=>{task=null;if(rerun){rerun=false;if(!meta||meta.pending)schedule(0)}});return task}
 function schedule(delay){clearTimeout(timer);if(!stopped)timer=setTimeout(sync,delay)}
 async function start(local){doc=local?copy(local):null;if(enabled&&!blocked)await sync();if(!doc)doc=fresh();if(!enabled)status('local');if(blocked)status('metadata-error');return copy(doc)}
 return{start,save,sync,get data(){return copy(doc)},get metadata(){return copy(meta)},resume(){stopped=false;schedule(600)},stop(){stopped=true;clearTimeout(timer)},poll(){schedule(15000)}};
}
