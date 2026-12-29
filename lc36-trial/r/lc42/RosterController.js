(function(root,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else root.LC34Roster=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const hex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
const text=x=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=32&&!/[\u0000-\u001f\u007f]/.test(x);
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function intent(q){
 if(!q||!["roster_add","roster_rename","roster_archive"].includes(q.action)||!hex(q.op,32)||!hex(q.student,32))throw Error("名冊操作格式錯誤");
 const f={op:q.op,student:q.student};
 if(q.action!=="roster_archive"){if(!text(q.name))throw Error("請輸入 1–32 字合成學生名稱");f.name=q.name;}
 if(q.action!=="roster_add"){if(!Number.isSafeInteger(q.expectedRevision)||q.expectedRevision<1)throw Error("名冊版本不符");f.expectedRevision=q.expectedRevision;}
 return f;
}
function validate(v,context){
 if(!v||v.family!==context.family||v.epoch!==context.epoch||!exact(v.connection,["family","epoch","owner_url","student_url","role","status"])||v.connection.role!=="owner"||v.connection.status!=="verified"||v.connection.family!==context.family||v.connection.epoch!==context.epoch||v.connection.owner_url!==context.owner_url||v.connection.student_url!==context.student_url||!Array.isArray(v.students)||!Array.isArray(v.rosterOps)||v.students.length>32||v.rosterOps.length>80||!v.pilot||!["ACTIVE","READ_ONLY","ROW_CAP","TOTAL_CAP","DAILY_CAP"].includes(v.pilot.phase))throw Error("未取得與本家庭一致的名冊讀回");
 const reconstructed=[],ops=new Set();
 for(const ev of v.rosterOps){
  const q={action:ev.type,...ev},f=intent(q);
  if(!exact(ev,["type",...Object.keys(f),"receipt"])||!hex(ev.receipt,64)||ops.has(ev.op))throw Error("名冊操作鏈不一致");
  const st=reconstructed.find(x=>x.id===ev.student);
  if(ev.type==="roster_add"){
   if(st)throw Error("重複學生 ID");reconstructed.push({id:ev.student,name:ev.name,revision:1,archived:false});
  }else{
   if(!st||st.archived||st.revision!==ev.expectedRevision)throw Error("名冊版本或撤銷鏈不一致");
   st.revision++;if(ev.type==="roster_rename")st.name=ev.name;else st.archived=true;
  }
  ops.add(ev.op);
 }
 if(!same(reconstructed,v.students))throw Error("名冊投影與操作紀錄不一致");
 const ids=new Set(v.students.map(x=>x.id)),devices=new Set(),tickets=new Set();
 if(!Array.isArray(v.devices)||v.devices.length>10||!Array.isArray(v.tickets)||v.tickets.length>20)throw Error("裝置或邀請投影不符");
 for(const d of v.devices){if(!exact(d,["student","label","device","revoked","approved"])||!ids.has(d.student)||!text(d.label)||!hex(d.device,32)||devices.has(d.device)||typeof d.revoked!=="boolean"||typeof d.approved!=="boolean"||v.students.find(s=>s.id===d.student).archived&&!d.revoked)throw Error("裝置投影不符");devices.add(d.device);}
 for(const t of v.tickets){if(!exact(t,["student","label","ticketId","device","expires","status"])||!ids.has(t.student)||!text(t.label)||!hex(t.ticketId,32)||tickets.has(t.ticketId)||!Number.isSafeInteger(t.expires)||!["open","used","cancelled","expired"].includes(t.status)||(t.status==="used"?!hex(t.device,32)||!v.devices.some(d=>d.device===t.device&&d.student===t.student):t.device!==null)||v.students.find(s=>s.id===t.student).archived&&t.status==="open")throw Error("邀請投影不符");tickets.add(t.ticketId);}
 return v;
}
function checkPending(p,context){if(!p||!exact(p,["family","epoch","q"])||p.family!==context.family||p.epoch!==context.epoch||!exact(p.q,["action",...Object.keys(intent(p.q))]))throw Error("待送名冊操作範圍不符，保留原始內容");return p;}
function matchPending(p,v,context){
 checkPending(p,context);validate(v,context);
 const op=v.rosterOps.find(x=>x.op===p.q.op);if(!op)return {state:"UNKNOWN"};
 if(op.type!==p.q.action||!same(intent(p.q),intent({action:op.type,...op})))return {state:"CONFLICT"};
 return {state:"CONFIRMED",receipt:op.receipt};
}
function checkedIntent(q,v,context){
 validate(v,context);intent(q);if(v.pilot.phase!=="ACTIVE")throw Error("此試用已暫停寫入");
 const st=v.students.find(x=>x.id===q.student);
 if(q.action==="roster_add"?!!st:!st||st.archived||st.revision!==q.expectedRevision)throw Error("此學生或版本已變更，未提交");
 return {family:context.family,epoch:context.epoch,q:JSON.parse(JSON.stringify(q))};
}
return {intent,validate,checkPending,matchPending,checkedIntent,hex,text};
});
