/* Đường trung chuyển khi hai máy không nối thẳng được: nhắn qua máy chủ MQTT công cộng (WebSocket).
   Nội dung mã hoá AES-GCM bằng khoá dẫn từ mật khẩu phòng; máy chủ trung chuyển chỉ thấy dữ liệu đã mã hoá. */
(function(){
'use strict';
const URLS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const te=new TextEncoder(),td=new TextDecoder();
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const hex=a=>[...a].map(x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;a.forEach(x=>{o.set(x,p);p+=x.length});return o};
const str=s=>{const b=te.encode(s);return cat(Uint8Array.of(b.length>>8,b.length&255),b)};
function frame(h,body){const l=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);if(n)d|=128;l.push(d)}while(n);return cat(Uint8Array.of(h,...l),body)}

/* ---------- MQTT 3.1.1 tối giản, QoS 0 ---------- */
function mqtt(url,topic,onUp,onMsg,again){
 let ws=null,buf=new Uint8Array(0),up=false,dead=false,ping=0,timer=0;const me={up:()=>up,down:null};
 function fin(){clearInterval(ping);const was=up;up=false;buf=new Uint8Array(0);if(was&&me.down)me.down();if(!dead&&again)timer=setTimeout(open,2500)}
 function open(){if(dead)return;let s;try{s=ws=new WebSocket(url,'mqtt')}catch(e){return fin()}s.binaryType='arraybuffer';
  s.onopen=()=>s.send(frame(0x10,cat(str('MQTT'),Uint8Array.of(4,2,0,60),str('g'+hex(rnd(8))))));
  s.onclose=()=>{if(s===ws)fin()};
  s.onmessage=e=>{if(s!==ws)return;buf=cat(buf,new Uint8Array(e.data));
   for(;;){if(buf.length<2)return;let n=0,m=1,p=1,b;do{if(p>=buf.length)return;b=buf[p++];n+=(b&127)*m;m*=128;if(p>5)return s.close()}while(b&128);
    if(buf.length<p+n)return;const t=buf[0]>>4,q=(buf[0]>>1)&3,d=buf.slice(p,p+n);buf=buf.slice(p+n);
    if(t===2){if(d[1]!==0)return s.close();s.send(frame(0x82,cat(Uint8Array.of(0,1),str(topic),Uint8Array.of(0))))}
    else if(t===9){if(d[2]>2)return s.close();up=true;clearInterval(ping);ping=setInterval(()=>{try{s.send(Uint8Array.of(0xC0,0))}catch(x){}},25000);onUp(me)}
    else if(t===3){const l=d[0]<<8|d[1],body=d.subarray(2+l+(q?2:0));if(body.length<900000)onMsg(td.decode(body),me)}}}}
 me.pub=(tp,s)=>{try{if(up&&ws.readyState===1)ws.send(frame(0x30,cat(str(tp),te.encode(s))))}catch(e){}};
 me.close=()=>{dead=true;clearTimeout(timer);clearInterval(ping);try{ws&&ws.close()}catch(e){}};
 open();return me}

/* ---------- mã hoá ---------- */
const importKey=k=>crypto.subtle.importKey('raw',unhex(k),'AES-GCM',false,['encrypt','decrypt']);
async function pipe(u,S){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer())}
async function seal(key,aad,o){let p=te.encode(JSON.stringify(o)),z=0;
 if(p.length>1200&&window.CompressionStream){p=await pipe(p,new CompressionStream('gzip'));z=1}
 const iv=rnd(12);const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(aad)},key,cat(Uint8Array.of(z),p)));return b64(cat(iv,c))}
async function unseal(key,aad,s){const u=unb64(s);let p=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:te.encode(aad)},key,u.subarray(12)));
 const z=p[0];p=p.subarray(1);if(z)p=await pipe(p,new DecompressionStream('gzip'));return JSON.parse(td.decode(p))}
async function base(code){return 'tvlg/'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode('tvl:'+code)))).slice(0,24)}

/* một "đường dây" có cùng cách dùng với kết nối PeerJS */
function line(keyP,cid,nonce,out,inn,tx){const h={};let sq=0,last=0,qo=Promise.resolve(),qi=Promise.resolve();
 const c={open:true,relay:true,nonce,meta:null,ok:false,bad:null,
  on(e,f){(h[e]=h[e]||[]).push(f)},emit(e,v){(h[e]||[]).forEach(f=>f(v))},
  send(o){if(!c.open)return;const n=++sq;qo=qo.then(async()=>tx({i:cid,k:'d',b:await seal(await keyP,out+'|'+cid+'|'+nonce,{n,o})})).catch(()=>{})},
  recv(b){qi=qi.then(async()=>{if(!c.open)return;let m;try{m=await unseal(await keyP,inn+'|'+cid+'|'+nonce,b)}catch(e){if(!c.ok&&c.bad)c.bad();return}
   if(!(m.n>last))return;last=m.n;c.ok=true;if(m.o&&m.o.__bye)c.end();else c.emit('data',m.o)}).catch(()=>{})},
  end(){if(!c.open)return;c.open=false;c.emit('close')},
  close(){if(!c.open)return;c.send({__bye:1});c.end()}};
 return c}

const R=window.TVLRelay={};
/* chủ phòng: nghe trên cả ba máy chủ */
R.host=(code,keyHex,cb)=>{let links=[],stop=false;const lines=new Map(),keyP=importKey(keyHex);keyP.catch(()=>{});
 base(code).then(bs=>{if(stop)return;links=URLS.map((u,bi)=>mqtt(u,bs+'/h',()=>cb.up(),(txt,m)=>{let o;try{o=JSON.parse(txt)}catch(e){return}
  if(!o||typeof o.i!=='string'||!/^[a-f0-9]{16}$/.test(o.i))return;const id=bi+o.i;let c=lines.get(id);const tx=x=>m.pub(bs+'/c/'+o.i,JSON.stringify(x));
  if(o.k==='syn'){if(!c){if(lines.size>=40)return;c=line(keyP,o.i,hex(rnd(16)),'h','c',tx);lines.set(id,c);c.on('close',()=>lines.delete(id));
    c.bad=()=>{const why=cb.bad(c);tx({i:o.i,k:'no',why});lines.delete(id);c.open=false;c.emit('close')};cb.conn(c)}
   tx({i:o.i,k:'ack',n:c.nonce})}
  else if(o.k==='d'&&c&&typeof o.b==='string')c.recv(o.b)},true))});
 return{close(){stop=true;setTimeout(()=>links.forEach(l=>l.close()),700)}}};
/* khách: gọi trên cả ba, máy chủ nào có chủ phòng trả lời trước thì dùng */
R.join=(code,keyHex,cb)=>{let links=[],done=false,stop=false,c=null;const keyP=importKey(keyHex);keyP.catch(()=>{});const cid=hex(rnd(8));const syn=[];
 base(code).then(bs=>{if(stop)return;links=URLS.map(u=>{const l=mqtt(u,bs+'/c/'+cid,m=>{cb.up();const go=()=>{if(!done&&!stop)m.pub(bs+'/h',JSON.stringify({i:cid,k:'syn'}))};go();syn.push(setInterval(go,2500))},
  (txt,m)=>{let o;try{o=JSON.parse(txt)}catch(e){return}if(stop||!o||o.i!==cid)return;
   if(o.k==='ack'&&!done&&/^[a-f0-9]{32}$/.test(o.n||'')){done=true;syn.forEach(clearInterval);
    c=line(keyP,cid,o.n,'c','h',x=>m.pub(bs+'/h',JSON.stringify(x)));m.down=()=>c.end();links.forEach(x=>{if(x!==m)x.close()});cb.conn(c)}
   else if(o.k==='d'&&c&&typeof o.b==='string')c.recv(o.b)
   else if(o.k==='no'&&done&&!(c&&c.ok))cb.no(String(o.why||''))},false);return l})});
 return{close(){stop=true;syn.forEach(clearInterval);if(c)c.close();setTimeout(()=>links.forEach(l=>l.close()),500)}}};
})();
