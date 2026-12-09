if(location.hostname==='hub.michaelperov.com'&&location.pathname.startsWith('/mindmap/'))location.replace('https://michaelperov.com/mindmap/'+location.search);
// A launch from the app's own icon is distinct from a link inside the hub PWA.
const menuItem=document.querySelector('#install-app'),panel=document.querySelector('#install-panel'),detail=document.querySelector('#install-detail'),go=document.querySelector('#install-go');
let offer=null,installedHere=false;
const url=new URL(location.href),showOnLoad=url.searchParams.has('install');
try{if(url.searchParams.has('installed'))sessionStorage.setItem('mindmap.launched','1')}catch{}
url.searchParams.delete('installed');url.searchParams.delete('install');history.replaceState(history.state,'',url);
function ownStandalone(){try{return (matchMedia('(display-mode:standalone)').matches||navigator.standalone===true)&&sessionStorage.getItem('mindmap.launched')==='1'}catch{return false}}
function refresh(){const installed=installedHere||ownStandalone();if(menuItem)menuItem.textContent=installed?'Приложение установлено':'Установить на телефон';go.hidden=installed;go.textContent=offer?'Установить':/Android/.test(navigator.userAgent)?'Открыть в Chrome':'Открыть в браузере';detail.textContent=installed?'Майнд-карты открыты как отдельное приложение.':offer?'Нажми «Установить», затем подтверди установку в браузере.':/iPad|iPhone|iPod/.test(navigator.userAgent)?'В Safari нажми «Поделиться» → «На экран Домой».':'Открой эту страницу в Chrome и выбери ⋮ → «Установить приложение» или «Добавить на главный экран». Из установленного хаба сначала открой страницу в браузере.'}
function show(){document.querySelector('#drawer').close();refresh();panel.showModal()}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();offer=event;refresh()});
window.addEventListener('appinstalled',()=>{installedHere=true;offer=null;refresh()});
menuItem?.addEventListener('click',show);document.querySelector('#close-install').onclick=()=>panel.close();
go.onclick=async()=>{if(!offer){const target=new URL('./?install=1',location.href);if(/Android/.test(navigator.userAgent)){location.href='intent://'+target.host+target.pathname+target.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(target.href)+';end'}else window.open(target.href,'_blank','noopener');return}const pending=offer;offer=null;await pending.prompt();const choice=await pending.userChoice;if(choice.outcome==='accepted')installedHere=true;refresh()};
refresh();if(showOnLoad)show();
if('serviceWorker' in navigator){let controlledByApp=navigator.serviceWorker.controller?.scriptURL===new URL('./sw.js',import.meta.url).href,reloading=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(controlledByApp&&!reloading){reloading=true;location.reload()}controlledByApp=true});
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});
}
