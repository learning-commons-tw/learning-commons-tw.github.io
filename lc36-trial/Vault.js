"use strict";
// Private synthetic only. One student credential per browser profile. Same-origin JS, browser
// account/device access, XSS, storage deletion and backup are NOT protected secure hardware.
const LC28_VAULT=(()=>{
 const dbName="lc36-local-synthetic-vault",version=1;
 let dbPromise,connection;
 function forgetDB(db){if(connection===db){dbPromise=null;connection=null;}try{db.close()}catch(_){}}
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||new Error("IndexedDB request failed"));});
 function db(){
   if(!globalThis.indexedDB)return Promise.reject(Error("此瀏覽器沒有 IndexedDB，不能安全續用本試驗。"));
   if(!dbPromise){dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,version);
     r.onupgradeneeded=()=>{r.result.createObjectStore("credentials",{keyPath:"ep"});r.result.createObjectStore("outbox",{keyPath:"key"}).createIndex("scope","scope");};
     r.onsuccess=()=>{const x=r.result;connection=x;x.onversionchange=()=>forgetDB(x);x.onclose=()=>forgetDB(x);resolve(x);};r.onerror=()=>{dbPromise=null;reject(r.error||Error("IndexedDB 無法使用"));};r.onblocked=()=>{dbPromise=null;reject(Error("IndexedDB 被其他分頁阻擋"));};});}
   return dbPromise;
 }
 async function trans(name,mode,body){
   let x=await db(),tx;
   try{tx=x.transaction(name,mode);}catch(e){if(e.name!=="InvalidStateError")throw e;forgetDB(x);x=await db();try{tx=x.transaction(name,mode);}catch(_){throw Error("本機裝置資料暫不可用，請重新讀取，原待件保留。");}}
   const store=tx.objectStore(name);
   const completion=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error("儲存交易已中止"));tx.onerror=()=>reject(tx.error||Error("儲存交易失敗"));});
   // Register completion before executing any operations. No network awaits inside transaction.
   try{const result=await body(store);await completion;return result;}
   catch(e){try{tx.abort();}catch(_){}try{await completion;}catch(_){}throw e;}
 }
 const isHex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
 const exact=(x,keys)=>x&&typeof x==="object"&&Object.keys(x).sort().join(",")===keys.slice().sort().join(",");
 const student=x=>isHex(x,32);
 function credential(c){
   if(!c||typeof c.ep!=="string"||!isHex(c.family,32)||c.epoch!==1||!student(c.student)||!isHex(c.device,32)||!isHex(c.cap,64))throw Error("本機配對資料損壞；不覆寫，請檢查。");
   if(c.state==="pending"){
     if(!exact(c,["ep","family","epoch","student","device","cap","state","ticketHash","createdAt"])||!isHex(c.ticketHash,64)||!Number.isFinite(c.createdAt))throw Error("本機待配對資料損壞；不覆寫。");
   }else if(c.state==="active"){
     if(!exact(c,["ep","family","epoch","student","device","cap","state","enrollmentReceipt","until"])||!student(c.student)||!isHex(c.enrollmentReceipt,64)||!Number.isFinite(c.until))throw Error("本機配對確認資料損壞；不覆寫。");
   }else throw Error("本機配對狀態未知；不覆寫。");
   return c;
 }
 function listCredentials(){return trans("credentials","readonly",async s=>(await req(s.getAll())).map(credential));}
 function reserve(proposed){
   credential(proposed);if(proposed.state!=="pending")throw Error("須先保留待配對裝置");
   return trans("credentials","readwrite",async s=>{
     const all=(await req(s.getAll())).map(credential);
     if(all.length){
       if(all.length===1&&all[0].ep===proposed.ep&&all[0].state==="pending"&&all[0].ticketHash===proposed.ticketHash&&all[0].family===proposed.family&&all[0].epoch===proposed.epoch&&all[0].student===proposed.student)return all[0];
       throw Error("此瀏覽器已有裝置配對／待配對；先續用或明確解除，不能自動切換學生。");
     }
     await req(s.add(proposed));return proposed;
   });
 }
 function confirm(expected,view){
   credential(expected);
   return trans("credentials","readwrite",async s=>{
     const c=credential(await req(s.get(expected.ep)));
     if(c.device!==expected.device||c.cap!==expected.cap||c.family!==expected.family||c.epoch!==expected.epoch||c.student!==expected.student||view.device!==c.device||view.family!==c.family||view.epoch!==c.epoch||view.student!==c.student||!isHex(view.enrollmentReceipt,64)||!Number.isFinite(view.until))throw Error("配對資料或收件回覆不一致。");
     if(c.state==="active"&&(c.student!==view.student||c.enrollmentReceipt!==view.enrollmentReceipt||c.until!==view.until))throw Error("已配對裝置身分或期限變更，停止顯示。");
     const active={ep:c.ep,family:c.family,epoch:c.epoch,student:c.student,device:c.device,cap:c.cap,state:"active",enrollmentReceipt:view.enrollmentReceipt,until:view.until};
     await req(s.put(active));return active;
   });
 }
 function forget(expected){
   credential(expected);
   return trans("credentials","readwrite",async s=>{
     const c=await req(s.get(expected.ep));if(!c)return false;credential(c);
     // A concurrent tab cannot erase a different enrollment record.
     if(c.device!==expected.device||c.cap!==expected.cap||c.family!==expected.family||c.epoch!==expected.epoch||c.student!==expected.student)throw Error("其他分頁已變更本機裝置，不自動解除。");
     await req(s.delete(expected.ep));return true;
   });
 }
 function scope(c){credential(c);return JSON.stringify([c.ep,c.family,c.epoch,c.student,c.device]);}
 const key=(sc,a)=>{if(!isHex(a,32))throw Error("指派識別無效");return sc+":"+a;};
 function pending(x,sc,a,device){
   if(!exact(x,["key","scope","assignment","op","answer"])||x.key!==key(sc,a)||x.scope!==sc||x.assignment!==a||!isHex(x.op,64)||!x.op.startsWith(device)||typeof x.answer!=="string"||!x.answer.trim()||x.answer.length>2000)throw Error("本機待件損壞，保留原始資料。");
   return {assignment:x.assignment,op:x.op,answer:x.answer};
 }
 function readPending(c,a){const sc=scope(c),device=c.device;return trans("outbox","readonly",async s=>{const x=await req(s.get(key(sc,a)));return x?pending(x,sc,a,device):null;});}
 function putPending(c,v){const sc=scope(c),device=c.device,a=v.assignment,k=key(sc,a),record={key:k,scope:sc,assignment:a,op:v.op,answer:v.answer};pending(record,sc,a,device);
   return trans("outbox","readwrite",async s=>{const old=await req(s.get(k));if(old){const p=pending(old,sc,a,device);if(p.answer!==v.answer)throw Error("本機已有不同待送原答，不覆寫。");return p;}await req(s.add(record));return {assignment:a,op:v.op,answer:v.answer};});
 }
 function removePending(c,v){const sc=scope(c),device=c.device,k=key(sc,v.assignment);
   return trans("outbox","readwrite",async s=>{const old=await req(s.get(k));if(!old)return false;const p=pending(old,sc,v.assignment,device);if(p.op!==v.op||p.answer!==v.answer)throw Error("待件已變更，不刪除。");await req(s.delete(k));return true;});
 }
 function listOwnPending(c){const sc=scope(c),device=c.device;
   return trans("outbox","readonly",async s=>(await req(s.index("scope").getAll(sc))).map(x=>pending(x,sc,x.assignment,device)));
 }
 async function verifyCurrent(c){
   credential(c);const records=await listCredentials();
   if(records.length!==1)throw Error("本機配對已變更，舊畫面不能操作。");
   const x=records[0];
   if(x.ep!==c.ep||x.family!==c.family||x.epoch!==c.epoch||x.student!==c.student||x.device!==c.device||x.cap!==c.cap||x.state!==c.state)throw Error("本機配對已變更，舊畫面不能操作。");
   return x;
 }
 return {listCredentials,reserve,confirm,forget,readPending,putPending,removePending,listOwnPending,verifyCurrent};
})();
