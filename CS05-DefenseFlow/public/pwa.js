let installEvent;const installButtons=()=>document.querySelectorAll('[data-install]');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;installButtons().forEach(b=>b.hidden=false);});
window.addEventListener('appinstalled',()=>{installEvent=null;installButtons().forEach(b=>b.hidden=true);});
installButtons().forEach(b=>b.addEventListener('click',async()=>{if(!installEvent)return;const p=installEvent;installEvent=null;installButtons().forEach(x=>x.hidden=true);await p.prompt();await p.userChoice;}));
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(e=>console.warn('App installation unavailable:',e.message));
