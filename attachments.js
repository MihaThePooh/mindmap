import {notebookLayers} from './scene.js?v=33';
// File bytes live only in the authenticated server database, never in localStorage/SW.
export function createAttachments({getMap,getAccount,prepare,save,onChange,enabled}){
 const panel=document.querySelector('#files-panel'),list=panel.querySelector('.files-list'),message=panel.querySelector('[role=status]'),input=panel.querySelector('input'),add=panel.querySelector('.files-add'),close=panel.querySelector('.files-close');
 const layer=document.querySelector('#notebooks'),badges=new Map(),metadata=new Map();let owner=null,busy=false,serial=0,seenAccount=null;
 if(location.pathname.startsWith('/preview/')){const notice=document.createElement('p');notice.className='files-help';notice.textContent='Открытое демонстрационное превью: загружай только тестовые файлы, они доступны другим посетителям.';panel.querySelector('.dialog-head').after(notice)}
 const api=path=>new URL('api/files'+path,location.href);
 const errors={upload_busy:'Сервер занят загрузкой. Повтори через несколько секунд.',storage_quota:'Место для файлов закончилось: лимит 1000 МБ на аккаунт.',file_too_large:'Один файл может занимать не больше 100 МБ.',package_too_large:'Слишком большой документ после распаковки.',text_utf8_required:'Текстовый файл должен быть в кодировке UTF-8.',file_type_forbidden:'Этот формат или содержимое файла не разрешены.',invalid_filename:'Недопустимое имя файла.',account_changed:'Аккаунт изменился. Обнови страницу.',authentication_required:'Войди в свой аккаунт.',access_denied:'Нет доступа к файлам.',not_found:'Файл недоступен в этом аккаунте.'};
 async function request(url,options={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),900000);
  try{const response=await fetch(url,{...options,credentials:'same-origin',cache:'no-store',signal:controller.signal});const result=await response.json();if(!response.ok)throw Error(errors[result.error]||'Сервер не принял файл. Попробуй ещё раз.');return result}finally{clearTimeout(timer)}
 }
 function node(){return owner&&getMap().id===owner.map?getMap().nodes.find(n=>n.id===owner.node):null}
 function lock(value){busy=value;input.disabled=add.disabled=close.disabled=value;panel.setAttribute('aria-busy',String(value))}
 function sizes(size){return size>=1048576?(size/1048576).toFixed(1)+' МБ':Math.max(1,Math.ceil(size/1024))+' КБ'}
 async function refresh(){
  const token=++serial,n=node();list.replaceChildren();if(!n)return;
  if(seenAccount!==getAccount()){metadata.clear();seenAccount=getAccount()}
  if(!n.files?.length){const empty=document.createElement('p');empty.className='files-empty';empty.textContent='Пока нет вложений';list.append(empty);return}
  for(const id of n.files){
   const row=document.createElement('div');row.className='file-item';const name=document.createElement('a'),details=document.createElement('small'),remove=document.createElement('button');name.textContent='Получаем название…';name.href=api('/'+id);name.setAttribute('download','');remove.textContent='Убрать';remove.type='button';remove.setAttribute('aria-label','Убрать вложение из темы');row.append(name,details,remove);list.append(row);
   remove.onclick=()=>{if(busy||!confirm('Убрать этот файл из темы? Копии файла в других темах останутся.'))return;const current=node();if(!current)return;const previous=current.files;current.files=current.files.filter(f=>f!==id);if(!current.files.length)delete current.files;if(!save()){current.files=previous;message.textContent='Не удалось сохранить изменение.';return}onChange();refresh()};
   try{let meta=metadata.get(id);if(!meta){meta=await request(api('/meta/'+id));if(token!==serial)return;metadata.set(id,meta)}name.textContent=meta.name;details.textContent=sizes(meta.size);remove.setAttribute('aria-label','Убрать '+meta.name+' из темы')}
   catch(error){if(token!==serial)return;name.removeAttribute('href');name.textContent='Недоступное вложение';details.textContent=navigator.onLine?error.message:'Для скачивания нужна сеть'}
  }
 }
 async function open(id){
  if(busy)return;const n=getMap().nodes.find(n=>n.id===id);if(!n)return;owner={map:getMap().id,node:id};panel.querySelector('h1').textContent='Файлы · '+n.title;message.textContent=enabled?'':'Загрузка доступна в серверной версии приложения.';panel.showModal();refresh();
 }
 close.onclick=()=>{if(!busy){serial++;panel.close()}};panel.addEventListener('cancel',e=>{if(busy)e.preventDefault();else serial++});add.onclick=()=>input.click();
 input.onchange=async()=>{
  const files=[...input.files];input.value='';if(!files.length)return;lock(true);let completed=0;
  try{
   if(!enabled)throw Error('Для загрузки нужна серверная версия приложения.');if(!navigator.onLine)throw Error('Для загрузки файлов нужна сеть.');
   await prepare();const account=getAccount();if(!account)throw Error('Сначала дождись синхронизации аккаунта.');
   for(const file of files){
    const n=node();if(!n)throw Error('Тема изменилась. Открой её заново.');if((n.files?.length||0)>=100)throw Error('В одной теме может быть до 100 файлов.');if(!file.size||file.size>100*1024*1024)throw Error('Нужен непустой файл размером до 100 МБ.');
    message.textContent='Загружаем '+file.name+'…';const meta=await request(api(''),{method:'POST',headers:{'X-Filename':encodeURIComponent(file.name),'X-Mindmap-Account':account,'Content-Type':'application/octet-stream'},body:file});
    if(getAccount()!==account||!node())throw Error('Аккаунт или тема изменились. Обнови страницу.');const previous=node().files;node().files=[...new Set([...(previous||[]),meta.id])];if(!save()){if(previous)node().files=previous;else delete node().files;throw Error('Файл загружен, но привязка не сохранена. Повтори загрузку этого файла.');}metadata.set(meta.id,meta);completed++;onChange();await prepare();
   }
   message.textContent='Добавлено файлов: '+completed;await refresh();
  }catch(error){message.textContent=(completed?'Добавлено: '+completed+'. ':'')+(error.name==='AbortError'?'Загрузка прервана по времени. Можно повторить.':error.message);await refresh()}finally{lock(false)}
 };
 function draw(points,{map,zoom,busy:animating}){
  const visible=new Set(),levels=notebookLayers(map);for(const n of map.nodes){const p=points.get(n.id);if(!p||p.opacity<.01||!n.files?.length)continue;visible.add(n.id);let button=badges.get(n.id);if(!button){button=document.createElement('button');button.type='button';button.className='notebook attachment-badge';button.dataset.filesId=n.id;button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6v10a2 2 0 0 1-4 0V6a4 4 0 0 1 8 0v10a6 6 0 0 1-12 0V7"/></svg>';button.onclick=()=>open(n.id);layer.append(button);badges.set(n.id,button)}button.hidden=false;button.setAttribute('aria-label','Файлы: '+n.title+(n.files?.length?' ('+n.files.length+')':''));button.classList.toggle('has-files',Boolean(n.files?.length));
   const avoid=[...layer.querySelectorAll('.notebook-badge:not([hidden]),.notebook-card[data-open=true]')].map(e=>e.getBoundingClientRect());const bounds=document.querySelector('#canvas').getBoundingClientRect();let best=null;
   for(let i=0;i<16;i++){const a=-Math.PI/4+i*Math.PI/8,x=p.x+Math.cos(a)*p.d/2,y=p.y+Math.sin(a)*p.d/2,r=15*zoom;const overlap=avoid.some(b=>x+bounds.x+r>b.left&&x+bounds.x-r<b.right&&y+bounds.y+r>b.top&&y+bounds.y-r<b.bottom);if(!best)best={x,y};if(!overlap){best={x,y};break}}
   Object.assign(button.style,{left:best.x+'px',top:best.y+'px',zIndex:String((levels.get(n.id)||0)+3),transform:'translate(-50%,-50%) scale('+zoom+')',opacity:p.opacity,pointerEvents:animating?'none':''});
  }
  for(const [id,b]of badges)if(!visible.has(id)){b.remove();badges.delete(id)}
 }
 return{open,draw};
}
