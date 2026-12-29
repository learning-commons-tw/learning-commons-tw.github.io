"use strict";
const $=x=>document.getElementById(x),V=LC28_VAULT,M=LCOnboarding;
const bytes=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const hex=(s,n)=>typeof s==="string"&&s.length===n&&/^[a-f0-9]+$/.test(s),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let rec=null,lease=null,data=null,busy=false,generation=0,assignment=null,unsent=new Map(),draftWrites=Promise.resolve(),draftError=null;
const scope=c=>JSON.stringify([c.ep,c.family,c.epoch,c.student,c.device]);
const draftKey=(c,a)=>scope(c)+":"+a;
const channel=typeof BroadcastChannel==="function"?new BroadcastChannel("lc36-local-credential"):null;
function say(s){$("notice").textContent=s;}
function hide(){$("workspace").hidden=true;$("approval-box").hidden=true;$("verification-code").textContent="";data=null;$( "identity").textContent="";$("assignments").replaceChildren();$("activity").replaceChildren();$("history").replaceChildren();}
function invalidate(){generation++;LCConfirm.cancel?.();hide();rec=null;lease=null;assignment=null;$("invite-input").value="";}
channel?.addEventListener("message",()=>{invalidate();paintSeats().catch(e=>say(e.message));say("其他分頁已切換學生。請重新選人，舊待件不轉綁。");});
const ask=t=>LCConfirm.ask({title:"確認學生",text:t,confirmLabel:"確認",cancelLabel:"取消"});
function attach(el,fn){el.addEventListener("click",async()=>{if(busy)return;busy=true;try{await fn()}catch(e){hide();say(e.message||"沒有取得可驗證回覆，待件保留。");}finally{busy=false;}});}
function endpoint(u){const x=new URL(u);if(!/^https:\/\/lc36-local\.invalid\/macros\/s\/[A-Za-z0-9_-]{20,300}\/exec$/.test(u)||x.search||x.hash||x.username||x.password)throw Error("邀請入口無效");return u;}
async function rpc(c,action,fields={}){
 const g=generation,l=lease;await V.verifyCurrent(c,l);if(g!==generation||rec!==c||l!==lease)throw Error("學生已變更，未送出");
 const rid=bytes(16),raw=JSON.stringify({v:3,rid,cap:c.cap,family:c.family,epoch:c.epoch,action,...fields});
 const controller=new AbortController(),tm=setTimeout(()=>controller.abort(),8000);try{
 const r=await LC36Bridge.student(raw,endpoint(c.ep));if(g!==generation||rec!==c||l!==lease)throw Error("配對狀態已變更，請重新核對");
 if(!r||r.v!==3||r.rid!==rid||!["OK","ACCEPTED","DENIED","CONFLICT","RETRY"].includes(r.code))throw Error("回覆識別不一致");
 await V.verifyCurrent(c,l);if(g!==generation||rec!==c||l!==lease)throw Error("學生已變更，忽略原回覆");return r;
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
 if(r.code!=="OK"){if(r.code==="DENIED"&&c.state==="active"){await V.forget(c,lease);invalidate();await paintSeats();channel?.postMessage("cleared");throw Error("舊裝置已被撤銷或配對到期，原待件隔離保留。");}throw Error("配對尚未核對，請重試原邀請或重新確認。");}
 const v=validView(r.data,c);const g=generation,l=lease,confirmed=await V.confirm(c,v,l);if(g!==generation||lease!==l||rec!==c)throw Error("學生已變更");rec=confirmed;await V.verifyCurrent(rec,l);await reconcile(rec,v);if(g!==generation||lease!==l)throw Error("學生已變更");data=v;await paintSeats();await render();say("已從本機合成家庭讀回目前學生練習。");
}
async function paintSeats(){const slots=await V.listSeats(),host=$("seat-choices");host.replaceChildren();$("seat-area").hidden=!slots.length;
 for(const x of slots){const isCurrent=rec?.student===x.student;const b=make("button",(x.label||"學生")+" · "+x.student.slice(0,8)+(x.state==="pending"?"（等待核准）":x.hasDraft?"（有未完成草稿）":"")+(isCurrent?"（目前）":""));b.className="seat-card";if(isCurrent)b.setAttribute("aria-current","true");attach(b,async()=>{if(rec&&x.key===JSON.stringify([rec.ep,rec.family,rec.epoch,rec.student])){await refresh();return;}await choose(x);});host.append(b);}
 $("switch-student").hidden=!rec;
 return slots;
}
async function flushDraft(){await draftWrites;if(draftError)throw Error("草稿未能保存，保留畫面，請重新輸入或確認儲存後再換人。");if(rec&&assignment&&$("answer"))await V.saveDraft(rec,assignment,$("answer").value,lease);}
function queueDraft(c,a,answer,l){unsent.set(draftKey(c,a),answer);draftError=null;draftWrites=draftWrites.catch(()=>{}).then(async()=>{await V.saveDraft(c,a,answer,l);if(unsent.get(draftKey(c,a))===answer)unsent.delete(draftKey(c,a));}).catch(e=>{draftError=e;say("草稿尚未保存，請勿換人。");});}
async function useSelection(x){if(!x)throw Error("請先選擇學生");generation++;hide();rec=x.credential;lease=x.lease;assignment=null;draftError=null;await refresh();}
async function choose(x){if(!rec)draftError=null;try{await flushDraft();}catch(e){say(e.message);return;}if(!await ask("我是 "+(x.label||"學生")+" · "+x.student.slice(0,8)+"，確定進入自己的練習？"))return;await flushDraft();const selected=await V.select(x.key);try{await useSelection(selected);}finally{channel?.postMessage("selected");}}
async function resume(){const slots=await paintSeats();if(!slots.length)throw Error("尚未有本機配對，請取得家長邀請");if(slots.length===1){await useSelection(await V.select(slots[0].key));channel?.postMessage("selected");}else say("請選擇自己的學生卡片。");}

async function connect(){
 try{await flushDraft();}catch(e){say(e.message);return;} const raw=$("invite-input").value.trim();if(!M.rejectUrlPayload(location.search,location.hash))throw Error("不接受網址中的邀請資訊，請開啟固定頁");
 const invite=M.invite(raw,Date.now());if(!await ask("只接受自己家長私下給的邀請。確認家庭 "+invite.family.slice(0,8)+"、學生 "+invite.student_label+" · "+invite.student.slice(0,8)+" 的裝置？"))return;
 if($("invite-input").value.trim()!==raw)throw Error("邀請已變更");
 const pin=M.pinInvite(raw,Date.now(),await sha(invite.ticket));
 const candidate={ep:pin.student_url,family:pin.family,epoch:pin.epoch,student:pin.student,device:bytes(16),cap:bytes(32),state:"pending",ticketHash:pin.ticketHash,createdAt:Date.now()};
 const reserved=await V.reserve(candidate,invite.student_label);generation++;hide();rec=reserved.credential;lease=reserved.lease;assignment=null;draftError=null;channel?.postMessage("selected");$("invite-input").value="";const r=await rpc(rec,"enroll",{ticket:invite.ticket,device:rec.device,student:rec.student});
 if(r.code!=="OK"||r.data?.family!==rec.family||r.data?.epoch!==rec.epoch||r.data?.student!==rec.student||r.data?.device!==rec.device||!hex(r.data?.enrollmentReceipt,64))throw Error("邀請無法核對；原待配對保留，不會綁定另一學生。");
 await refresh();channel?.postMessage("paired");
}
async function render(){
 if(!rec||!data)return;const c=rec,l=lease,g=generation;await V.verifyCurrent(c,l);if(g!==generation||rec!==c||l!==lease)return;
 $("identity").textContent=data.studentName+" · "+data.student.slice(0,8)+" · 家庭 "+data.family.slice(0,8);
 const sl=$("assignments");sl.replaceChildren();
 if(!data.assignments.some(x=>x.assignment===assignment))assignment=data.assignments.at(-1)?.assignment||null;
 for(const a of data.assignments){const o=make("option",a.pack.title+" · v"+a.pack.version);o.value=a.assignment;sl.append(o);}if(assignment)sl.value=assignment;
 $("history").replaceChildren();for(const r of data.receipts.slice().reverse())$("history").append(make("p","已驗收操作 "+r.op.slice(-8)),make("small","收件碼 "+r.receipt));
 const ownPending=await V.listOwnPending(c);if(g!==generation||rec!==c||l!==lease)return;for(const p of ownPending)if(!data.assignments.some(a=>a.assignment===p.assignment))$("history").append(make("p","舊待送原答隔離保留，不轉給別人。"),make("p",p.answer,"lock"));
 const a=data.assignments.find(x=>x.assignment===assignment),e=$("activity");e.replaceChildren();$("workspace").hidden=false;
 if(!a){e.append(make("p","尚無新的練習。"));return;}
 e.append(make("h2",a.pack.title),make("p",a.pack.instructions));if(a.pack.kind==="fractions")fractions(e);if(a.pack.kind==="buoyancy")buoyancy(e);e.append(make("h3",a.pack.question));
 const p=await V.readPending(c,a.assignment);if(g!==generation||rec!==c||l!==lease)return;
 if(p){e.append(make("p","待送／未知，不是已收件"),make("p",p.answer,"lock"));const b=make("button","重送同一筆原答");attach(b,()=>send(c,p));e.append(b);return;}
 const box=make("textarea");box.id="answer";box.maxLength=2000;box.setAttribute("aria-label","我的答案");const saved=await V.readDraft(c,a.assignment,l);if(g!==generation||rec!==c||l!==lease)return;box.value=saved;const stranded=unsent.get(draftKey(c,a.assignment));if(stranded!==undefined&&stranded!==saved){const restore=make("button","取回此分頁尚未保存的草稿");restore.className="secondary";const backup=make("textarea");backup.value=stranded;backup.readOnly=true;backup.setAttribute("aria-label","未保存草稿（不自動覆寫）");e.append(make("p","此分頁有未存草稿，不會自動覆蓋已保存內容。"),backup,restore);attach(restore,async()=>{if(!await ask("用這份未存草稿替換目前編輯內容？尚未送出。"))return;await V.saveDraft(c,a.assignment,stranded,l);unsent.delete(draftKey(c,a.assignment));draftError=null;await render();});}else if(stranded===saved)unsent.delete(draftKey(c,a.assignment));box.addEventListener("input",()=>queueDraft(c,a.assignment,box.value,l));const b=make("button","確認原始答案");e.append(box,b);if(a.pack.kind==="sort")sortCards(e,a.pack.model,box);
 attach(b,async()=>{const answer=box.value;if(!answer.trim()||answer.length>2000)throw Error("請填寫答案");if(!await ask(data.studentName+" · "+a.pack.title+"？"))return;if(rec!==c||assignment!==a.assignment||box.value!==answer||!box.isConnected)throw Error("學生／練習已變更，保留草稿");await flushDraft();await V.verifyCurrent(c,l);const pending=await V.putPending(c,{assignment:a.assignment,op:c.device+bytes(16),answer},l);await V.saveDraft(c,a.assignment,"",l);unsent.delete(draftKey(c,a.assignment));await send(c,pending);});
}
async function send(c,p){const l=lease,g=generation;await V.verifyCurrent(c,l);if(!same(await V.readPending(c,p.assignment),p))throw Error("待件不符，未送出");const r=await rpc(c,"submit",p);
 const expected=await payload(c,p);
 if(r.code!=="ACCEPTED"||r.data?.assignment!==p.assignment||r.data.op!==p.op||r.data.payloadHash!==expected||!hex(r.data.receipt,64))throw Error("尚未確認收件，保留原待件");
 const check=await rpc(c,"student_read");if(check.code!=="OK")throw Error("未獲讀回，原答保留");
 const v=validView(check.data,c);if(!v.receipts.some(x=>x.assignment===p.assignment&&x.op===p.op&&x.receipt===r.data.receipt&&x.payloadHash===expected))throw Error("讀回收件不一致，保留原待件");
 if(rec!==c||lease!==l||generation!==g)throw Error("已切換學生，待件隔離保留");await V.removePending(c,p);if(rec!==c||lease!==l||generation!==g)return;data=v;await paintSeats();if(rec!==c||lease!==l||generation!==g)return;await render();if(rec===c&&lease===l&&generation===g)say("已提交且讀回核對，原答不可覆寫。");
}
attach($("connect"),connect);attach($("resume"),resume);attach($("refresh"),refresh);attach($("check-approval"),refresh);
attach($("forget"),async()=>{if(!rec)throw Error("先選擇要解除的學生");try{await flushDraft();}catch(e){say(e.message);return;}const c=rec,l=lease;if(!await ask("只解除目前學生席位 "+c.student.slice(0,8)+"？其他學生、歷史與待件保留，家長仍須撤銷此裝置。"))return;await V.forget(c,l);invalidate();await paintSeats();channel?.postMessage("cleared");say("此學生席位已解除。其他席位仍可使用。");});
attach($("switch-student"),async()=>{try{await flushDraft();}catch(e){say(e.message);return;}await V.deselect(rec,lease);generation++;hide();rec=null;lease=null;assignment=null;await paintSeats();channel?.postMessage("selected");say("請選擇下一位學生；不會自動交卷。");});
$("assignments").addEventListener("change",async()=>{if(busy||!data||!rec){$("assignments").value=assignment;return;}try{await flushDraft();assignment=$("assignments").value;await render();}catch(e){$("assignments").value=assignment;say(e.message);}});
$("invite-input").value="";
if(!M.rejectUrlPayload(location.search,location.hash)){for(const id of ["connect","resume","refresh","forget"])$(id).disabled=true;say("不接受網址附加邀請資料，請打開固定頁。");}else{(async()=>{busy=true;try{const slots=await paintSeats();if(slots.length===1){await useSelection(await V.select(slots[0].key));channel?.postMessage("selected");}else if(slots.length>1)say("現在是誰？請選自己的學生卡片。");}catch(e){hide();say(e.message);}finally{busy=false;}})();}
window.addEventListener("pagehide",()=>{$("invite-input").value="";});
