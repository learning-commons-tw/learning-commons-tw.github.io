"use strict";
// Private synthetic only. Multiple individually approved same-family seats per browser profile. Same-origin JS, browser
// account/device access, XSS, storage deletion and backup are NOT protected secure hardware.
const LC28_VAULT=(()=>{
 const dbName="lc36-local-synthetic-vault",version=2;
 let dbPromise,connection;
 function forgetDB(db){if(connection===db){dbPromise=null;connection=null;}try{db.close()}catch(_){}}
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||new Error("IndexedDB request failed"));});
 function db(){
   if(!globalThis.indexedDB)return Promise.reject(Error("此瀏覽器沒有 IndexedDB，不能安全續用本試驗。"));
   if(!dbPromise){dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,version);
     r.onupgradeneeded=e=>{const d=r.result,t=r.transaction;
       if(e.oldVersion===0){d.createObjectStore("credentials",{keyPath:"ep"});d.createObjectStore("outbox",{keyPath:"key"}).createIndex("scope","scope");}
       const seats=d.createObjectStore("seats",{keyPath:"key"}),session=d.createObjectStore("session",{keyPath:"id"});d.createObjectStore("drafts",{keyPath:"key"});
       const old=t.objectStore("credentials").getAll();old.onsuccess=()=>{try{if(old.result.length>1)throw Error("舊配對狀態不唯一");for(const original of old.result){const c=credential(original);seats.add({key:seatKey(c),credential:c,label:null});session.add({id:"current",key:seatKey(c),lease:newLease()});}}catch(_){t.abort();}};};

     r.onsuccess=()=>{const x=r.result;connection=x;x.onversionchange=()=>forgetDB(x);x.onclose=()=>forgetDB(x);resolve(x);};r.onerror=()=>{dbPromise=null;reject(r.error||Error("IndexedDB 無法使用"));};r.onblocked=()=>{dbPromise=null;reject(Error("IndexedDB 被其他分頁阻擋"));};});}
   return dbPromise;
 }
 async function trans(name,mode,body){
   let x=await db(),tx;
   try{tx=x.transaction(name,mode);}catch(e){if(e.name!=="InvalidStateError")throw e;forgetDB(x);x=await db();try{tx=x.transaction(name,mode);}catch(_){throw Error("本機裝置資料暫不可用，請重新讀取，原待件保留。");}}
   const store=Array.isArray(name)?Object.fromEntries(name.map(n=>[n,tx.objectStore(n)])):tx.objectStore(name);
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
 const seatKey=c=>JSON.stringify([c.ep,c.family,c.epoch,c.student]);
 const newLease=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
 function seat(x){if(!exact(x,["key","credential","label"])||x.key!==seatKey(credential(x.credential))||!(x.label===null||typeof x.label==="string"&&x.label.trim()&&x.label.length<=32))throw Error("本機學生席位損壞，保留原資料");return x;}
 const sameCred=(a,b)=>["ep","family","epoch","student","device","cap","state"].every(k=>a[k]===b[k]);
 function checkedSeats(rows){const all=rows.map(seat);if(all.length>16||all.some(x=>x.credential.family!==all[0].credential.family||x.credential.epoch!==all[0].credential.epoch||x.credential.ep!==all[0].credential.ep))throw Error("本機席位家庭範圍不一致");return all;}
 function listSeats(){return trans(["seats","drafts"],"readonly",async stores=>{const seats=checkedSeats(await req(stores.seats.getAll())),drafts=await req(stores.drafts.getAll());return seats.map(x=>({key:x.key,student:x.credential.student,state:x.credential.state,label:x.label,hasDraft:drafts.some(d=>d.scope===scope(x.credential)&&typeof d.answer==="string"&&d.answer.length>0)}));});}
 function listCredentials(){return trans("seats","readonly",async s=>checkedSeats(await req(s.getAll())).map(x=>x.credential));}
 async function checked(stores,c,lease){
   credential(c);if(!isHex(lease,32))throw Error("尚未確認目前使用者");
   const selection=await req(stores.session.get("current")),x=await req(stores.seats.get(seatKey(c)));
   if(!selection||selection.key!==seatKey(c)||selection.lease!==lease||!x||!sameCred(seat(x).credential,c))throw Error("已切換學生或席位，舊畫面不能操作。");
   return x;
 }
 async function activate(stores,x){const lease=newLease();await req(stores.session.put({id:"current",key:x.key,lease}));return {credential:x.credential,lease};}
 function current(){return trans(["seats","session"],"readonly",async stores=>{const s=await req(stores.session.get("current"));if(!s)return null;const x=await req(stores.seats.get(s.key));if(!x||!isHex(s.lease,32))throw Error("目前學生選擇不符");return {credential:seat(x).credential,lease:s.lease};});}
 function select(k){return trans(["seats","session"],"readwrite",async stores=>{const x=checkedSeats(await req(stores.seats.getAll())).find(v=>v.key===k);if(!x)throw Error("學生席位不存在");return activate(stores,x);});}
 function reserve(proposed,label){
   credential(proposed);if(proposed.state!=="pending"||typeof label!=="string"||!label.trim()||label.length>32)throw Error("須先核對待配對學生");
   return trans(["seats","session"],"readwrite",async stores=>{
     const all=checkedSeats(await req(stores.seats.getAll()));if(all.some(x=>x.credential.family!==proposed.family||x.credential.epoch!==proposed.epoch||x.credential.ep!==proposed.ep))throw Error("共用設備僅接受同家庭、同世代邀請");
     const k=seatKey(proposed),old=all.find(x=>x.key===k);
     if(old){if(old.credential.state==="pending"&&old.credential.ticketHash===proposed.ticketHash)return activate(stores,old);throw Error("這位學生已有席位，請直接選人；不覆寫原配對");}
     if(all.length>=16)throw Error("此裝置已達共用席位上限");
     const x={key:k,credential:proposed,label};await req(stores.seats.add(x));return activate(stores,x);
   });
 }
 function confirm(expected,view,lease){
   credential(expected);
   return trans(["seats","session"],"readwrite",async stores=>{
     const x=await checked(stores,expected,lease),c=x.credential;
     if(view.device!==c.device||view.family!==c.family||view.epoch!==c.epoch||view.student!==c.student||!isHex(view.enrollmentReceipt,64)||!Number.isFinite(view.until)||typeof view.studentName!=="string"||!view.studentName.trim()||view.studentName.length>32)throw Error("配對資料或收件回覆不一致。");
     if(c.state==="active"&&(c.enrollmentReceipt!==view.enrollmentReceipt||c.until!==view.until))throw Error("已配對裝置身分或期限變更，停止顯示。");
     const active={ep:c.ep,family:c.family,epoch:c.epoch,student:c.student,device:c.device,cap:c.cap,state:"active",enrollmentReceipt:view.enrollmentReceipt,until:view.until};
     await req(stores.seats.put({key:x.key,credential:active,label:view.studentName}));return active;
   });
 }
 function deselect(expected,lease){return trans(["seats","session"],"readwrite",async stores=>{await checked(stores,expected,lease);await req(stores.session.delete("current"));return true;});}
 function forget(expected,lease){
   credential(expected);return trans(["seats","session"],"readwrite",async stores=>{
     const x=await checked(stores,expected,lease);await req(stores.seats.delete(x.key));await req(stores.session.delete("current"));return true;
   });
 }
 function scope(c){credential(c);return JSON.stringify([c.ep,c.family,c.epoch,c.student,c.device]);}
 const key=(sc,a)=>{if(!isHex(a,32))throw Error("指派識別無效");return sc+":"+a;};
 function pending(x,sc,a,device){
   if(!exact(x,["key","scope","assignment","op","answer"])||x.key!==key(sc,a)||x.scope!==sc||x.assignment!==a||!isHex(x.op,64)||!x.op.startsWith(device)||typeof x.answer!=="string"||!x.answer.trim()||x.answer.length>2000)throw Error("本機待件損壞，保留原始資料。");
   return {assignment:x.assignment,op:x.op,answer:x.answer};
 }
 function readPending(c,a){const sc=scope(c),device=c.device;return trans("outbox","readonly",async s=>{const x=await req(s.get(key(sc,a)));return x?pending(x,sc,a,device):null;});}
 function putPending(c,v,lease){const sc=scope(c),device=c.device,a=v.assignment,k=key(sc,a),record={key:k,scope:sc,assignment:a,op:v.op,answer:v.answer};pending(record,sc,a,device);
   return trans(["seats","session","outbox"],"readwrite",async stores=>{await checked(stores,c,lease);const s=stores.outbox,old=await req(s.get(k));if(old){const p=pending(old,sc,a,device);if(p.answer!==v.answer)throw Error("本機已有不同待送原答，不覆寫。");return p;}await req(s.add(record));return {assignment:a,op:v.op,answer:v.answer};});
 }
 function removePending(c,v){const sc=scope(c),device=c.device,k=key(sc,v.assignment);
   return trans("outbox","readwrite",async s=>{const old=await req(s.get(k));if(!old)return false;const p=pending(old,sc,v.assignment,device);if(p.op!==v.op||p.answer!==v.answer)throw Error("待件已變更，不刪除。");await req(s.delete(k));return true;});
 }
 function listOwnPending(c){const sc=scope(c),device=c.device;
   return trans("outbox","readonly",async s=>(await req(s.index("scope").getAll(sc))).map(x=>pending(x,sc,x.assignment,device)));
 }
 function verifyCurrent(c,lease){return trans(["seats","session"],"readonly",async stores=>(await checked(stores,c,lease)).credential);}
 function readDraft(c,a,lease){const k=key(scope(c),a);return trans(["seats","session","drafts"],"readonly",async stores=>{await checked(stores,c,lease);const x=await req(stores.drafts.get(k));if(!x)return "";if(!exact(x,["key","scope","assignment","answer"])||x.key!==k||x.scope!==scope(c)||x.assignment!==a||typeof x.answer!=="string"||x.answer.length>2000)throw Error("草稿格式不符，原資料保留");return x.answer;});}
 function saveDraft(c,a,answer,lease){const sc=scope(c),k=key(sc,a);if(typeof answer!=="string"||answer.length>2000)throw Error("草稿過長");
   return trans(["seats","session","drafts"],"readwrite",async stores=>{await checked(stores,c,lease);if(answer)await req(stores.drafts.put({key:k,scope:sc,assignment:a,answer}));else await req(stores.drafts.delete(k));});}
 return {listSeats,listCredentials,current,select,deselect,reserve,confirm,forget,readPending,putPending,removePending,listOwnPending,verifyCurrent,readDraft,saveDraft};
})();
