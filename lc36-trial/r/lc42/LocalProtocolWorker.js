"use strict";
// Separate local synthetic-only adapter: exact LC35 journal protocol, actual IndexedDB transactions.
// No HTTP, no Google access, no access to production database or secret.
importScripts("sha256.min.js","Protocol.js");
const MARK="lc36-local-synthetic/1",STORE="journal",KEY="one-family",dbName="lc36-local-protocol-synthetic";
const OWN="https://lc36-local.invalid/macros/s/LOCAL_SYNTH_OWNER_000000000/exec", STUD="https://lc36-local.invalid/macros/s/LOCAL_SYNTH_STUDENT_0000000/exec";
const rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");
const hash=s=>sha256(s);
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
let opening,connection;
const updates=typeof BroadcastChannel==="function"?new BroadcastChannel("lc36-local-updates"):null;
function forget(db){if(connection===db){connection=null;opening=null;}try{db.close()}catch(_){}}
function open(){
 if(!opening)opening=new Promise((ok,no)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>{const db=r.result;connection=db;db.onclose=()=>forget(db);db.onversionchange=()=>forget(db);ok(db);};r.onerror=()=>{opening=null;no(r.error);};r.onblocked=()=>{opening=null;no(Error("試用資料庫被其他分頁阻擋"));};});
 return opening;
}
const context=r=>({family:r.family,epoch:1,owner_url:OWN,student_url:STUD});
const init=()=>({schema:MARK,family:rnd(16),secret:rnd(32),until:4102444800000,rows:[]}); // Local demo only, not product or server TTL.
const actions=["owner_read","ticket","cancel_ticket","revoke","assign","assign_followup","observe","observe31","observe35","roster_add","roster_rename","roster_archive","approve_device","grade_set"];
async function transact(message){
 let db=await open(),tx;
 // Only reopen if transaction creation itself throws InvalidStateError, before any operation.
 // Never replay a transaction after append/commit has become uncertain.
 try{tx=db.transaction(STORE,"readwrite");}catch(e){if(e.name!=="InvalidStateError")throw e;forget(db);db=await open();try{tx=db.transaction(STORE,"readwrite");}catch(_){throw Error("本機資料庫連線暫不可用，請重新讀取；未開始新交易。");}}
 const store=tx.objectStore(STORE);
 const done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error||Error("交易中止"));tx.onerror=()=>no(tx.error||Error("交易失敗"));});
 // All protocol mutations synchronous inside transaction after get. Send response ONLY after commit.
 try{
  const old=await req(store.get(KEY)),r=old??init();if(r.schema!==MARK||!lc28Hex_(r.family,32)||!lc28Hex_(r.secret,64)||!Array.isArray(r.rows)||r.until!==4102444800000)throw Error("試用來源損壞，不覆寫");
  const cfg={tag:r.family,epoch:1,adminHash:hash(r.secret),until:r.until,revoked:false};
  // Re-read exact journal every request; reject corrupt stored record (including context calls).
  lc28Replay_(r.rows,hash,cfg);let rows=r.rows,reply;
  if(message.kind==="context")reply=context(r);
  else{
   const q=JSON.parse(message.raw);
   if(message.kind==="owner"){
    if(!q||!actions.includes(q.action)||!lc28Exact_(q,["v","rid","family","epoch","action",...LC28_ACTIONS[q.action]])||JSON.stringify(q)!==message.raw)throw Error("家長請求格式不符");
    const {v,rid,family,epoch,action,...fields}=q;
    reply=lc28Handle_(JSON.stringify({v,rid,cap:r.secret,family,epoch,action,...fields}),{config:()=>cfg,now:()=>Date.now(),hash,rows:()=>rows,takeRequest:()=>true,append:row=>{rows=rows.concat([row]);}});
    if(reply.code==="OK"&&action==="owner_read"){reply.data.connection={...context(r),role:"owner",status:"verified"};reply.data.pilot={phase:rows.length>=80?"ROW_CAP":"ACTIVE",remainingRows:80-rows.length};}
   }else if(message.kind==="student"){
    if(message.endpoint!==STUD||!["enroll","pair_status","student_read","submit"].includes(q?.action))throw Error("非本機學生入口，未發送任何資料");
    if(hash(q.cap)===cfg.adminHash)throw Error("試用學生入口不接受家長權限");
    reply=lc28Handle_(message.raw,{config:()=>cfg,now:()=>Date.now(),hash,rows:()=>rows,takeRequest:()=>true,append:row=>{rows=rows.concat([row]);}});
   }else throw Error("未知試用操作");
   if(rows!==r.rows&&!["OK","ACCEPTED"].includes(reply.code))throw Error("試用交易結果不明，拒絕寫入");
  }
  if(!old||rows!==r.rows){lc28Replay_(rows,hash,cfg);await req(store.put({...r,rows},KEY));}
  await done;if(rows!==r.rows&&message.kind==="student")updates?.postMessage({family:r.family,rows:rows.length});return reply;
 }catch(e){try{tx.abort()}catch(_){}try{await done}catch(_){}throw e;}
}
self.onmessage=async e=>{const m=e.data;try{const data=await transact(m);self.postMessage({id:m.id,data});}catch(err){self.postMessage({id:m.id,error:err.message||"試用交易失敗"});}};
