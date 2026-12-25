/* Chơi online: máy chủ phòng giữ ván và chạy luật. Máy khác nối thẳng tới (WebRTC qua PeerJS),
   hoặc qua đường trung chuyển mã hoá (relay.js) khi mạng chặn nối thẳng.
   Mật khẩu không gửi đi: khách trả lời một câu đố băm từ mật khẩu, máy chủ phòng tự kiểm tra. */
(function(){
'use strict';
const PREFIX='tvl-room-',ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LIB='vendor/peerjs-1.5.4.min.js';
const ROOM_KEY='tvl-host-room',SEAT_KEY='tvl-seat',DEAD_MS=20000,MAX=6,VER=2;
const $$=s=>document.querySelector(s);
const bytes=n=>[...crypto.getRandomValues(new Uint8Array(n))];
const hex=a=>[...a].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const newCode=()=>bytes(6).map(b=>ABC[b%ABC.length]).join('');
const clean=(s,n=16)=>String(s??'').replace(/[<>"'`&\\]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
const store=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const load=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const okProf=v=>v==='rand'||PROFS.some(p=>p.id===v)?v:'rand';
const okDream=v=>v==='rand'||DREAMS.includes(+v)?String(v):'rand';

const N=window.NET={role:'off',seat:0,screen:null,inputs:null,phase:'off',code:'',key:'',seats:[],modal:null,rid:0,
 peer:null,conn:null,actor:null,status:'',err:'',form:{name:'',code:'',pw:'',prof:'rand',dream:'rand'},peek:'',lost:false};
let conns=[],deadActs=new Set(),lastSent='',rawModal='',tries=0,retryT=null,failLog=[],lastHost=0,relay=null,gen=0,seq=0,lastQ=-1,castRid=-1,sfxQ=[],outOn=false,dirty=false,actK=0,pend=null,pendT=0,needAt=0,walkId=0,cand=null,hostEp='';
const EP=hex(bytes(4));
const ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]};
/* khoá phòng dẫn từ mật khẩu, làm chậm việc dò mật khẩu */
async function derive(code,pw){const te=new TextEncoder(),k=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveBits']);
 return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode('tvl-room:'+code),iterations:250000},k,256)))}

N.live=()=>N.role!=='off'&&N.phase==='game';
N.isOff=i=>N.live()&&N.seats[i]&&!N.seats[i].on;

/* ---------- thư viện ---------- */
let libP=null;
function lib(){if(window.Peer)return Promise.resolve();
 return libP||(libP=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=()=>ok();s.onerror=()=>{libP=null;no(new Error('lib'))};document.head.appendChild(s)}))}
function fail(m){N.err=m;N.status='';draw()}
function draw(){render()}
function send(c,o){try{if(c&&c.open)c.send(o)}catch(e){}}
/* gửi cho mọi khách: khách cùng máy chủ trung chuyển nhận chung một tin; old là bản dành cho máy còn mở trang cũ */
function bcast(o,old){const done=new Set();conns.forEach(c=>{if(c.meta.seat==null)return;const v2=c.meta.v>=2;
 if(!v2){if(old!==null)send(c,old||o);return}
 if(c.cast){if(c.open&&!done.has(c.cast)){done.add(c.cast);c.cast(o)}}else send(c,o)})}
const pub=()=>N.seats.map((s,i)=>({name:s.name,prof:s.prof,dream:s.dream,on:s.on,host:i===0}));

/* ===================== MÁY CHỦ PHÒNG ===================== */
async function create(){const f=readForm();
 if(!f.name)return fail('Nhập tên của bạn.');
 if(f.pw.length<6)return fail('Mật khẩu phòng cần ít nhất 6 ký tự.');
 N.err='';N.status='Đang mở phòng…';N.role='host';N.seat=0;N.phase='lobby';N.screen='wait';
 N.seats=[{name:f.name,prof:f.prof,dream:f.dream,tok:'',on:true}];draw();
 N.code=newCode();N.key=await derive(N.code,f.pw);openHost(null)}
async function resumeRoom(){const r=load(ROOM_KEY);if(!r||r.v!==2)return;
 N.err='';N.status='Đang mở lại phòng '+r.code+'…';N.role='host';N.seat=0;N.phase='lobby';N.screen='wait';
 N.code=r.code;N.key=r.key;N.seats=r.seats.map((s,i)=>({...s,on:i===0}));draw();openHost(r)}
/* mở phòng trên cả hai đường: nối thẳng (PeerJS) và trung chuyển; một đường thông là đủ */
function openHost(r){const g=++gen;let ready=false;
 const go=()=>{if(g!==gen||ready)return;ready=true;clearTimeout(retryT);N.status='';N.screen='lobby';wrapSfx();
  if(r&&r.S){S=r.S;if(typeof resumeFix==='function')resumeFix();else{if(!['roll','end','over'].includes(S.phase))S.phase='end';MR=null}boardBuilt=false;lastRoll=-1;N.phase='game'}
  persist();draw()};
 retryT=setTimeout(()=>{if(g===gen&&!ready){close0();fail('Không mở được phòng. Kiểm tra mạng rồi thử lại.')}},20000);
 relay=TVLRelay.host(N.code,N.key,{up:go,conn:c=>{if(g===gen)accept(c)},bad:c=>{const now=Date.now();failLog=failLog.filter(t=>now-t<60000);
  if(failLog.length>=20)return 'Phòng tạm khoá vì có quá nhiều lần nhập sai. Thử lại sau 1 phút.';failLog.push(now);return 'Sai mật khẩu phòng.'}});
 lib().then(()=>{if(g===gen)openPeer(g,go,0)}).catch(()=>{})}
function openPeer(g,go,k){const peer=N.peer=new Peer(PREFIX+N.code,{debug:0,config:ICE});
 peer.on('open',()=>{if(g===gen)go()});
 peer.on('connection',c=>{if(g===gen)accept(c)});
 peer.on('disconnected',()=>{if(g===gen&&peer===N.peer&&!peer.destroyed)setTimeout(()=>{try{peer.reconnect()}catch(e){}},2000)});
 peer.on('error',e=>{if(g===gen&&peer===N.peer&&e.type==='unavailable-id'&&k<15){peer.destroy();setTimeout(()=>{if(g===gen)openPeer(g,go,k+1)},5000)}})}
function accept(c){c.meta={seat:null,nonce:c.relay?c.nonce:hex(bytes(16)),fails:0,last:Date.now(),busy:false,v:1,need:0};conns.push(c);
 if(!c.relay)c.on('open',()=>send(c,{t:'hi',nonce:c.meta.nonce}));
 c.on('data',m=>{if(m&&typeof m==='object')hostMsg(c,m).catch(()=>{})});
 c.on('close',()=>drop(c));c.on('error',()=>drop(c))}
function drop(c){if(!conns.includes(c))return;conns=conns.filter(x=>x!==c);const i=c.meta.seat;c.meta.seat=null;
 if(i==null||!N.seats[i])return;
 if(N.phase==='lobby'){removeSeat(i)}else{N.seats[i].on=false;lobbyOut();draw()}}
function removeSeat(i){N.seats.splice(i,1);conns.forEach(c=>{if(c.meta.seat!=null&&c.meta.seat>i){c.meta.seat--;send(c,{t:'seat',seat:c.meta.seat})}});lobbyOut();persist();draw()}
function lobbyOut(){bcast({t:'lobby',seats:pub()})}
function deny(c,why){c.meta.nonce=hex(bytes(16));send(c,{t:'denied',why,nonce:c.meta.nonce})}
async function hostMsg(c,m){c.meta.last=Date.now();
 if(m.t==='pong')return;
 if(m.t==='join'){if(c.meta.busy||c.meta.seat!=null)return;c.meta.busy=true;try{await hostJoin(c,m)}finally{c.meta.busy=false}return}
 const i=c.meta.seat;if(i==null||!N.seats[i])return;
 if(m.t==='need'){const now=Date.now();if(N.live()&&now-c.meta.need>400){c.meta.need=now;sendState(c)}return}
 /* tin có số: báo đã nhận, và không làm hai lần nếu máy khách gửi lại */
 if((m.t==='act'||m.t==='cmd')&&Number.isSafeInteger(m.k)){send(c,{t:'ok',k:m.k});const s=N.seats[i];if(m.k<=(s.lastK||0))return;s.lastK=m.k}
 if(m.t==='prefs'&&N.phase==='lobby'){N.seats[i].prof=okProf(m.prof);N.seats[i].dream=okDream(m.dream);lobbyOut();draw()}
 else if(m.t==='leave'){drop(c);setTimeout(()=>{try{c.close()}catch(e){}},200)}
 else if(m.t==='cmd'&&N.live()){N.actor=c;try{hostCmd(i,m)}finally{N.actor=null}}
 else if(m.t==='act'&&N.live()){
  if(m.rid!==N.rid){if(MR)send(c,{t:'toast',m:'Thẻ vừa thay đổi, xem lại rồi bấm lần nữa nhé.'});return}
  if(!Number.isInteger(m.n)||!MR||deadActs.has(m.n)||!may(i,m.n))return;
  const inp={};if(m.inputs&&typeof m.inputs==='object')for(const k of Object.keys(m.inputs).slice(0,20))inp[k]=String(m.inputs[k]).slice(0,12);
  const f=MACTS[m.n];if(!f)return;N.inputs=inp;N.actor=c;try{f()}finally{N.inputs=null;N.actor=null}}}
async function hostJoin(c,m){const now=Date.now();failLog=failLog.filter(t=>now-t<60000);
 if(failLog.length>=20)return deny(c,'Phòng tạm khoá vì có quá nhiều lần nhập sai. Thử lại sau 1 phút.');
 let i=-1;
 if(typeof m.tok==='string'&&m.tok.length===32)i=N.seats.findIndex((s,k)=>k>0&&s.tok===m.tok);
 if(i<0){
  if(typeof m.proof!=='string')return deny(c,'Cần nhập mật khẩu phòng.');
  const want=await sha(c.meta.nonce+':'+N.key);
  if(m.proof!==want){failLog.push(now);if(++c.meta.fails>=5){send(c,{t:'denied',why:'Nhập sai quá 5 lần.',end:true});setTimeout(()=>{try{c.close()}catch(e){}},300);return}
   return deny(c,'Sai mật khẩu phòng.')}
  const name=clean(m.name)||'Khách';
  if(N.phase==='lobby'){
   if(N.seats.length>=MAX)return deny(c,'Phòng đã đủ 6 người.');
   let nm=name,k=2;while(N.seats.some(s=>s.name===nm))nm=clean(name,13)+' '+k++;
   N.seats.push({name:nm,prof:okProf(m.prof),dream:okDream(m.dream),tok:'',on:true});i=N.seats.length-1}
  else{i=N.seats.findIndex((s,k)=>k>0&&!s.on&&s.name===name);
   if(i<0)return deny(c,'Ván đã bắt đầu. Nếu bạn bị rớt mạng, hãy nhập đúng tên cũ để vào lại.')}}
 conns.forEach(o=>{if(o!==c&&o.meta.seat===i){o.meta.seat=null;send(o,{t:'closed',why:'Bạn đã vào phòng từ một thiết bị khác.'});setTimeout(()=>{try{o.close()}catch(e){}},300)}});
 const s=N.seats[i];s.on=true;s.tok=s.tok||hex(bytes(16));c.meta.seat=i;c.meta.fails=0;c.meta.v=m.v|0;
 send(c,{t:'welcome',seat:i,tok:s.tok,code:N.code,v:VER});persist();lobbyOut();if(N.phase==='game')sendState(c);draw()}
function may(seat,n){const s=ASEAT[n];return s==null?seat===S.cur:seat===s}
function hostCmd(seat,m){
 /* từ chối mua: người được chào bấm, không cần tới lượt; chỉ nhận nếu đúng giá đang chào */
 if(m.c==='nope'){if(!animating&&S.phase!=='over'&&S.offer!=null&&m.f===S.offer)declineDeal(seat);return}
 if(seat!==S.cur||animating||S.phase==='over')return;const p=cur();
 if(m.c==='jointbuyout'){if(typeof jointBuyoutAsk==='function')jointBuyoutAsk(p,m.id)}
 else if(m.c==='roll'){if(S.phase!=='roll'||MR)return;const o=p.fast?(p.ftChar?[1,2,3]:[2]):(p.charity>0?[1,2]:[1]);if(o.includes(m.n))rollDice(m.n)}
 else if(m.c==='end'){if(!MR)endTurn()}
 else if(m.c==='finish'){if(S.phase==='resolving'&&!MR)finish()}
 else{if(MR||!['roll','end'].includes(S.phase)||p.fast||p.out)return;
  const amt=Math.max(0,Math.min(1e9,Math.floor(+m.amt||0)));
  if(m.c==='borrow'){if(borrow(p,amt))render()}
  else if(m.c==='repay')repay(p,amt);
  else if(m.c==='payoff'){const d=p.debts.find(x=>x.k===m.d);if(d)payoff(p,d)}
  else if(m.c==='ecosell'){if(typeof ecoSellAsk==='function')ecoSellAsk(p,m.id)}
  else if(m.c==='cooprepair'){if(typeof coopRepairAsk==='function')coopRepairAsk(p,m.id)}}}
function startOnline(){if(N.role!=='host'||N.seats.length<2)return;N.phase='game';N.screen=null;N.lost=false;lastSent='';castRid=-1;N.peek='';
 buildGame(N.seats.map(s=>({name:s.name,prof:s.prof,dream:s.dream})))}
function toLobby(){N.phase='lobby';N.screen='lobby';N.modal=null;rawModal='';lastSent='';S=null;MR=null;LM=null;boardBuilt=false;
 for(let i=N.seats.length-1;i>0;i--)if(!N.seats[i].on)N.seats.splice(i,1),conns.forEach(c=>{if(c.meta.seat!=null&&c.meta.seat>i){c.meta.seat--;send(c,{t:'seat',seat:c.meta.seat})}});
 bcast({t:'tolobby'});lobbyOut();persist();draw()}
function kick(i){if(N.role!=='host'||!i||!N.seats[i])return;
 const c=conns.find(x=>x.meta.seat===i);
 if(N.phase==='lobby'){if(c){c.meta.seat=null;send(c,{t:'closed',why:'Chủ phòng đã mời bạn ra khỏi phòng.'});conns=conns.filter(x=>x!==c);setTimeout(()=>{try{c.close()}catch(e){}},300)}removeSeat(i);return}
 if(animating||S.phase==='over'||S.players[i].out)return;
 const was=S.cur===i;S.players[i].out=true;log(`${S.players[i].name} bị loại khỏi ván vì mất kết nối.`);LM=null;
 if(was){MR=null;nextPlayer()}else render()}
/* trạng thái gửi cho khách: bỏ thứ tự thẻ sắp rút */
function snap(){const o={...S,log:S.log.slice(0,60),disc:{},decks:{}};delete o.sel;for(const k in S.decks)o.decks[k]=Array(S.decks[k].length).fill(0);return o}
function sendState(c){send(c,{t:'state',s:JSON.stringify(snap()),m:MR?{html:rawModal,rid:N.rid}:null,l:pub(),q:seq,e:EP})}
/* gom mọi thay đổi trong cùng một nhịp thành một tin */
function out(){outOn=false;const x=sfxQ;sfxQ=[];if(N.role!=='host')return;
 if(dirty&&N.phase==='game'&&S){dirty=false;const s=JSON.stringify(snap()),m=MR?{html:rawModal,rid:N.rid}:null,k=s+'|'+(m?m.rid:'-');
  if(k!==lastSent){lastSent=k;seq++;const o={t:'state',s,m,l:pub(),q:seq,e:EP};
   bcast({...o,m:m&&m.rid===castRid?{rid:m.rid}:m,x:x.length?x:undefined},o);if(m)castRid=m.rid;persist();return}}
 if(x.length&&N.live())bcast({t:'sfx2',x},null)}
function outSoon(){if(!outOn){outOn=true;Promise.resolve().then(out)}}
N.sync=()=>{if(N.role!=='host'||N.phase!=='game'||!S)return;dirty=true;outSoon()};
/* gọi ngay sau khi vẽ hộp thẻ, trước khi khoá nút theo người */
N.raw=box=>{if(N.role!=='host')return;const h=box.innerHTML.replace(/\sid="pg\d+"/g,'').replace(/url\(#pg\d+\)/g,'');
 const strip=h.replace(/<svg class="pawnsvg"[\s\S]*?<\/svg>/g,'');
 if(N._strip!==strip){N._strip=strip;N.rid++}
 rawModal=box.innerHTML;deadActs=new Set([...box.querySelectorAll('button[disabled][onclick^="MA("]')].map(b=>+b.getAttribute('onclick').slice(3,-1)))};
N.pos=()=>{};
/* quân đi: gửi một tin, máy khách tự chạy từng bước */
N.walk=(p,n)=>{if(N.role==='host'&&N.live())bcast({t:'walk',i:S.players.indexOf(p),n},null)};
N.toast=m=>{if(N.role==='host'&&N.actor){send(N.actor,{t:'toast',m});return true}return false};
let sfxOn=false;function wrapSfx(){if(sfxOn)return;sfxOn=true;
 Object.keys(SFX).forEach(k=>{if(['muted','toggle','click','error','dice','thud','step'].includes(k)||typeof SFX[k]!=='function')return;const f=SFX[k];
  SFX[k]=(...a)=>{f.apply(SFX,a);if(N.role==='host'&&N.live()&&sfxQ.length<12){sfxQ.push([k,...a.filter(x=>typeof x==='number')]);outSoon()}}})}
function persist(){if(N.role!=='host'||!N.code)return;let st=null;
 if(N.phase==='game'){if(S&&['roll','end','over'].includes(S.phase))st=S;else{const o=load(ROOM_KEY);st=o&&o.S||null}}
 store(ROOM_KEY,{v:2,code:N.code,key:N.key,seats:N.seats.map(({name,prof,dream,tok})=>({name,prof,dream,tok})),S:st,at:Date.now()})}
N.save=persist;

/* ===================== KHÁCH ===================== */
async function join(tok){const f=readForm();
 if(!tok){if(!f.name)return fail('Nhập tên của bạn.');if(!/^[A-Z0-9]{6}$/.test(f.code))return fail('Mã phòng gồm 6 ký tự.');if(!f.pw)return fail('Nhập mật khẩu phòng.')}
 N.err='';N.status='Đang vào phòng…';N.role='client';N.phase='lobby';N.screen='wait';N.lost=false;N.joined=false;tries=0;
 N.code=tok?tok.code:f.code;N.tok=tok?tok.tok:'';draw();
 const key=tok?tok.k:await derive(N.code,f.pw);if(N.role!=='client')return;N.key=key;dial()}
/* gọi cùng lúc hai đường, đường nào được chủ phòng trả lời trước thì dùng */
function dial(){const g=++gen;clearTimeout(retryT);hang();cand=null;let won=null,relayUp=false;
 const shut=c=>{try{c.close()}catch(e){}};
 const giveUp=why=>{if(g!==gen||N.role!=='client')return;
  if(N.joined&&tries++<120){N.lost=true;N.status='';bar();clearTimeout(retryT);retryT=setTimeout(()=>{if(g===gen)dial()},3000);gen===g&&hang();return}
  close0();N.screen='join';fail(why)};
 const use=c=>{if(g!==gen||(won&&won!==c)){shut(c);return false}if(!won){won=c;N.conn=c;clearTimeout(retryT);retryT=setTimeout(()=>{if(!N.joined||N.lost)giveUp('Chủ phòng không trả lời. Thử lại sau ít giây.')},15000)}return true};
 /* đang đi đường trung chuyển mà nối thẳng được thì chuyển sang nối thẳng cho nhanh */
 const upgrade=c=>{if(cand){shut(c);return}cand=c;const go=()=>{if(cand!==c||g!==gen)return;if(!N.joined||!N.tok){setTimeout(go,500);return}
   send(c,{t:'join',tok:N.tok,v:VER});setTimeout(()=>{if(cand===c&&g===gen){cand=null;shut(c);dial()}},8000)};go()};
 const wire=c=>{c.on('data',m=>{if(!m||typeof m!=='object'||g!==gen)return;
   if(m.t==='hi'&&won&&won!==c){if(won.relay&&!c.relay)upgrade(c);else shut(c);return}
   if(m.t==='hi'&&!use(c))return;
   if(c===cand){if(m.t==='welcome'){const l=relay;won=c;N.conn=c;cand=null;relay=null;lastHost=Date.now();clientMsg(c,m).catch(()=>{});try{l&&l.close()}catch(e){}}else if(m.t==='denied'){cand=null;shut(c)}return}
   if(c!==won||(cand&&m.t==='closed'))return;lastHost=Date.now();clientMsg(c,m).catch(()=>{})});
  c.on('gap',()=>{if(c===won)need()});
  const off=w=>()=>{if(c===cand)cand=null;if(g===gen&&c===won)giveUp(w)};c.on('close',off('Phòng đã đóng kết nối.'));c.on('error',off('Lỗi kết nối.'))};
 retryT=setTimeout(()=>{if(!won)giveUp(relayUp?'Không tìm thấy phòng này. Kiểm tra lại mã phòng, và nhờ chủ phòng giữ trang game đang mở.':'Không kết nối được. Kiểm tra mạng rồi thử lại.')},22000);
 relay=TVLRelay.join(N.code,N.key,{up:()=>{relayUp=true},no:why=>{if(g===gen&&!N.joined)clientMsg(null,{t:'denied',why:why||'Sai mật khẩu phòng.'})},
  conn:c=>{if(won){c.close();return}wire(c);if(use(c)){lastHost=Date.now();clientMsg(c,{t:'hi',nonce:c.nonce}).catch(()=>{})}}});
 /* thử nối thẳng; chưa được thì vẫn chơi qua trung chuyển và thử lại vài lần */
 const direct=n=>{const again=ms=>setTimeout(()=>{if(g===gen&&n<4&&!cand&&!(won&&!won.relay))direct(n+1)},ms);
  lib().then(()=>{if(g!==gen||(won&&!won.relay))return;const old=N.peer;try{old&&old.destroy()}catch(e){}
   const peer=N.peer=new Peer({debug:0,config:ICE});peer.on('open',()=>{if(g===gen&&N.peer===peer&&!(won&&!won.relay))wire(peer.connect(PREFIX+N.code,{reliable:true}))});peer.on('error',()=>{});again([15000,30000,60000,120000,0][n])}).catch(()=>again(15000))};
 direct(0)}
/* xin lại trạng thái khi thấy thiếu tin */
function need(){const now=Date.now();if(now-needAt<700||!N.joined||N.lost)return;needAt=now;send(N.conn,{t:'need'})}
/* gửi thao tác; chủ phòng chưa báo nhận thì tự gửi lại */
function fire(o){if(N.hv>=2){if(pend){const{k,...q}=pend.o;if(JSON.stringify(q)===JSON.stringify(o))return}
  actK=Math.max(actK+1,Date.now());pend={o:{...o,k:actK},n:0};clearInterval(pendT);
  pendT=setInterval(()=>{if(!pend||pend.n++>=4||N.lost){if(pend&&!N.lost)toast('Mạng chậm, thao tác chưa tới chủ phòng. Bấm lại nhé.');pend=null;clearInterval(pendT);return}send(N.conn,pend.o)},1500);send(N.conn,pend.o)}
 else send(N.conn,o)}
function walkAnim(i,n){const id=++walkId;n=Math.max(0,Math.min(18,n));SFX.dice();setTimeout(()=>{if(id===walkId)SFX.thud()},880);let k=0;
 const step=()=>{if(id!==walkId||!S||!S.players[i]||k>=n)return;const p=S.players[i];if(p.fast)p.fpos=(p.fpos+1)%FT.length;else p.pos=(p.pos+1)%RAT.length;
  k++;updatePawns(true);SFX.step(k);setTimeout(step,190)};setTimeout(step,900)}
function play(x){(Array.isArray(x)?x:[]).slice(0,12).forEach(e=>{if(!Array.isArray(e))return;const n=e[0];if(typeof n==='string'&&Object.prototype.hasOwnProperty.call(SFX,n)&&!['toggle','muted'].includes(n)&&typeof SFX[n]==='function')SFX[n](...e.slice(1).map(Number))})}
function hang(){const p=N.peer,l=relay,c=N.conn;N.peer=null;relay=null;N.conn=null;try{c&&c.relay&&c.end()}catch(e){}try{l&&l.close()}catch(e){}try{p&&p.destroy()}catch(e){}}
async function clientMsg(c,m){
 if(m.t==='ping'){send(c,{t:'pong'});if(N.joined&&Number.isInteger(m.q)&&m.q!==lastQ)need();return}
 if(m.t==='hi'){const f=N.form;
  send(c,N.tok?{t:'join',tok:N.tok,v:VER}:{t:'join',v:VER,proof:await sha(m.nonce+':'+N.key),name:f.name,prof:f.prof,dream:f.dream});return}
 if(m.t==='denied'){store(SEAT_KEY,null);N.joined=false;close0();N.screen='join';return fail(clean(m.why,160)||'Không vào được phòng.')}
 if(m.t==='welcome'){clearTimeout(retryT);N.joined=true;N.lost=false;tries=0;N.hv=m.v|0;N.seat=m.seat|0;N.tok=String(m.tok);store(SEAT_KEY,{code:N.code,tok:N.tok,k:N.key});N.status='';N.err='';if(!S)N.screen='lobby';draw();return}
 if(!N.joined)return;
 if(m.t==='ok'){if(pend&&pend.o.k===m.k){pend=null;clearInterval(pendT)}}
 else if(m.t==='seat'){N.seat=m.seat|0;draw()}
 else if(m.t==='lobby'){N.seats=seatsIn(m.seats);draw()}
 else if(m.t==='state'){
  if(Number.isInteger(m.q)){if(m.e===hostEp&&m.q<lastQ)return;hostEp=m.e}
  let n;try{n=scrub(JSON.parse(m.s))}catch(e){return}
  if(!n||!Array.isArray(n.players)||!n.players.length)return;
  if(m.m&&m.m.html==null&&!(N.modal&&N.modal.rid===(m.m.rid|0))){need();return}
  n.players.forEach((p,i)=>{p.color=COLORS[i%COLORS.length]});if(Number.isInteger(m.q))lastQ=m.q;if(n.phase!=='moving')walkId++;
  N.seats=seatsIn(m.l);const old=S;n.sel=old&&old.cur===n.cur?old.sel:N.seat;
  if(!old){boardBuilt=false;lastRoll=-1}
  N.phase='game';N.screen=null;N.lost=false;S=n;
  N.modal=!m.m?null:m.m.html==null?N.modal:N.modal&&N.modal.src===m.m.html?{...N.modal,rid:m.m.rid|0}:{html:purify(String(m.m.html)),src:m.m.html,rid:m.m.rid|0};MR=N.modal?()=>N.modal.html:null;draw();play(m.x)}
 else if(m.t==='walk')walkAnim(m.i|0,m.n|0);
 else if(m.t==='sfx2')play(m.x)
 else if(m.t==='pos'){const p=S&&S.players[m.i|0];if(p){p.pos=m.pos|0;p.fpos=m.fpos|0;updatePawns(true)}}
 else if(m.t==='sfx'){if(typeof m.n==='string'&&Object.prototype.hasOwnProperty.call(SFX,m.n)&&!['toggle','muted'].includes(m.n)&&typeof SFX[m.n]==='function')SFX[m.n](...(Array.isArray(m.a)?m.a.map(Number):[]))}
 else if(m.t==='toast')toast(String(m.m).slice(0,200));
 else if(m.t==='tolobby'){S=null;MR=null;LM=null;N.modal=null;boardBuilt=false;N.phase='lobby';N.screen='lobby';draw()}
 else if(m.t==='closed'){store(SEAT_KEY,null);N.joined=false;close0();S=null;MR=null;LM=null;boardBuilt=false;N.screen='join';fail(clean(m.why,160)||'Phòng đã đóng.')}}
const seatsIn=a=>(Array.isArray(a)?a:[]).slice(0,MAX).map(s=>({name:clean(s.name),prof:okProf(s.prof),dream:okDream(s.dream),on:!!s.on,host:!!s.host}));
/* dữ liệu từ máy khác: bỏ ký tự có thể chèn mã */
function scrub(v,d=0){if(d>8)return null;if(typeof v==='string')return v.replace(/[<>"`]/g,'');if(Array.isArray(v))return v.map(x=>scrub(x,d+1));
 if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))if(k!=='__proto__')o[k.replace(/[<>"`]/g,'')]=scrub(v[k],d+1);return o}return v}
const TAGS=new Set('div span b i em small p h2 h3 h4 ol ul li table tr td th button input br svg g path rect circle ellipse text defs lineargradient stop'.split(' '));
function purify(html){const doc=new DOMParser().parseFromString('<body>'+html,'text/html');
 [...doc.body.querySelectorAll('*')].forEach(e=>{if(!TAGS.has(e.tagName.toLowerCase())){e.remove();return}
  [...e.attributes].forEach(a=>{const k=a.name.toLowerCase(),v=a.value;
   if(k==='onclick'){if(!/^(MA\(\d+\)|nopeDeal\(\d+\)|setQty\('[a-z0-9]+',\d+\))$/.test(v))e.removeAttribute(a.name)}
   else if(k==='oninput'){if(v!=='qtyCalc(this)')e.removeAttribute(a.name)}
   else if(k.startsWith('on')||k==='href'||k==='src'||k==='xlink:href'||k==='formaction'||(k==='style'&&/url\(|expression|@import/i.test(v)))e.removeAttribute(a.name)})});
 return doc.body.innerHTML}

/* ===================== DÙNG CHUNG ===================== */
N.cmd=(c,o)=>{if(N.role!=='client'||!N.live())return false;if(N.lost)toast('Đang mất kết nối với chủ phòng.');else fire({t:'cmd',c,...o});return true};
N.act=n=>{const i={};document.querySelectorAll('#modalBox input[id]').forEach(e=>{i[e.id]=e.value});
 if(N.lost)toast('Đang mất kết nối với chủ phòng.');else fire({t:'act',rid:N.modal?N.modal.rid:-1,n,inputs:i})};
/* khoá nút không thuộc về mình; trả về số nút mình được bấm */
N.perm=box=>{let n=0;box.querySelectorAll('button[onclick^="nopeDeal("]').forEach(b=>{if(+b.getAttribute('onclick').slice(9,-1)===N.seat)n++;else{b.disabled=true;b.classList.add('nope')}});
 box.querySelectorAll('button[onclick^="MA("]').forEach(b=>{const s=b.getAttribute('data-seat');
  if(s==null?N.seat===S.cur:+s===N.seat)n++;else{b.disabled=true;b.classList.add('nope')}});
 if(N.seat!==S.cur)box.querySelectorAll('.qbtns button,input.qty,#tfee').forEach(e=>{e.disabled=true});
 return n};
N.peekOn=k=>{N.peek=k;render()};
function bar(title,key){let b=$$('#netbar');if(!b){b=document.createElement('div');b.id='netbar';document.body.appendChild(b)}
 if(N.live()&&N.role==='client'&&N.lost)b.innerHTML='<span>Mất kết nối với chủ phòng, đang thử nối lại…</span>';
 else if(title)b.innerHTML=`<span>${esc(title)}</span>`+(key?`<button class="btn xs" onclick="NET.peekOn('${key}')">Xem thẻ</button>`:'');
 else b.innerHTML='';
 b.classList.toggle('show',!!b.innerHTML)}
N.bar=bar;
N.gate=box=>{ // quyết định có bật hộp thẻ cho người này không
 if(!N.live()||LM)return true;const n=N.perm(box);const t=(box.querySelector('.mhead h2')||{}).textContent||'thẻ';const key='k'+S.turn+'_'+S.cur+'_'+S.roll;
  if(n){bar();return true}
  if(S.phase==='over'){if(N.peek==='over-hide'){bar('Ván đã kết thúc','over');return false}
   bar();const d=document.createElement('div');d.className='btns';d.innerHTML='<button class="btn ghost" onclick="NET.peekOn(\'over-hide\')">Thu nhỏ để xem bàn cờ</button>';box.appendChild(d);return true}
 if(N.peek===key){bar();const d=document.createElement('div');d.className='btns';d.innerHTML='<button class="btn ghost" onclick="NET.peekOn(\'\')">Thu nhỏ</button>';box.appendChild(d);return true}
 const off=N.isOff(S.cur);bar(`${cur().name}${off?' (mất kết nối)':''} đang xem: ${t}`,key);return false};
function close0(){gen++;clearTimeout(retryT);hang();conns=[];N.role='off';N.phase='off';N.screen=null;N.modal=null;N.lost=false;N.joined=false;N.status='';lastQ=-1;castRid=-1;pend=null;clearInterval(pendT);walkId++;N.hv=0;bar()}
N.leave=()=>{if(N.role==='host'){bcast({t:'closed',why:'Chủ phòng đã đóng phòng.'});store(ROOM_KEY,null)}
 else if(N.role==='client'){send(N.conn,{t:'leave'});store(SEAT_KEY,null)}
 const p=N.peer,l=relay;N.peer=null;relay=null;N.conn=null;setTimeout(()=>{try{p&&p.destroy()}catch(e){}try{l&&l.close()}catch(e){}},500);
 S=null;MR=null;LM=null;boardBuilt=false;close0();render()};
/* nút "Ván mới": chủ phòng đưa mọi người về phòng chờ, khách thì rời phòng */
N.reset=()=>{if(N.role==='off')return false;if(N.role==='host')toLobby();else N.leave();return true};
setInterval(()=>{const now=Date.now();
 if(N.role==='host'){conns.slice().forEach(c=>{if(now-c.meta.last>DEAD_MS){try{c.close()}catch(e){}drop(c)}});
  const o=N.live()?{t:'ping',q:seq}:{t:'ping'};bcast(o);conns.forEach(c=>{if(c.meta.seat==null)send(c,{t:'ping'})})}
 else if(N.role==='client'&&N.joined&&!N.lost&&lastHost&&now-lastHost>DEAD_MS){N.lost=true;bar();dial()}},4000);
/* quay lại trang sau khi khoá màn hình hay đổi ứng dụng: nối lại ngay, không chờ 20 giây */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&N.role==='client'&&N.joined){if(N.lost||Date.now()-lastHost>7000)dial();else need()}});
window.addEventListener('beforeunload',e=>{if(N.role==='host'&&N.live()&&S&&S.phase!=='over'){e.preventDefault();e.returnValue=''}});

/* ===================== GIAO DIỆN PHÒNG ===================== */
const link=()=>location.href.split(/[?#]/)[0]+'?phong='+N.code;
function readForm(){const f=N.form,v=id=>{const e=$$('#'+id);return e?e.value:null};
 const nm=v('nf_name');if(nm!=null)f.name=clean(nm);const c=v('nf_code');if(c!=null)f.code=c.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
 const p=v('nf_pw');if(p!=null)f.pw=p;const a=v('nf_prof');if(a!=null)f.prof=okProf(a);const d=v('nf_dream');if(d!=null)f.dream=okDream(d);return f}
const selProf=(v,id,ch='')=>`<select id="${id}" aria-label="Nghề" ${ch}><option value="rand">Nghề ngẫu nhiên</option>${PROFS.map(p=>`<option value="${p.id}" ${v===p.id?'selected':''}>${p.name}</option>`).join('')}</select>`;
const selDream=(v,id,ch='')=>`<select id="${id}" aria-label="Giấc mơ" ${ch}><option value="rand">Giấc mơ ngẫu nhiên</option>${DREAMS.map(d=>`<option value="${d}" ${String(d)===String(v)?'selected':''}>${FT[d].n}</option>`).join('')}</select>`;
N.go=s=>{readForm();N.err='';N.screen=s;render()};
N.create=()=>create();N.joinNow=()=>join();N.resume=()=>resumeRoom();N.rejoin=()=>{const s=load(SEAT_KEY);if(s&&s.k)join(s)};
N.forget=()=>{store(SEAT_KEY,null);render()};N.forgetRoom=()=>{store(ROOM_KEY,null);render()};
N.start=()=>startOnline();N.kick=i=>kick(i);
N.prefs=()=>{const a=$$('#nl_prof'),d=$$('#nl_dream');if(!a||!d)return;N.form.prof=okProf(a.value);N.form.dream=okDream(d.value);
 if(N.role==='host'){N.seats[0].prof=N.form.prof;N.seats[0].dream=N.form.dream;lobbyOut();persist();render()}else send(N.conn,{t:'prefs',prof:N.form.prof,dream:N.form.dream})};
N.copy=async()=>{try{await navigator.clipboard.writeText(link());N.copied=true}catch(e){N.copied=false}const b=$$('#nl_copy');if(b)b.textContent=N.copied?'Đã chép link':'Không chép được, hãy chép tay'};
N.card=()=>{let r=load(ROOM_KEY),s=load(SEAT_KEY);if(r&&r.v!==2)r=null;if(s&&!/^[a-f0-9]{64}$/.test(s.k||''))s=null;
 return `<div class="card netcard"><h4>Chơi online</h4><p class="muted" style="margin:0 0 8px">Mỗi người một máy. Chủ phòng tạo phòng có mật khẩu riêng rồi gửi mã cho bạn bè.</p>
 ${r?`<div class="row"><span>Phòng <b>${clean(r.code,6)}</b> của bạn${r.S?' đang chơi dở':' chưa đóng'}</span><span><button class="btn sm" onclick="NET.resume()">Mở lại phòng</button> <button class="btn sm ghost" onclick="NET.forgetRoom()">Bỏ</button></span></div>`:''}
 ${s?`<div class="row"><span>Bạn từng ở phòng <b>${clean(s.code,6)}</b></span><span><button class="btn sm" onclick="NET.rejoin()">Vào lại</button> <button class="btn sm ghost" onclick="NET.forget()">Bỏ</button></span></div>`:''}
 <div class="btns"><button class="btn" onclick="NET.go('create')">Tạo phòng</button><button class="btn ghost" onclick="NET.go('join')">Vào phòng</button></div></div>`};
N.html=()=>{const f=N.form,err=N.err?`<p class="neterr" role="alert">${esc(N.err)}</p>`:'';
 const wrap=b=>`<div class="setup netsetup"><div class="hero"><div><h1>Thoát Vòng Lương</h1></div></div>${b}</div>`;
 if(N.screen==='wait')return wrap(`<div class="card"><h4>Chơi online</h4><p>${esc(N.status||'Đang kết nối…')}</p><div class="btns"><button class="btn ghost" onclick="NET.leaveWait()">Huỷ</button></div></div>`);
 if(N.screen==='create'||N.screen==='join'){const c=N.screen==='create';
  return wrap(`<div class="card"><h4>${c?'Tạo phòng':'Vào phòng'}</h4>${err}<div class="netform">
  ${c?'':`<label>Mã phòng<input id="nf_code" value="${esc(f.code)}" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="6 ký tự"></label>`}
  <label>Tên của bạn<input id="nf_name" value="${esc(f.name)}" maxlength="16" autocomplete="nickname"></label>
  <label>Mật khẩu phòng<input id="nf_pw" type="password" value="${esc(f.pw)}" maxlength="40" autocomplete="off" placeholder="${c?'ít nhất 6 ký tự':'hỏi chủ phòng'}"></label>
  <label>Nghề${selProf(f.prof,'nf_prof')}</label><label>Giấc mơ${selDream(f.dream,'nf_dream')}</label></div>
  ${c?'<p class="muted">Đặt mật khẩu riêng cho phòng, đừng dùng mật khẩu bạn đang dùng ở nơi khác.</p>':''}
  <div class="btns"><button class="btn" onclick="${c?'NET.create()':'NET.joinNow()'}">${c?'Tạo phòng':'Vào phòng'}</button><button class="btn ghost" onclick="NET.go(null)">Quay lại</button></div></div>`)}
 const host=N.role==='host',me=N.seats[N.seat]||{};
 return wrap(`<div class="card"><h4>Phòng chờ</h4>${err}<div class="roomcode"><span>Mã phòng</span><b>${esc(N.code)}</b></div>
  <div class="btns" style="margin-top:6px"><button class="btn sm ghost" id="nl_copy" onclick="NET.copy()">Chép link mời</button></div>
  <p class="muted" style="word-break:break-all">${esc(link())}<br>Link không chứa mật khẩu. Gửi mật khẩu riêng cho người chơi.</p></div>
 <div class="card"><h4>Người chơi (${N.seats.length}/6)</h4>${N.seats.map((s,i)=>`<div class="row netseat"><span>${pawnSVG(COLORS[i],i+1)}<b>${esc(s.name)}</b>${i===N.seat?' <em>bạn</em>':''}${i===0?' <em>chủ phòng</em>':''}</span><span class="muted">${s.prof==='rand'?'Nghề ngẫu nhiên':esc((PROFS.find(p=>p.id===s.prof)||{}).name)}${host&&i?` <button class="btn xs ghost" onclick="NET.kick(${i})">Mời ra</button>`:''}</span></div>`).join('')}
  <div class="netform" style="margin-top:10px"><label>Nghề của bạn${selProf(me.prof,'nl_prof','onchange="NET.prefs()"')}</label><label>Giấc mơ của bạn${selDream(me.dream,'nl_dream','onchange="NET.prefs()"')}</label></div>
  ${host?coopOption():''}
 <div class="btns">${host?`<button class="btn" ${N.seats.length<2?'disabled':''} onclick="NET.start()">Bắt đầu ván</button>`:'<span class="muted" style="align-self:center">Đang chờ chủ phòng bắt đầu…</span>'}<button class="btn ghost" onclick="NET.leave()">${host?'Đóng phòng':'Rời phòng'}</button></div>
  ${host?`<p class="muted">${N.seats.length<2?'Cần ít nhất 2 người để bắt đầu. ':''}Ván chạy trên máy bạn: giữ trang này mở và đừng khoá màn hình trong lúc chơi.</p>`:''}</div>`)};
N.leaveWait=()=>{const c=N.role==='client';N.leave();N.screen=c?'join':null;render()};
/* bảng "Phòng" trong lúc chơi */
N.mRoom=()=>{const host=N.role==='host';
 return `${head('globe','Phòng '+esc(N.code),'info','Chơi online')}<div class="box">${N.seats.map((s,i)=>`<div class="row"><span>${dot({color:COLORS[i]})} <b>${esc(s.name)}</b>${i===N.seat?' (bạn)':''}${i===0?' · chủ phòng':''}<br><small class="${s.on?'pos':'neg'}">${s.on?'đang kết nối':'mất kết nối'}</small></span>${host&&i&&!s.on&&!S.players[i].out?`<button class="btn sm warn" onclick="NET.kick(${i})">Loại khỏi ván</button>`:''}</div>`).join('')}</div>
 <p class="muted">${host?'Người rớt mạng có thể vào lại bằng mã phòng, mật khẩu và đúng tên cũ. Nếu chờ lâu, bạn có thể loại họ để ván đi tiếp.':'Nếu rớt mạng, mở lại trang và bấm "Vào lại".'}</p>
 <div class="btns"><button class="btn" onclick="closeLM()">Đóng</button><button class="btn ghost" onclick="NET.copy()" id="nl_copy">Chép link mời</button><button class="btn warn" onclick="NET.leave()">${host?'Đóng phòng':'Rời phòng'}</button></div>`};
N.openRoom=()=>{LM=N.mRoom;render()};
const q=new URLSearchParams(location.search).get('phong');
if(q&&/^[A-Za-z0-9]{6}$/.test(q)){N.form.code=q.toUpperCase();const s=load(SEAT_KEY),h=load(ROOM_KEY);
 /* mở lại link mời của phòng đang chơi: tự vào lại; chủ phòng thì về màn đầu để mở lại phòng */
 if(h&&h.code===N.form.code){}else{N.screen='join';if(s&&s.code===N.form.code&&/^[a-f0-9]{64}$/.test(s.k||''))document.addEventListener('DOMContentLoaded',()=>N.rejoin())}}
})();
