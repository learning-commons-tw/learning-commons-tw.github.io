"use strict";
const $=id=>document.getElementById(id), role=document.body.dataset.page;
const samples={
 buoyancy:{pack_id:"buoyancy",version:1,kind:"buoyancy",title:"浮力小實驗",instructions:"物體體積固定為 10 cm³，水的密度為 1 g/cm³。調整質量，觀察物體浮在表面、懸浮或下沉。",question:"質量為 5、10、15 公克時，物體分別會怎樣？請用密度解釋。"},
 fractions:{pack_id:"fractions",version:1,kind:"fractions",title:"分數大小比較",instructions:"兩條等長的彩色分數帶代表相同的整體。調整分子、分母，觀察分數的大小。",question:"請解釋 1/2 和 2/4 的大小關係，並再舉一例。"},
 text:{pack_id:"text",version:1,kind:"text",title:"找出主要訊息",instructions:"小明把植物放在窗邊，每天記錄葉片的變化。他想知道陽光是否影響植物生長。",question:"小明想研究的問題是什麼？他可以如何比較？"}
};
const hex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function text(x,n){if(typeof x!=="string"||x.length<1||x.length>n||!x.trim())throw new Error("格式或長度不符");return x;}
function pack(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).sort().join(",")!=="instructions,kind,pack_id,question,title,version"||typeof x.pack_id!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(x.pack_id)||!Number.isInteger(x.version)||x.version<1||x.version>100000||!["text","buoyancy","fractions"].includes(x.kind))throw new Error("教材格式或版本不符");
 return {pack_id:x.pack_id,version:x.version,kind:x.kind,title:text(x.title,80),instructions:text(x.instructions,1500),question:text(x.question,600)};
}
function endpoint(raw){const u=new URL(raw.trim());if(u.username||u.password||u.search||u.hash)throw Error("端點不得包含帳密、參數或片段");
 if(u.origin==="https://script.google.com"&&/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname))return u.href;
 throw Error("僅接受已核准的 Google GAS HTTPS /exec 網址");}
function responseURL(raw,ep){const u=new URL(raw),e=new URL(ep);return e.origin==="https://script.google.com"&&["https://script.google.com","https://script.googleusercontent.com"].includes(u.origin)&&!u.username&&!u.password;}
function notice(t,ok=true){const n=$("notice");n.textContent=t;n.className=ok?"ok":"error";}
class Unknown extends Error{constructor(){super("未取得可信回覆；狀態未知，不能當作已收件。");}}
class Denied extends Error{constructor(action=""){super("能力碼未獲授權、已撤銷、配對票已使用或期限已到。");this.action=action;}}
class Conflict extends Error{constructor(){super("資料衝突；原始答案或原指派不覆寫。");}}
let session=null,generation=0,busy=false,data=null,previewed=null,pairPending=null,assignPending=null,selectedAssignment=null;
function on(el,event,f){el.addEventListener(event,async e=>{if(busy)return;busy=true;try{await f(e);}catch(err){await handleError(err);}finally{busy=false;}});}
function logout(){generation++;session=null;data=null;previewed=null;pairPending=null;assignPending=null;selectedAssignment=null;$("token").value="";$("workspace").hidden=true;$("refresh").disabled=true;
 if(role==="parent"){$("pair-code").value="";$("pair-target").textContent="";$("pair").hidden=true;$("devices").replaceChildren();$("tickets").replaceChildren();$("results").replaceChildren();$("pack-preview").replaceChildren();$("student-select").replaceChildren();}
 else{$("activity").replaceChildren();$("history").replaceChildren();$("assignment-select").replaceChildren();$("student-identity").textContent="";}}
async function handleError(err){
 if(err instanceof Denied){
   const record=role==="student"?session?.record:null;logout();
   if(record?.state==="active"&&err.action==="student_read"){
     try{await LC28_VAULT.forget(record);}catch(_){notice("雲端拒絕；畫面已清除，但本機能力碼清除失敗。請勿續用，請關閉頁面。",false);return;}
     notice("雲端已拒絕本裝置。配對能力碼已清除；舊待件隔離保留，不會轉綁。請向家長取得新配對票。",false);return;
   }
   if(record?.state==="pending"){notice("尚未驗證配對，原裝置保留。可重輸原票再試，或明確解除後取得新票。",false);return;}
 }
 notice(err.message||String(err),false);
}
async function call(action,fields={}){
 const s=session,g=generation;if(!s)throw new Denied();
 const rid=random(16),raw=JSON.stringify({v:2,rid,cap:s.cap,action,...fields});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 let r,p;
 try{
  r=await fetch(s.ep,{method:"POST",mode:"cors",credentials:"omit",redirect:"follow",referrerPolicy:"no-referrer",cache:"no-store",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:raw,signal:controller.signal});
  if(!r.ok||r.type==="opaque"||!responseURL(r.url,s.ep))throw new Unknown();
  p=await r.json();
 }catch(_){throw new Unknown();}finally{clearTimeout(timer);}
 if(g!==generation||s!==session)throw new Unknown();
 if(!p||p.v!==2||p.rid!==rid||!["OK","ACCEPTED","DENIED","CONFLICT","RETRY"].includes(p.code))throw new Unknown();
 if(p.code==="DENIED")throw new Denied(action);if(p.code==="CONFLICT")throw new Conflict();if(p.code==="RETRY")throw new Unknown();
 return p;
}
function ownerPrefix(){return "lc28-owner-pending:"+encodeURIComponent(session.ep);}
function pendingAssignment(){
 const raw=localStorage.getItem(ownerPrefix());if(!raw)return null;const p=JSON.parse(raw);
 if(!p||!hex(p.assignment,32)||!["demo-a","demo-b"].includes(p.student)||!equal(p.pack,pack(p.pack)))throw Error("本機待送指派損壞，請保留原始資料；不覆寫。");return p;
}
function pendingAnswer(assignment){return LC28_VAULT.readPending(session.ep,data.student,data.device,assignment);}
async function locked(key,f){if(!navigator.locks?.request)throw Error("無跨分頁儲存互斥鎖；此試驗不寫入，請用支援 Web Locks 的瀏覽器。");return navigator.locks.request(key,{mode:"exclusive"},f);}
function validateView(v,owner){
 if(!v||!Array.isArray(v.assignments)||v.assignments.length>80||!Number.isFinite(v.until)||Date.now()>=v.until)throw new Unknown();
 const ids=new Set();
 for(const a of v.assignments){if(!a||!hex(a.assignment,32)||ids.has(a.assignment)||!["demo-a","demo-b"].includes(a.student)||!equal(a.pack,pack(a.pack))||typeof a.at!=="string")throw new Unknown();ids.add(a.assignment);
  if(a.answer&&(!hex(a.answer.op,64)||!hex(a.answer.receipt,64)||a.answer.assignment!==a.assignment||typeof a.answer.answer!=="string"))throw new Unknown();}
 if(owner){if(!Array.isArray(v.students)||!Array.isArray(v.devices)||!Array.isArray(v.tickets)||v.tickets.some(t=>!t||!hex(t.ticketId,32)||typeof t.label!=="string"||!t.label.trim()||t.label.length>32||!["demo-a","demo-b"].includes(t.student)||!Number.isFinite(t.expires)||!["used","cancelled","expired","open"].includes(t.status)||(t.status==="used"?!hex(t.device,32):t.device!==null))||!equal(v.students,[{id:"demo-a",name:"練習生甲"},{id:"demo-b",name:"練習生乙"}]))throw new Unknown();}
 else if(!["demo-a","demo-b"].includes(v.student)||!hex(v.device,32)||typeof v.label!=="string"||!v.label.trim()||v.label.length>32||!hex(v.enrollmentReceipt,64)||v.assignments.some(a=>a.student!==v.student||Object.hasOwn(a,"answer"))||!Array.isArray(v.receipts)||v.receipts.some(x=>!x||Object.keys(x).sort().join(",")!=="assignment,op,payloadHash,receipt"||!hex(x.assignment,32)||!hex(x.op,64)||!x.op.startsWith(v.device)||!hex(x.receipt,64)||!hex(x.payloadHash,64)))throw new Unknown();
 return v;
}
async function refresh(expected=null){
 // Hide stale private content before every server read; outbox remains immutable in IndexedDB.
 $("workspace").hidden=true;data=null;const response=await call(role==="parent"?"owner_read":"student_read");
 if(response.code!=="OK")throw new Unknown();
 const v=validateView(response.data,role==="parent");
 if(role==="student"){
   if(!session.record||v.device!==session.record.device||expected&&(v.device!==expected.device||v.student!==expected.student||v.label!==expected.label||v.enrollmentReceipt!==expected.enrollmentReceipt))throw new Unknown();
   session.record=await LC28_VAULT.confirm(session.record,v);
 }
 data=v;
 if(role==="parent")renderOwner();else {await reconcileReceipts();await renderStudent(true);}
 $("workspace").hidden=false;notice((role==="student"?"已確認本裝置配對；":"")+"已讀回目前雲端狀態。"+"（合成試用，待正式核對 Google 證據）");
}
async function resumeStudent(record=null){
 const records=record?[record]:await LC28_VAULT.listCredentials();
 if(records.length!==1)throw Error(records.length?"此瀏覽器有多筆配對，請先確認，不自動選人。":"尚無本機配對。請輸入家長給的一次性配對票。");
 const r=records[0],ep=endpoint(r.ep);
 if(r.state==="active"&&Date.now()>=r.until){
   await LC28_VAULT.forget(r);logout();throw Error("本機配對的試驗期限已到；舊待件保留，請取得新配對票。");
 }
 logout();session={ep,cap:r.cap,record:r};$("endpoint").value=ep;$("refresh").disabled=false;
 await refresh();
}
if(role==="parent")on($("connect"),"click",async()=>{
 const ep=endpoint($("endpoint").value),cap=$("token").value.trim();if(!hex(cap,64))throw Error("請輸入 64 位十六進位短期家長能力碼");
 logout();session={ep,cap};$("endpoint").value=ep;$("refresh").disabled=false;await refresh();
});
else {
 on($("connect"),"click",async()=>{
   const ep=endpoint($("endpoint").value),ticket=$("token").value.trim().toLowerCase();
   if(!hex(ticket,32))throw Error("請輸入家長給的一次性 32 位十六進位配對票。");
   // Store only generated scoped device secret + ticket hash before any network send; never store raw ticket.
   const record=await LC28_VAULT.reserve({ep,device:random(16),cap:random(32),state:"pending",ticketHash:await hash(ticket),createdAt:Date.now()});
   logout();session={ep,cap:record.cap,record};$("endpoint").value=ep;$("refresh").disabled=false;notice("待配對／未知：已保留本裝置，但尚未驗證雲端收件。");
   const r=await call("enroll",{ticket,device:record.device});
   if(r.code!=="OK"||r.data?.device!==record.device||!["demo-a","demo-b"].includes(r.data?.student)||typeof r.data?.label!=="string"||!r.data.label.trim()||r.data.label.length>32||!hex(r.data?.enrollmentReceipt,64))throw new Unknown();
   await refresh(r.data);
 });
 on($("resume"),"click",()=>resumeStudent());
 on($("forget"),"click",async()=>{
   const records=await LC28_VAULT.listCredentials();if(records.length!==1)throw Error(records.length?"多筆配對異常，停止。":"沒有本機配對。");
   if(!confirm("只解除本瀏覽器配對，不代表雲端已撤銷。舊待件不刪除、不轉移；家長仍須逐裝置撤銷。確定？"))return;
   logout();await LC28_VAULT.forget(records[0]);notice("本機配對已解除。舊待件隔離保留；請取得新配對票。");
 });
}
on($("disconnect"),"click",()=>{logout();notice(role==="student"?"已離開畫面；本機配對仍保留，下次可續用。若共用裝置請明確解除配對。":"已清除畫面及記憶體家長能力碼；待送合成資料仍保留。");});
on($("refresh"),"click",()=>refresh());
function preview(){const p=pack(JSON.parse($("pack-json").value));previewed=JSON.stringify(p);$("pack-preview").replaceChildren(make("h3",p.title),make("p",p.pack_id+" · v"+p.version),make("p",p.instructions),make("p",p.question));$("assign").disabled=!!assignPending;}
function renderOwner(){
 $("pair").hidden=true;$("pair-code").value="";$("pair-target").textContent="";
 const prev=$("student-select").value||"demo-a";$("student-select").replaceChildren();for(const s of data.students){const o=make("option",s.name+" · "+s.id);o.value=s.id;$("student-select").append(o);}$("student-select").value=prev;
 assignPending=pendingAssignment();
 const existing=assignPending&&data.assignments.find(a=>a.assignment===assignPending.assignment);
 if(existing&&existing.student===assignPending.student&&equal(existing.pack,assignPending.pack)){localStorage.removeItem(ownerPrefix());assignPending=null;}
 $("retry-assign").disabled=!assignPending;$("assign").disabled=!!assignPending||!previewed;
 renderOwnerSelection();
}
function renderOwnerSelection(){
 const student=$("student-select").value;$("devices").replaceChildren();$("tickets").replaceChildren();
 for(const t of data.tickets.filter(t=>t.student===student)){
   const row=make("div",undefined,"note");row.append(make("p","配對票 "+t.label+" · "+t.ticketId.slice(0,8)+" · "+({open:"未使用（尚未配對）",used:"已使用",expired:"已到期",cancelled:"已取消"})[t.status]+(t.status==="used"?" → 裝置 "+t.device.slice(0,8):"")));
   if(t.status==="open"){const b=make("button","取消此票","secondary");on(b,"click",async()=>{if(!confirm("取消這張未使用配對票？"))return;const r=await call("cancel_ticket",{ticketId:t.ticketId});if(r.code!=="OK")throw new Unknown();if(pairPending?.ticketId===t.ticketId)pairPending=null;await refresh();});row.append(b);}$("tickets").append(row);
 }

 for(const d of data.devices.filter(d=>d.student===student)){
  const row=make("div",undefined,"note");row.append(make("p","裝置 "+d.label+" · "+d.device.slice(0,8)+(d.revoked?" · 已撤銷":" · 啟用")));
  if(!d.revoked){const b=make("button","撤銷此裝置","secondary");on(b,"click",async()=>{if(!confirm("撤銷裝置 "+d.device.slice(0,8)+"？其他裝置不影響。"))return;const r=await call("revoke",{device:d.device});if(r.code!=="OK")throw new Unknown();await refresh();});row.append(b);}
  $("devices").append(row);
 }
 $("results").replaceChildren();const list=data.assignments.filter(a=>a.student===student).slice().reverse();
 if(!list.length)$("results").append(make("p","尚未指派教材。","quiet"));
 for(const a of list){const box=make("article",undefined,"result");box.append(make("h3",a.pack.title+" · v"+a.pack.version),make("small",a.assignment),make("p",a.pack.question),make("span",a.answer?"雲端讀回原始答案":"尚未收到作答","tag"));if(a.answer)box.append(make("p",a.answer.answer),make("small","收件碼 "+a.answer.receipt),make("small","操作 "+a.answer.op));$("results").append(box);}
}
async function sendAssign(p){
 // Same assignment ID on retry. Do not delete local pending until verified owner readback.
 const r=await call("assign",p);if(r.code!=="OK")throw new Unknown();await refresh();
 if(assignPending)throw new Unknown();notice("已指派，並以家長端雲端讀回驗證。");
}
if(role==="parent"){
 $("pack-json").value=JSON.stringify(samples.buoyancy,null,2);
 on($("student-select"),"change",()=>{renderOwnerSelection();$("pair").hidden=true;$("pair-code").value="";$("pair-target").textContent="";});
 on($("load-sample"),"click",()=>{$("pack-json").value=JSON.stringify(samples[$("sample").value],null,2);preview();});
 $("pack-json").addEventListener("input",()=>{previewed=null;$("assign").disabled=true;$("pack-preview").replaceChildren();});
 on($("preview-pack"),"click",preview);
 on($("assign"),"click",async()=>{
  const p=pack(JSON.parse($("pack-json").value));if(JSON.stringify(p)!==previewed)throw Error("教材已變更，請重新預覽");
  const student=$("student-select").value;if(!confirm("確定將 "+p.title+" v"+p.version+" 指派給 "+student+"？"))return;
  const key=ownerPrefix();
  assignPending=await locked(key,()=>{if(pendingAssignment())throw Error("已有待送指派，請先重送");const x={assignment:random(16),student,pack:p};localStorage.setItem(key,JSON.stringify(x));return x;});
  $("assign").disabled=true;$("retry-assign").disabled=false;notice("指派待送／未知；不代表學生已收到。");
  await sendAssign(assignPending);
 });
 on($("retry-assign"),"click",async()=>{const p=pendingAssignment();if(!p)throw Error("沒有待送指派");await sendAssign(p);});
 on($("issue"),"click",async()=>{
  const student=$("student-select").value,label=text($("device-label").value.trim(),32);if(pairPending&&(pairPending.student!==student||pairPending.label!==label))throw Error("上一個學生的配對票尚未確認；先切回原學生重送或明確放棄。");
  if(!pairPending){
    if(!confirm("產生一張給 "+data.students.find(s=>s.id===student).name+" · "+student+" · 裝置 "+label+" 的一次性短效配對票？先取得此票的人可申請配對，請私下交給指定學生。"))return;
    const ticket=random(16);pairPending={student,label,ticketId:random(16),ticketHash:await hash(ticket),ticket};
  }
  const {ticket,...q}=pairPending;
  const r=await call("ticket",q);if(r.code!=="OK"||r.data?.ticketId!==q.ticketId||!Number.isFinite(r.data?.expires))throw new Unknown();
  await refresh();
  if(!data.tickets.some(t=>t.ticketId===q.ticketId&&t.student===q.student&&t.label===q.label&&t.status==="open"&&t.expires===r.data.expires))throw new Unknown();
  if($("student-select").value!==q.student||$("device-label").value.trim()!==q.label){notice("已確認原學生的配對票，但目前選擇已變更。請切回 "+q.student+" 後重送同一筆；暫不顯示票碼。",false);return;}
  $("pair-target").textContent="配對票目標："+data.students.find(s=>s.id===q.student).name+" · "+q.student+" · 裝置 "+q.label+" · 票 "+q.ticketId.slice(0,8)+" · 到期 "+new Date(r.data.expires).toLocaleTimeString();$("pair").hidden=false;$("pair-code").type="password";$("pair-code").value=ticket;pairPending=null;
  // Client display expiry is supplementary only; authoritative deadline and one-use consumption are enforced by server.
  setTimeout(()=>{if($("pair-code").value===ticket){$("pair-code").value="";$("pair-target").textContent="";$("pair").hidden=true;}},Math.max(0,r.data.expires-Date.now()));
  notice("已建立並讀回一次性配對票；尚未配對。請私下交給指定學生，學生完成後刷新才確認裝置。");
 });
 on($("discard-ticket"),"click",()=>{if(pairPending&&confirm("放棄未確認的本機票碼？請刷新查看是否存在未使用票並取消。"))pairPending=null;$("pair-code").value="";$("pair-target").textContent="";$("pair").hidden=true;});
 on($("show-pair"),"click",()=>$("pair-code").type=$("pair-code").type==="password"?"text":"password");
 on($("clear-pair"),"click",()=>{$("pair-code").value="";$("pair-target").textContent="";$("pair").hidden=true;});
}
async function reconcileReceipts(){
 for(const r of data.receipts){
  const p=await pendingAnswer(r.assignment);
  if(p&&p.op===r.op&&r.payloadHash===await hash(JSON.stringify({student:data.student,device:data.device,assignment:p.assignment,op:p.op,answer:p.answer})))await LC28_VAULT.removePending(session.ep,data.student,data.device,p);
 }
}
async function ownUnresolved(){return (await LC28_VAULT.listOwnPending(session.ep,data.student,data.device)).filter(p=>!data.assignments.some(x=>x.assignment===p.assignment));}
async function renderStudent(force){
 $("student-identity").textContent="目前："+(data.student==="demo-a"?"練習生甲":"練習生乙")+" · "+data.student+" · 裝置 "+data.label+" · "+data.device.slice(0,8);
 const sel=$("assignment-select");sel.replaceChildren();
 if(force||!data.assignments.some(a=>a.assignment===selectedAssignment))selectedAssignment=data.assignments.at(-1)?.assignment||null;
 for(const a of data.assignments){const o=make("option",a.pack.title+" · v"+a.pack.version);o.value=a.assignment;sel.append(o);}if(selectedAssignment)sel.value=selectedAssignment;
 const a=data.assignments.find(a=>a.assignment===selectedAssignment),e=$("activity");e.replaceChildren();$("history").replaceChildren();
 for(const r of data.receipts.slice().reverse()){$("history").append(make("p","本裝置已驗收的操作 "+r.op.slice(-8)),make("small","收件碼 "+r.receipt));}
 for(const p of await ownUnresolved()){$("history").append(make("p","已不在目前指派清單；本裝置待送原答隔離保存，不自動重送。","quiet"),make("div",p.answer,"lock"));}
 if(!a){e.append(make("p","尚未有練習。請等待家長指派。","quiet"));return;}
 e.append(make("h3",a.pack.title),make("p",a.pack.pack_id+" · 版本 "+a.pack.version,"small"),make("p",a.pack.instructions));
 if(a.pack.kind==="buoyancy")buoyancy(e);if(a.pack.kind==="fractions")fractions(e);e.append(make("h3",a.pack.question));
 const pending=await pendingAnswer(a.assignment);
 if(pending){
  e.append(make("div","待送／狀態未知（並非已收件）\n"+pending.answer,"lock"));
  const b=make("button","重送同一筆原始答案");on(b,"click",()=>sendAnswer(pending));e.append(b);return;
 }
 const entry=make("textarea");entry.id="answer";entry.rows=4;entry.maxLength=2000;entry.setAttribute("aria-label","你的答案");const b=make("button","確認學生並提交答案");e.append(entry,b);
 on(b,"click",async()=>{
  const answer=entry.value;text(answer,2000);if(!confirm("確認 "+data.student+" · "+a.pack.title+" v"+a.pack.version+"？"))return;
  const v={assignment:a.assignment,op:data.device+random(16),answer};
  const p=await LC28_VAULT.putPending(session.ep,data.student,data.device,v);
  await renderStudent(false);notice("原答已存本機待送；尚未確認收件。");
  await sendAnswer(p);
 });
}
async function sendAnswer(p){
 const existing=await pendingAnswer(p.assignment);if(!existing||!equal(existing,p))throw Error("無法核對本機待送原答");
 const r=await call("submit",p);
 if(r.code!=="ACCEPTED"||r.data?.assignment!==p.assignment||r.data?.op!==p.op||!hex(r.data?.receipt,64))throw new Unknown();
 // Receipt plus teacher/source journal readback via another authenticated student read; if read fails, pending remains.
 const want=await hash(JSON.stringify({student:data.student,device:data.device,assignment:p.assignment,op:p.op,answer:p.answer}));if(r.data.payloadHash!==want)throw new Unknown();
 const expected=r.data.receipt;const assignment=p.assignment;
 const read=await call("student_read");
 if(read.code!=="OK")throw new Unknown();
 const next=validateView(read.data,false),receipt=next.receipts.find(a=>a.assignment===assignment&&a.op===p.op);
 if(next.student!==data.student||next.device!==data.device||next.enrollmentReceipt!==data.enrollmentReceipt||next.label!==data.label||!receipt||receipt.payloadHash!==want||receipt.receipt!==expected)throw new Unknown();
 await LC28_VAULT.removePending(session.ep,data.student,data.device,p);data=next;await renderStudent(false);notice("已確認收件及雲端讀回；原答不可覆寫。");
}
if(role==="student")on($("assignment-select"),"change",async()=>{if($("answer")?.value.trim()&&!confirm("切換練習？尚未提交的文字會清除。")){$("assignment-select").value=selectedAssignment;return;}selectedAssignment=$("assignment-select").value;await renderStudent(false);});

// Daily entry at the fixed student URL: only unambiguous saved credential resumes, then server read verifies before any private UI.
if(role==="student"){for(const id of ["connect","resume","forget"])$(id).disabled=true;(async()=>{busy=true;try{const records=await LC28_VAULT.listCredentials();if(records.length===1)await resumeStudent(records[0]);else if(records.length>1)notice("本瀏覽器配對資料不唯一；不自動選人。",false);}catch(e){await handleError(e);}finally{busy=false;for(const id of ["connect","resume","forget"])$(id).disabled=false;}})();}
