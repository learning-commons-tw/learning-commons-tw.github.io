"use strict";
const $=x=>document.getElementById(x),V=LC28_VAULT,M=LCOnboarding;
const bytes=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const hex=(s,n)=>typeof s==="string"&&s.length===n&&/^[a-f0-9]+$/.test(s),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let rec=null,data=null,busy=false,generation=0,assignment=null,unsent=new Map();
const scope=c=>JSON.stringify([c.ep,c.family,c.epoch,c.student,c.device]);
const draftKey=(c,a)=>scope(c)+":"+a;
const channel=typeof BroadcastChannel==="function"?new BroadcastChannel("lc36-local-credential"):null;
function say(s){$("notice").textContent=s;}
function hide(){if(rec&&assignment&&$("answer")?.value)unsent.set(draftKey(rec,assignment),$("answer").value);$("workspace").hidden=true;$("approval-box").hidden=true;$("verification-code").textContent="";data=null;$( "identity").textContent="";$("assignments").replaceChildren();$("activity").replaceChildren();$("history").replaceChildren();}
function invalidate(){generation++;LCConfirm.cancel?.();hide();rec=null;assignment=null;$("invite-input").value="";}
channel?.addEventListener("message",()=>{invalidate();say("本機配對狀態已變更，請重新核對。舊待件不轉綁。");});
const ask=t=>LCConfirm.ask({title:"確認學生",text:t,confirmLabel:"確認",cancelLabel:"取消"});
function attach(el,fn){el.addEventListener("click",async()=>{if(busy)return;busy=true;try{await fn()}catch(e){hide();say(e.message||"沒有取得可驗證回覆，待件保留。");}finally{busy=false;}});}
function endpoint(u){const x=new URL(u);if(!/^https:\/\/lc36-local\.invalid\/macros\/s\/[A-Za-z0-9_-]{20,300}\/exec$/.test(u)||x.search||x.hash||x.username||x.password)throw Error("邀請入口無效");return u;}
async function rpc(c,action,fields={}){
 await V.verifyCurrent(c);
 const g=generation,rid=bytes(16),raw=JSON.stringify({v:3,rid,cap:c.cap,family:c.family,epoch:c.epoch,action,...fields});
 const controller=new AbortController(),tm=setTimeout(()=>controller.abort(),8000);try{
 const r=await LC36Bridge.student(raw,endpoint(c.ep));if(g!==generation||rec!==c)throw Error("配對狀態已變更，請重新核對");
 if(!r||r.v!==3||r.rid!==rid||!["OK","ACCEPTED","DENIED","CONFLICT","RETRY"].includes(r.code))throw Error("回覆識別不一致");
 await V.verifyCurrent(c);return r;
 }finally{clearTimeout(tm);}
}
function validView(v,c){
 if(!v||v.family!==c.family||v.epoch!==c.epoch||v.student!==c.student||v.device!==c.device||!hex(v.enrollmentReceipt,64)||!Number.isSafeInteger(v.until)||Date.now()>=v.until||typeof v.studentName!=="string"||!v.studentName.trim()||v.studentName.length>32||!Array.isArray(v.assignments)||v.assignments.length>80||!Array.isArray(v.receipts))throw Error("家庭或學生身分讀回不一致");
 const idset=new Set();
 for(const a of v.assignments){if(!a||!hex(a.assignment,32)||idset.has(a.assignment)||a.student!==c.student||Object.hasOwn(a,"answer")||!a.pack||!["text","fractions","buoyancy","sort"].includes(a.pack.kind)||typeof a.pack.title!=="string"||typeof a.pack.instructions!=="string"||typeof a.pack.question!=="string"||!Number.isSafeInteger(a.pack.version))throw Error("練習資料不符");if(a.pack.kind==="sort")LCSort.validate(a.pack.model);idset.add(a.assignment);}
 for(const r of v.receipts)if(!r||!hex(r.assignment,32)||!hex(r.op,64)||!r.op.startsWith(c.device)||!hex(r.receipt,64)||!hex(r.payloadHash,64))throw Error("原答收件資料不符");return v;
}
const payload=(c,p)=>sha(JSON.stringify({family:c.family,epoch:c.epoch,student:c.student,device:c.device,assignment:p.assignment,op:p.op,answer:p.answer}));
async function reconcile(c,v){for(const r of v.receipts){const p=await V.readPending(c,r.assignment);if(p&&p.op===r.op&&r.payloadHash===await payload(c,p))await V.removePending(c,p);}}
async function refresh(){
 if(!rec)throw Error("尚未有本機配對");const c=rec;hide();
 if(c.state==="pending"){
  const p=await rpc(c,"pair_status"),x=p.data;
  if(p.code!=="OK"||!x||x.family!==c.family||x.epoch!==c.epoch||x.student!==c.student||x.device!==c.device||!hex(x.enrollmentReceipt,64)||typeof x.approved!=="boolean")throw Error("等待配對狀態尚未核對；請勿嘗試其他學生邀請。");
  if(!x.approved){if(!hex(x.verificationCode,8))throw Error("驗證碼格式錯誤");$("verification-code").textContent=x.verificationCode;$("approval-box").hidden=false;say("裝置等待家長核准，尚未取得任何學習資料。");return;}
 }
 const r=await rpc(c,"student_read");
 if(r.code!=="OK"){if(r.code==="DENIED"&&c.state==="active"){await V.forget(c);invalidate();channel?.postMessage("cleared");throw Error("舊裝置已被撤銷或配對到期，原待件隔離保留。");}throw Error("配對尚未核對，請重試原邀請或重新確認。");}
 const v=validView(r.data,c);rec=await V.confirm(c,v);await V.verifyCurrent(rec);await reconcile(rec,v);data=v;await render();say("已從本機合成家庭讀回目前學生練習。");
}
async function resume(){const c=await V.listCredentials();if(c.length!==1)throw Error("尚未有唯一配對，請取得家長邀請");rec=c[0];await refresh();}
async function connect(){
 const raw=$("invite-input").value.trim();if(!M.rejectUrlPayload(location.search,location.hash))throw Error("不接受網址中的邀請資訊，請開啟固定頁");
 const invite=M.invite(raw,Date.now());if(!await ask("只接受自己家長私下給的邀請。確認家庭 "+invite.family.slice(0,8)+"、學生 "+invite.student_label+" · "+invite.student.slice(0,8)+" 的裝置？"))return;
 if($("invite-input").value.trim()!==raw)throw Error("邀請已變更");
 const pin=M.pinInvite(raw,Date.now(),await sha(invite.ticket));
 const candidate={ep:pin.student_url,family:pin.family,epoch:pin.epoch,student:pin.student,device:bytes(16),cap:bytes(32),state:"pending",ticketHash:pin.ticketHash,createdAt:Date.now()};
 rec=await V.reserve(candidate);$("invite-input").value="";const r=await rpc(rec,"enroll",{ticket:invite.ticket,device:rec.device,student:rec.student});
 if(r.code!=="OK"||r.data?.family!==rec.family||r.data?.epoch!==rec.epoch||r.data?.student!==rec.student||r.data?.device!==rec.device||!hex(r.data?.enrollmentReceipt,64))throw Error("邀請無法核對；原待配對保留，不會綁定另一學生。");
 await refresh();channel?.postMessage("paired");
}
async function render(){
 if(!rec||!data)return;const c=rec;await V.verifyCurrent(c);
 $("identity").textContent=data.studentName+" · "+data.student.slice(0,8)+" · 家庭 "+data.family.slice(0,8);
 const sl=$("assignments");sl.replaceChildren();
 if(!data.assignments.some(x=>x.assignment===assignment))assignment=data.assignments.at(-1)?.assignment||null;
 for(const a of data.assignments){const o=make("option",a.pack.title+" · v"+a.pack.version);o.value=a.assignment;sl.append(o);}if(assignment)sl.value=assignment;
 $("history").replaceChildren();for(const r of data.receipts.slice().reverse())$("history").append(make("p","已驗收操作 "+r.op.slice(-8)),make("small","收件碼 "+r.receipt));
 for(const p of await V.listOwnPending(c))if(!data.assignments.some(a=>a.assignment===p.assignment))$("history").append(make("p","舊待送原答隔離保留，不轉給別人。"),make("p",p.answer,"lock"));
 const a=data.assignments.find(x=>x.assignment===assignment),e=$("activity");e.replaceChildren();$("workspace").hidden=false;
 if(!a){e.append(make("p","尚無新的練習。"));return;}
 e.append(make("h2",a.pack.title),make("p",a.pack.instructions));if(a.pack.kind==="fractions")fractions(e);if(a.pack.kind==="buoyancy")buoyancy(e);e.append(make("h3",a.pack.question));
 const p=await V.readPending(c,a.assignment);
 if(p){e.append(make("p","待送／未知，不是已收件"),make("p",p.answer,"lock"));const b=make("button","重送同一筆原答");attach(b,()=>send(c,p));e.append(b);return;}
 const box=make("textarea");box.id="answer";box.maxLength=2000;box.setAttribute("aria-label","我的答案");box.value=unsent.get(draftKey(c,a.assignment))||"";box.addEventListener("input",()=>unsent.set(draftKey(c,a.assignment),box.value));const b=make("button","確認原始答案");e.append(box,b);if(a.pack.kind==="sort")sortCards(e,a.pack.model,box);
 attach(b,async()=>{const answer=box.value;if(!answer.trim()||answer.length>2000)throw Error("請填寫答案");if(!await ask(data.studentName+" · "+a.pack.title+"？"))return;if(rec!==c||assignment!==a.assignment||box.value!==answer||!box.isConnected)throw Error("學生／練習已變更，保留草稿");await V.verifyCurrent(c);const pending=await V.putPending(c,{assignment:a.assignment,op:c.device+bytes(16),answer});unsent.delete(draftKey(c,a.assignment));await send(c,pending);});
}
async function send(c,p){await V.verifyCurrent(c);if(!same(await V.readPending(c,p.assignment),p))throw Error("待件不符，未送出");const r=await rpc(c,"submit",p);
 const expected=await payload(c,p);
 if(r.code!=="ACCEPTED"||r.data?.assignment!==p.assignment||r.data.op!==p.op||r.data.payloadHash!==expected||!hex(r.data.receipt,64))throw Error("尚未確認收件，保留原待件");
 const check=await rpc(c,"student_read");if(check.code!=="OK")throw Error("未獲讀回，原答保留");
 const v=validView(check.data,c);if(!v.receipts.some(x=>x.assignment===p.assignment&&x.op===p.op&&x.receipt===r.data.receipt&&x.payloadHash===expected))throw Error("讀回收件不一致，保留原待件");
 await V.removePending(c,p);data=v;await render();say("已提交且讀回核對，原答不可覆寫。");
}
attach($("connect"),connect);attach($("resume"),resume);attach($("refresh"),refresh);attach($("check-approval"),refresh);
attach($("forget"),async()=>{const list=await V.listCredentials();if(list.length!==1)throw Error("沒有唯一配對");if(!await ask("只解除本機裝置？歷史與待件不刪除，家長仍須撤銷裝置。"))return;await V.forget(list[0]);invalidate();channel?.postMessage("cleared");say("本機配對已解除。舊待件隔離保留。");});
$("assignments").addEventListener("change",async()=>{if(busy||!data||!rec){$("assignments").value=assignment;return;}if($("answer"))unsent.set(draftKey(rec,assignment),$("answer").value);assignment=$("assignments").value;try{await render()}catch(e){hide();say(e.message);}});
$("invite-input").value="";
if(!M.rejectUrlPayload(location.search,location.hash)){for(const id of ["connect","resume","refresh","forget"])$(id).disabled=true;say("不接受網址附加邀請資料，請打開固定頁。");}else{(async()=>{busy=true;try{const list=await V.listCredentials();if(list.length===1){rec=list[0];await refresh();}else if(list.length>1)say("配對狀態不唯一，未自動選人。");}catch(e){hide();say(e.message);}finally{busy=false;}})();}
window.addEventListener("pagehide",()=>{$("invite-input").value="";});
