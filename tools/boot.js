/* The lessons are encrypted in content-*.bin. A customer's code opens its key in keys.json. */
window.BEE=(()=>{
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),SAVE='bee-code';
const saved=()=>{try{return localStorage.getItem(SAVE)}catch(e){return null}},store=v=>{try{v?localStorage.setItem(SAVE,v):localStorage.removeItem(SAVE)}catch(e){}};
let loaded=false;const me={on:false};
async function get(u){const r=await fetch(u);if(!r.ok)throw Error(r.status);return r}
async function bytes(u,size,tell){const r=await get(u);if(!r.body||!tell)return new Uint8Array(await r.arrayBuffer());
 const out=new Uint8Array(size),rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,n);n+=value.length;tell(Math.floor(n/size*100))}return out}
const aes=async(k,d)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:d.subarray(0,12)},await crypto.subtle.importKey('raw',k,'AES-GCM',false,['decrypt']),d.subarray(12)));
/* returns 'ok' or 'bad'; throws when files cannot be loaded */
me.open=async(text,tell)=>{
 const code=text.toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==16)return'bad';
 const k=await(await get('keys.json')).json();
 const d=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:raw(k.salt),iterations:k.rounds},await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']),384));
 const box=k.keys[btoa(String.fromCharCode(...d.subarray(0,16)))];if(!box)return'bad';
 if(!loaded){const js=await aes(await aes(d.subarray(16),raw(box)),await bytes(k.content,k.size,tell));me.app=new TextDecoder().decode(js)}
 store(code);me.on=true;document.dispatchEvent(new Event('bee-on'));return'ok'};
me.lock=()=>{store(null);me.on=false};
const run=()=>{if(loaded)return;loaded=true;const s=document.createElement('script');s.textContent=me.app;me.app=null;document.body.append(s)};
const m=document.getElementById('m');
function front(){document.body.classList.add('home');m.innerHTML='<div class="logo"><img src="icons/logo.png" alt="Bee Planner" width="520" height="358" style="height:auto"></div><div class="bac">BAC 2027</div><h1>مرحبا بيك في درب التفوق</h1><p>الإنجليزية والفرنسية للبكالوريا</p>'}
function ask(msg){front();m.append(FX.gate(()=>{run();subject()}));if(msg){const e=m.querySelector('.err');e.textContent=msg;e.classList.add('show')}}
/* personal link or QR: …/#CODE fills the code in and opens the lessons by itself (the part after # is never sent to the server) */
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const fromLink=()=>{const c=(location.hash.slice(1)||new URLSearchParams(location.search).get('c')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return c.length===16?c:''};
me.link=fromLink();
/* iPhone: an app added to the home screen starts empty, so it must open with the same personal link; elsewhere the address is cleaned */
if(me.link){if(IOS){const x=document.querySelector('link[rel=manifest]');if(x)x.remove()}else try{history.replaceState(null,'',location.pathname)}catch(e){}}
addEventListener('hashchange',()=>{if(!me.on&&fromLink())location.reload()});
const auto=()=>{if(!me.link)return;const i=m.querySelector('#code'),g=m.querySelector('.gate .go');i.value=me.link;i.dispatchEvent(new Event('input',{bubbles:true}));i.value=me.link;setTimeout(()=>g.click(),500)};
const old=saved();
if(!old){ask();auto()}
else{front();me.open(old).then(r=>{if(r==='ok')return run();store(null);if(me.link&&me.link!==old){ask();return auto()}ask('هذا الكود ما عادش يخدم، تواصل مع البائع')}).catch(()=>{ask('ما قدرناش نحمّلو المحتوى، تأكد من الإنترنت وعاود');m.querySelector('#code').value=old})}
return me})();
