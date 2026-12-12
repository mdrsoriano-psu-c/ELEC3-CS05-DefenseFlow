(()=>{
 const root=document.documentElement, media=matchMedia('(prefers-color-scheme: dark)');
 const read=()=>{try{return localStorage.getItem('df-theme')}catch{return null}};
 const stored=read();root.dataset.theme=['light','dark'].includes(stored)?stored:media.matches?'dark':'light';
 const icons={light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',dark:'<path d="M20 15.2A9 9 0 0 1 8.8 4 9 9 0 1 0 20 15.2Z"/>'};
 function sync(){const mode=root.dataset.theme,next=mode==='dark'?'light':'dark';document.querySelectorAll('[data-theme-toggle],#theme').forEach(b=>{b.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[next]}</svg>`;b.setAttribute('aria-label',`Switch to ${next} mode`);b.setAttribute('title',`Switch to ${next} mode`);b.setAttribute('aria-pressed',String(mode==='dark'));});document.querySelector('meta[name="theme-color"]')?.setAttribute('content',mode==='dark'?'#10131c':'#f5f6fa');}
 function apply(mode){root.dataset.theme=mode;sync();}
 function init(){sync();document.querySelectorAll('[data-theme-toggle],#theme').forEach(b=>b.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('df-theme',next)}catch{}apply(next)}));}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
 media.addEventListener('change',e=>{if(!read())apply(e.matches?'dark':'light')});window.addEventListener('storage',e=>{if(e.key==='df-theme')apply(['light','dark'].includes(e.newValue)?e.newValue:media.matches?'dark':'light')});
})();
