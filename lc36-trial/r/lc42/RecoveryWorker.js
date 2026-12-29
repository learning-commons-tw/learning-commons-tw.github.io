"use strict";
// Local synthetic-only recovery. No initialization, no write transaction, no open new ledger.
importScripts("sha256.min.js","Protocol.js");
const DB="lc36-local-protocol-synthetic", STORE="journal", key="one-family";
const OWN="https://lc36-local.invalid/macros/s/LOCAL_SYNTH_OWNER_000000000/exec",STUD="https://lc36-local.invalid/macros/s/LOCAL_SYNTH_STUDENT_0000000/exec";
function readLedger(){return new Promise((ok,no)=>{
 const r=indexedDB.open(DB,1);
 r.onupgradeneeded=()=>{r.transaction.abort();};
 r.onerror=()=>no(Error("沒有可讀取的既有合成資料，未建立新家庭"));
 r.onblocked=()=>no(Error("資料庫暫時被其他分頁阻擋"));
 r.onsuccess=()=>{const db=r.result;try{const tx=db.transaction(STORE,"readonly"),q=tx.objectStore(STORE).get(key);let value;q.onsuccess=()=>{value=q.result;};tx.oncomplete=()=>{db.close();ok(value);};tx.onabort=tx.onerror=()=>{db.close();no(Error("唯讀交易未完成"));};}catch(_){db.close();no(Error("既有資料無法讀取"));}};
});}
async function recover(){
 const r=await readLedger(),hash=s=>sha256(s);
 if(!r||r.schema!=="lc36-local-synthetic/1"||!lc28Hex_(r.family,32)||!lc28Hex_(r.secret,64)||!Array.isArray(r.rows)||r.until!==4102444800000)throw Error("既有資料未核對，拒絕讀取");
 const cfg={tag:r.family,epoch:1,adminHash:hash(r.secret),until:r.until,revoked:false};
 lc28Replay_(r.rows,hash,cfg);
 const c={family:r.family,epoch:1,owner_url:OWN,student_url:STUD},rid=crypto.randomUUID().replace(/-/g,"");
 const out=lc28Handle_(JSON.stringify({v:3,rid,cap:r.secret,family:r.family,epoch:1,action:"owner_read"}),{config:()=>cfg,now:()=>Date.now(),hash,rows:()=>r.rows,takeRequest:()=>true,append:()=>{throw Error("Recovery refuses append");}});
 if(out.code!=="OK")throw Error("既有資料未核對");
 out.data.connection={...c,role:"owner",status:"verified"};out.data.pilot={phase:"READ_ONLY",remainingRows:0};return {context:c,data:out.data};
}
self.onmessage=async e=>{try{if(e.data!=="read")throw Error("復原頁僅允許唯讀");self.postMessage({ok:true,...await recover()});}catch(err){self.postMessage({ok:false,error:err.message});}};
