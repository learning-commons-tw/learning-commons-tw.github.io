/* Private synthetic onboarding contract. A setup card is routing metadata, NOT a credential. */
(function(global,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else global.LCOnboarding=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const exact=(x,k)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
const hex=(v,n)=>typeof v==="string"&&v.length===n&&/^[a-f0-9]+$/.test(v);
const endpoint=u=>typeof u==="string"&&/^https:\/\/lc36-local\.invalid\/macros\/s\/[A-Za-z0-9_-]{20,300}\/exec$/.test(u);
const bounded=(v,n)=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
const time=(v)=>Number.isSafeInteger(v)&&v>0;
const epoch=(v)=>Number.isSafeInteger(v)&&v>=1;
function parse(raw){if(typeof raw!=="string"||raw.length>4096)throw Error("格式錯誤或過大");return JSON.parse(raw);}
function card(raw){
 const x=typeof raw==="string"?parse(raw):raw;
 if(!exact(x,["schema","family","label","epoch","owner_url","student_url","issued_at"])||x.schema!=="lc-setup-card/1"||!hex(x.family,32)||!bounded(x.label,32)||!epoch(x.epoch)||!time(x.issued_at)||!endpoint(x.owner_url)||!endpoint(x.student_url)||x.owner_url===x.student_url)throw Error("連線卡格式無效");
 return JSON.parse(JSON.stringify(x));
}
function previewCard(raw,previous){
 const c=card(raw);
 if(previous){
  const old=card(previous);
  if(old.family!==c.family)throw Error("這是另一個家庭的連線卡；現有家庭不會被更換");
  if(c.epoch<old.epoch)throw Error("這張連線卡已過期");
  if(c.epoch===old.epoch&&(old.owner_url!==c.owner_url||old.student_url!==c.student_url))throw Error("同版本連線卡的入口不同，停止");
 }
 return {state:"ROUTING_ONLY_NOT_AUTHENTICATED",card:c};
}
// Only an already-authorized exact owner response can become a verified family binding.
// Caller must obtain this through MYSELF owner read, not a pasted JSON or local state.
function matchOwner(c,ownerRead){
 c=card(c);
 if(!exact(ownerRead,["family","epoch","owner_url","student_url","role","status"])||ownerRead.role!=="owner"||ownerRead.status!=="verified"||ownerRead.family!==c.family||ownerRead.epoch!==c.epoch||ownerRead.owner_url!==c.owner_url||ownerRead.student_url!==c.student_url)throw Error("擁有者的官方讀回與連線卡不符");
 return true;
}
function invite(raw,now){
 const x=typeof raw==="string"?parse(raw):raw;
 if(!exact(x,["schema","family","epoch","student","student_label","student_url","ticket","expires_at"])||x.schema!=="lc-student-invite/1"||!hex(x.family,32)||!epoch(x.epoch)||!hex(x.student,32)||!bounded(x.student_label,32)||!endpoint(x.student_url)||!hex(x.ticket,32)||!time(x.expires_at)||!time(now)||x.expires_at-now>120000)throw Error("邀請格式無效，尚未配對，請向家長取得新邀請");
 if(x.expires_at<=now)throw Error("邀請已過期，尚未配對；請向家長取得新邀請");
 return JSON.parse(JSON.stringify(x));
}
// A structured session pin applies before local credential confirmation; raw ticket is never part of persistent pin.
function pinInvite(raw,now,ticketHash){const x=invite(raw,now);if(!hex(ticketHash,64))throw Error("邀請驗證失敗");return {family:x.family,epoch:x.epoch,student:x.student,student_url:x.student_url,ticketHash};}
function checkEnrollment(pin,reply,expectedDevice){
 if(!exact(pin,["family","epoch","student","student_url","ticketHash"])||!hex(pin.family,32)||!epoch(pin.epoch)||!hex(pin.student,32)||!endpoint(pin.student_url)||!hex(pin.ticketHash,64)||!hex(expectedDevice,32))throw Error("配對範圍不明");
 if(!exact(reply,["family","epoch","student","device","receipt","status"])||reply.status!=="enrolled"||reply.family!==pin.family||reply.epoch!==pin.epoch||reply.student!==pin.student||reply.device!==expectedDevice||!hex(reply.receipt,64))throw Error("配對目標不符，阻止顯示與寫入，保留原待件");
 return true;
}
function safeScope(x){if(!exact(x,["family","epoch","student","device","assignment"])||!hex(x.family,32)||!epoch(x.epoch)||!hex(x.student,32)||!hex(x.device,32)||!hex(x.assignment,32))throw Error("資料範圍不明");return JSON.stringify(x);}
function submitBound(draft,current){if(safeScope(draft.scope)!==safeScope(current))throw Error("學生、家庭、授權或指派已變更，保留原草稿，不送出");return draft.answer;}
function rejectUrlPayload(search,hash){return search===""&&hash==="";}
return {card,previewCard,matchOwner,invite,pinInvite,checkEnrollment,safeScope,submitBound,rejectUrlPayload};
});
