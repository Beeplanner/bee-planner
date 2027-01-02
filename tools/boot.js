/* The lessons are encrypted in content-*.bin. Their key in keys2.json opens with a customer's code together with
   the pass the seller's sheet gives to this device. The sheet is asked once per device; later openings need no connection. */
window.BEE=(()=>{
const LOCK='@@LOCK@@',DEV='bee-dev',PASS='bee-pass';
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),SAVE='bee-code';
const saved=()=>{try{return localStorage.getItem(SAVE)}catch(e){return null}},store=v=>{try{v?localStorage.setItem(SAVE,v):localStorage.removeItem(SAVE)}catch(e){}};
const read=k=>{try{return localStorage.getItem(k)}catch(e){return null}},write=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
const dev=read(DEV)||[...crypto.getRandomValues(new Uint8Array(12))].map(b=>'abcdefghijklmnopqrstuvwxyz012345'[b&31]).join('');write(DEV,dev);
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
let loaded=false;const me={on:false};
async function get(u){const r=await fetch(u);if(!r.ok)throw Error(r.status);return r}
async function bytes(u,size,tell){const r=await get(u);if(!r.body||!tell)return new Uint8Array(await r.arrayBuffer());
 const out=new Uint8Array(size),rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,n);n+=value.length;tell(Math.floor(n/size*100))}return out}
const aes=async(k,d)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:d.subarray(0,12)},await crypto.subtle.importKey('raw',k,'AES-GCM',false,['decrypt']),d.subarray(12)));
/* 'bad', 'full' (two devices already) or 'stopped', else the pass; throws when the sheet cannot be reached */
async function claim(code){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),30000),kind=(IOS?'iPhone':/Android/.test(navigator.userAgent)?'Android':'PC')+' '+[screen.width,screen.height].sort((a,b)=>a-b).join('x');
 try{const r=await fetch(LOCK,{method:'POST',body:JSON.stringify({code,dev,from:me.from,kind}),signal:c.signal});if(!r.ok)throw Error(r.status);
  const a=await r.json();if(a.ok)return{pass:a.pass};if(a.error==='busy')throw Error('busy');return{no:a.error}}finally{clearTimeout(t)}}
/* returns 'ok' or why not; throws when files cannot be loaded */
me.open=async(text,tell)=>{
 const code=text.toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==16)return'bad';
 const k=await(await get('keys2.json')).json(),had=read(SAVE)===code&&read(PASS);let pass=had;
 if(!pass){if(tell)tell(-1);const a=await claim(code);if(!a.pass)return a.no;pass=a.pass;store(code);write(PASS,pass)}
 const d=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:raw(k.salt),iterations:k.rounds},await crypto.subtle.importKey('raw',new TextEncoder().encode(code+':'+pass),'PBKDF2',false,['deriveBits']),384));
 const box=k.keys[btoa(String.fromCharCode(...d.subarray(0,16)))];if(!box){write(PASS,null);return'bad'}
 if(!loaded){const js=await aes(await aes(d.subarray(16),raw(box)),await bytes(k.content,k.size,tell));me.app=new TextDecoder().decode(js)}
 store(code);me.on=true;
 /* the copy of the app this phone may open next (iPhone home screen, or Chrome from inside Facebook) starts empty:
    the address carries the code and this device, so that it is not counted as another device */
 me.carry=code+'.'+dev;
 if(IOS&&!navigator.standalone){const x=document.querySelector('link[rel=manifest]');if(x)x.remove();try{history.replaceState(history.state,'','#'+me.carry)}catch(e){}}
 if(navigator.storage&&navigator.storage.persist&&!/Firefox/.test(navigator.userAgent))navigator.storage.persist().catch(()=>{});
 document.dispatchEvent(new Event('bee-on'));return'ok'};
me.why=r=>r==='full'?'هذا الكود مستعمل في جهازين. إذا بدّلت هاتفك تواصل مع البائع':r==='stopped'?'هذا الكود محبوس، تواصل مع البائع':'';
me.lock=()=>{store(null);write(PASS,null);me.on=false};
const run=()=>{if(loaded)return;loaded=true;const s=document.createElement('script');s.textContent=me.app;me.app=null;document.body.append(s)};
const m=document.getElementById('m');
function front(){document.body.classList.add('home');m.innerHTML='<div class="logo"><img src="icons/logo.png" alt="Bee Planner" width="520" height="358" style="height:auto"></div><div class="bac">BAC 2027</div><h1>مرحبا بيك في درب التفوق</h1><p>الإنجليزية والفرنسية للبكالوريا</p>'}
function ask(msg){front();m.append(FX.gate(()=>{run();subject()}));if(msg){const e=m.querySelector('.err');e.textContent=msg;e.classList.add('show')}}
/* personal link or QR: …/#CODE fills the code in and opens the lessons by itself (the part after # is never sent to the server) */
const fromLink=()=>{const[a,b]=(location.hash.slice(1)||new URLSearchParams(location.search).get('c')||'').split('.'),c=a.toUpperCase().replace(/[^A-Z0-9]/g,'');me.from=/^[a-z0-9]{12}$/.test(b)?b:'';return c.length===16?c:''};
me.link=fromLink();
/* iPhone: an app added to the home screen starts empty, so it must open with the same personal link; elsewhere the address is cleaned */
if(me.link){if(IOS){const x=document.querySelector('link[rel=manifest]');if(x)x.remove()}else try{history.replaceState(null,'',location.pathname)}catch(e){}}
addEventListener('hashchange',()=>{if(!me.on&&fromLink())location.reload()});
const auto=()=>{if(!me.link)return;const i=m.querySelector('#code'),g=m.querySelector('.gate .go');i.value=me.link;i.dispatchEvent(new Event('input',{bubbles:true}));i.value=me.link;setTimeout(()=>g.click(),500)};
const old=saved();
if(!old){ask();auto()}
else{front();me.open(old).then(r=>{if(r==='ok')return run();if(me.link&&me.link!==old){ask();return auto()}ask(me.why(r)||'هذا الكود ما عادش يخدم، تواصل مع البائع');m.querySelector('#code').value=old}).catch(()=>{ask(read(PASS)?'ما قدرناش نحمّلو المحتوى، تأكد من الإنترنت وعاود':'لازم إنترنت مرة وحدة باش نسجّلو جهازك، شغّلو واضغط تفعيل');m.querySelector('#code').value=old})}
return me})();
