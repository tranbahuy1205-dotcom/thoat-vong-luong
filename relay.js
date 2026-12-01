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
function mqtt(url,topics,onUp,onMsg,again){
 let ws=null,buf=new Uint8Array(0),up=false,dead=false,ping=0,timer=0;const me={up:()=>up,down:null};
 function fin(){clearInterval(ping);const was=up;up=false;buf=new Uint8Array(0);if(was&&me.down)me.down();if(!dead&&again)timer=setTimeout(open,2500)}
 function open(){if(dead)return;let s;try{s=ws=new WebSocket(url,'mqtt')}catch(e){return fin()}s.binaryType='arraybuffer';
  s.onopen=()=>s.send(frame(0x10,cat(str('MQTT'),Uint8Array.of(4,2,0,60),str('g'+hex(rnd(8))))));
  s.onclose=()=>{if(s===ws)fin()};
  s.onmessage=e=>{if(s!==ws)return;buf=cat(buf,new Uint8Array(e.data));
   for(;;){if(buf.length<2)return;let n=0,m=1,p=1,b;do{if(p>=buf.length)return;b=buf[p++];n+=(b&127)*m;m*=128;if(p>5)return s.close()}while(b&128);
    if(buf.length<p+n)return;const t=buf[0]>>4,q=(buf[0]>>1)&3,d=buf.slice(p,p+n);buf=buf.slice(p+n);
    if(t===2){if(d[1]!==0)return s.close();s.send(frame(0x82,cat(Uint8Array.of(0,1),...topics.map(t=>cat(str(t),Uint8Array.of(0))))))}
    else if(t===9){if(d[2]>2)return s.close();up=true;clearInterval(ping);ping=setInterval(()=>{try{s.send(Uint8Array.of(0xC0,0))}catch(x){}},25000);onUp(me)}
    else if(t===3){const l=d[0]<<8|d[1],body=d.subarray(2+l+(q?2:0));if(body.length<900000)onMsg(td.decode(body),me)}}}}
 /* máy chủ công cộng bỏ bớt tin khi gửi quá khoảng 10 tin mỗi giây: gửi có nhịp */
 let q=[],tk=5,tkAt=Date.now(),pt=0;
 const pump=()=>{const now=Date.now();tk=Math.min(5,tk+(now-tkAt)/110);tkAt=now;
  while(q.length&&tk>=1){tk--;const[tp,s]=q.shift();try{if(up&&ws.readyState===1)ws.send(frame(0x30,cat(str(tp),te.encode(s))))}catch(e){}}
  if(q.length&&!pt)pt=setTimeout(()=>{pt=0;pump()},60)};
 me.pub=(tp,s)=>{if(!up)return;q.push([tp,s]);if(q.length>80)q.splice(0,q.length-80);pump()};
 me.close=()=>{dead=true;clearTimeout(timer);clearTimeout(pt);clearInterval(ping);try{ws&&ws.close()}catch(e){}};
 open();return me}

/* ---------- giải nén gzip bằng JS: iPhone iOS 16.0–16.3 không có DecompressionStream ---------- */
function gunzip(s){
 if(s[0]!==31||s[1]!==139||s[2]!==8)throw new Error('gzip');
 let p=10;const fl=s[3];if(fl&4)p+=2+(s[p]|s[p+1]<<8);if(fl&8){while(s[p++]);}if(fl&16){while(s[p++]);}if(fl&2)p+=2;
 const end=s.length-8,want=(s[end+4]|s[end+5]<<8|s[end+6]<<16|s[end+7]<<24)>>>0;if(want>8e6)throw new Error('size');
 let out=new Uint8Array(want),o=0,bit=0,cnt=0;
 const bits=n=>{while(cnt<n){if(p>=end)throw new Error('eof');bit|=s[p++]<<cnt;cnt+=8}const v=bit&((1<<n)-1);bit>>>=n;cnt-=n;return v};
 const build=len=>{const c=new Uint16Array(16),of=new Uint16Array(16),sy=new Uint16Array(len.length);len.forEach(l=>{if(l)c[l]++});for(let i=1;i<16;i++)of[i]=of[i-1]+c[i-1];len.forEach((l,i)=>{if(l)sy[of[l]++]=i});return{c,sy}};
 const sym=t=>{let code=0,first=0,idx=0;for(let l=1;l<16;l++){code|=bits(1);const n=t.c[l];if(code-n<first)return t.sy[idx+code-first];idx+=n;first=(first+n)<<1;code<<=1}throw new Error('code')};
 const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
  DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],OR=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 let last;do{last=bits(1);const ty=bits(2);
  if(ty===0){bit=cnt=0;const n=s[p]|s[p+1]<<8;p+=4;if(o+n>want||p+n>end)throw new Error('raw');out.set(s.subarray(p,p+n),o);p+=n;o+=n;continue}
  if(ty===3)throw new Error('type');let lt,dt;
  if(ty===1){const a=[];for(let i=0;i<288;i++)a.push(i<144?8:i<256?9:i<280?7:8);lt=build(a);dt=build(Array(30).fill(5))}
  else{const nl=bits(5)+257,nd=bits(5)+1,nc=bits(4)+4,cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[OR[i]]=bits(3);const ct=build(cl),a=[];
   while(a.length<nl+nd){const x=sym(ct);if(x<16)a.push(x);else{let v=0,n;if(x===16){v=a[a.length-1];n=3+bits(2)}else n=x===17?3+bits(3):11+bits(7);while(n--)a.push(v)}}
   lt=build(a.slice(0,nl));dt=build(a.slice(nl,nl+nd))}
  for(;;){const x=sym(lt);if(x===256)break;if(x<256){if(o>=want)throw new Error('big');out[o++]=x;continue}
   const k=x-257;let n=LB[k]+bits(LE[k]);const d=sym(dt),ds=DB[d]+bits(DE[d]);if(ds>o||o+n>want)throw new Error('dist');while(n--){out[o]=out[o-ds];o++}}
 }while(!last);
 if(o!==want)throw new Error('len');return out}

/* ---------- mã hoá ---------- */
const importKey=k=>crypto.subtle.importKey('raw',unhex(k),'AES-GCM',false,['encrypt','decrypt']);
async function pipe(u,S){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer())}
async function seal(key,aad,o){let p=te.encode(JSON.stringify(o)),z=0;
 if(p.length>1200&&window.CompressionStream){p=await pipe(p,new CompressionStream('gzip'));z=1}
 const iv=rnd(12);const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(aad)},key,cat(Uint8Array.of(z),p)));return b64(cat(iv,c))}
async function unseal(key,aad,s){const u=unb64(s);let p=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:te.encode(aad)},key,u.subarray(12)));
 const z=p[0];p=p.subarray(1);if(z)p=window.DecompressionStream?await pipe(p,new DecompressionStream('gzip')):gunzip(p);return JSON.parse(td.decode(p))}
async function base(code){return 'tvlg/'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode('tvl:'+code)))).slice(0,24)}

/* một "đường dây" có cùng cách dùng với kết nối PeerJS */
function line(keyP,cid,nonce,out,inn,tx){const h={};let sq=0,last=0,lastB=0,qo=Promise.resolve(),qi=Promise.resolve();
 const c={open:true,relay:true,nonce,meta:null,ok:false,bad:null,
  on(e,f){(h[e]=h[e]||[]).push(f)},emit(e,v){(h[e]||[]).forEach(f=>f(v))},
  send(o){if(!c.open)return;const n=++sq;qo=qo.then(async()=>tx({i:cid,k:'d',b:await seal(await keyP,out+'|'+cid+'|'+nonce,{n,o})})).catch(()=>{})},
  recv(b){qi=qi.then(async()=>{if(!c.open)return;let m;try{m=await unseal(await keyP,inn+'|'+cid+'|'+nonce,b)}catch(e){if(!c.ok&&c.bad)c.bad();return}
   if(!(m.n>last))return;if(last&&m.n>last+1)c.emit('gap');last=m.n;c.ok=true;if(m.o&&m.o.__bye)c.end();else c.emit('data',m.o)}).catch(()=>{})},
  /* tin phát chung cho mọi khách cùng máy chủ trung chuyển */
  recvAll(b){qi=qi.then(async()=>{if(!c.open||!c.epoch)return;let m;try{m=await unseal(await keyP,'b|'+c.epoch,b)}catch(e){return}
   if(!(m.n>lastB))return;if(lastB&&m.n>lastB+1)c.emit('gap');lastB=m.n;c.emit('data',m.o)}).catch(()=>{})},
  end(){if(!c.open)return;c.open=false;c.emit('close')},
  close(){if(!c.open)return;c.send({__bye:1});c.end()}};
 return c}

const R=window.TVLRelay={gunzip};
/* chủ phòng: nghe trên cả ba máy chủ */
R.host=(code,keyHex,cb)=>{let links=[],stop=false;const lines=new Map(),keyP=importKey(keyHex),epoch=hex(rnd(8)),cast=[];keyP.catch(()=>{});
 base(code).then(bs=>{if(stop)return;links=URLS.map((u,bi)=>mqtt(u,[bs+'/h'],m=>{cb.up();/* chủ phòng vừa mở lại: khách cũ nối lại ngay */m.pub(bs+'/b',JSON.stringify({k:'e',e:epoch}))},(txt,m)=>{let o;try{o=JSON.parse(txt)}catch(e){return}
  if(!o||typeof o.i!=='string'||!/^[a-f0-9]{16}$/.test(o.i))return;const id=bi+o.i;let c=lines.get(id);const tx=x=>m.pub(bs+'/c/'+o.i,JSON.stringify(x));
  if(o.k==='syn'){if(!c){if(lines.size>=40)return;c=line(keyP,o.i,hex(rnd(16)),'h','c',tx);lines.set(id,c);
    if(o.v>=2)c.cast=cast[bi]||(cast[bi]=(()=>{let n=0,qb=Promise.resolve();return x=>{const k=++n;qb=qb.then(async()=>m.pub(bs+'/b',JSON.stringify({k:'b',b:await seal(await keyP,'b|'+epoch,{n:k,o:x})}))).catch(()=>{})}})());c.on('close',()=>lines.delete(id));
    c.bad=()=>{const why=cb.bad(c);tx({i:o.i,k:'no',why});lines.delete(id);c.open=false;c.emit('close')};cb.conn(c)}
   tx({i:o.i,k:'ack',n:c.nonce,e:epoch})}
  else if(o.k==='d'&&c&&typeof o.b==='string')c.recv(o.b)},true))});
 return{close(){stop=true;setTimeout(()=>links.forEach(l=>l.close()),700)}}};
/* khách: gọi trên cả ba, máy chủ nào có chủ phòng trả lời trước thì dùng */
R.join=(code,keyHex,cb)=>{let links=[],done=false,stop=false,c=null;const keyP=importKey(keyHex);keyP.catch(()=>{});const cid=hex(rnd(8));const syn=[];
 base(code).then(bs=>{if(stop)return;links=URLS.map(u=>{const l=mqtt(u,[bs+'/c/'+cid,bs+'/b'],m=>{cb.up();const go=()=>{if(!done&&!stop)m.pub(bs+'/h',JSON.stringify({i:cid,k:'syn',v:2}))};go();syn.push(setInterval(go,2500))},
  (txt,m)=>{let o;try{o=JSON.parse(txt)}catch(e){return}if(stop||!o)return;if(o.k==='e'){if(c&&m===c.via&&c.epoch&&typeof o.e==='string'&&o.e!==c.epoch)c.end();return}if(o.k==='b'){if(c&&m===c.via&&typeof o.b==='string')c.recvAll(o.b);return}if(o.i!==cid)return;
   if(o.k==='ack'&&!done&&/^[a-f0-9]{32}$/.test(o.n||'')){done=true;syn.forEach(clearInterval);
    c=line(keyP,cid,o.n,'c','h',x=>m.pub(bs+'/h',JSON.stringify(x)));c.via=m;c.epoch=/^[a-f0-9]{16}$/.test(o.e||'')?o.e:'';m.down=()=>c.end();links.forEach(x=>{if(x!==m)x.close()});cb.conn(c)}
   else if(o.k==='d'&&c&&typeof o.b==='string')c.recv(o.b)
   else if(o.k==='no'&&done&&!(c&&c.ok))cb.no(String(o.why||''))},false);return l})});
 return{close(){stop=true;syn.forEach(clearInterval);if(c)c.close();setTimeout(()=>links.forEach(l=>l.close()),500)}}};
})();
