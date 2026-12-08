// Read-only handoff to the application's new origin. Never send data to a URL.
window.addEventListener('message',e=>{
 if(e.origin!=='https://michaelperov.com'||e.source!==parent||e.data?.type!=='mindmap-copy-request'||typeof e.data.nonce!=='string')return;
 try{parent.postMessage({type:'mindmap-copy',nonce:e.data.nonce,raw:localStorage.getItem('mindmaps-preview-v1')},e.origin)}catch{}
});
