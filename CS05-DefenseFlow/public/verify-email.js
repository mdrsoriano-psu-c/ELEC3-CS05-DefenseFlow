// Keep the token in memory, not in logs, query strings or browser storage.
const token=new URLSearchParams(location.hash.slice(1)).get('token');
history.replaceState(null,'',location.pathname);
const button=document.getElementById('verify-link'),message=document.getElementById('verify-message'),title=document.getElementById('verify-title');
if(!token||!/^[a-f0-9]{64}$/.test(token)){message.textContent='This link is missing or invalid. Return to sign in and request a new link.';button.hidden=true;}else{
 button.disabled=false;
 button.addEventListener('click',async()=>{
  button.disabled=true;
  try{
   const response=await fetch('/api/auth/verify-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Verification failed.');
   title.textContent='Email verified!';message.textContent=result.status==='approved'?'Your email is confirmed. You can now sign in.':'Your email is confirmed. Wait for coordinator approval before signing in.';button.hidden=true;
  }catch(error){message.textContent=error.message||'Verification failed. Request a new link.';button.disabled=false;}
 });
}
