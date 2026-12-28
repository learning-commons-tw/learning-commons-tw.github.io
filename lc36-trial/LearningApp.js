// Reuses LC33 AI advisory model, source-bound follow-up and immutable original answer semantics.
(function(){
"use strict";
const K=key+":learning";
const packs={...LC31_CURRICULUM.samples,practice:{pack_id:"lc34-free-synthetic",version:1,kind:"text",title:"輕鬆回想今天學習",instructions:"想想今天學過的內容。",question:"用自己的話說說今天學到了什麼？"}};
window.LCAbilityModel={isScopePack:p=>LC31_CURRICULUM.binding(p).anchor==="tw-math-n4-6-equivalent-fractions-v1",scopePacks:()=>Object.values(LC31_CURRICULUM.samples)};
let draft=null,source=null,lastStudent="",notes=new Map(),custom=false;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
function validPack(p){
 if(!exact(p,["pack_id","version","kind","title","instructions","question"])||typeof p.pack_id!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(p.pack_id)||!Number.isSafeInteger(p.version)||p.version<1||p.version>100000||!["text","fractions","buoyancy"].includes(p.kind)||typeof p.title!=="string"||!p.title.trim()||p.title.length>80||typeof p.instructions!=="string"||!p.instructions.trim()||p.instructions.length>1500||typeof p.question!=="string"||!p.question.trim()||p.question.length>600)throw Error("教材格式或版本無效");
 return {pack_id:p.pack_id,version:p.version,kind:p.kind,title:p.title,instructions:p.instructions,question:p.question};
}
async function validate(v){
 const ids=new Set(v.students.map(x=>x.id)),as=new Set(),os=new Set();
 if(!Array.isArray(v.assignments)||v.assignments.length>80||!Array.isArray(v.observations)||v.observations.length>80)throw Error("學習紀錄格式不符");
 for(const a of v.assignments){
  if(!a||!M.hex(a.assignment,32)||as.has(a.assignment)||!ids.has(a.student)||!equal(validPack(a.pack),a.pack)||a.packHash!==await sha(JSON.stringify(a.pack))||typeof a.at!=="string")throw Error("教材或學習資料讀回不符");
  if(a.answer&&(!M.hex(a.answer.receipt,64)||a.answer.student!==a.student||a.answer.assignment!==a.assignment||typeof a.answer.answer!=="string"))throw Error("原答讀回不符");as.add(a.assignment);
 }
 for(const q of v.observations){if(!q||!M.hex(q.observation,32)||os.has(q.observation)||!ids.has(q.student)||!M.hex(q.receipt,64)||typeof q.note!=="string")throw Error("觀察讀回不符");os.add(q.observation);}
 for(const a of v.assignments.filter(x=>x.followup)){const f=a.followup,old=v.assignments.find(x=>x.assignment===f.sourceAssignment);if(!old||old.student!==a.student||old.packHash!==f.sourcePackHash||old.answer?.receipt!==f.sourceReceipt||(f.sourceNoteReceipt!==null&&!v.observations.some(q=>q.student===a.student&&q.receipt===f.sourceNoteReceipt)))throw Error("補充教材來源不符");}
 return v;
}
function modelState(){return data?{students:data.students,notes:data.observations.map(o=>({id:o.receipt,student:o.student,text:o.note,at:o.at})),assignments:data.assignments.map(a=>({id:a.assignment,student:a.student,pack:a.pack,packHash:a.packHash,at:a.at})),answers:data.assignments.filter(a=>a.answer).map(a=>({id:a.answer.receipt,assignment:a.assignment,text:a.answer.answer,at:a.answer.at}))}:{students:[],assignments:[],answers:[],notes:[]};}
function remember(){const raw=localStorage.getItem(K);if(!raw)return null;const p=JSON.parse(raw);if(!exact(p,["family","epoch","action","fields"])||p.family!==C.family||p.epoch!==C.epoch||!["observe","assign","assign_followup"].includes(p.action)||!M.hex(p.fields?.student,32))throw Error("學習待件範圍不符；保留原內容");return p;}
function match(p){
 if(p.action==="observe"){const q=data.observations.find(x=>x.observation===p.fields.observation);return !q?"UNKNOWN":Object.keys(p.fields).every(k=>equal(q[k],p.fields[k]))?"CONFIRMED":"CONFLICT";}
 const a=data.assignments.find(x=>x.assignment===p.fields.assignment);if(!a)return "UNKNOWN";
 const f=p.fields;const src=p.action==="assign_followup"?{sourceAssignment:f.sourceAssignment,sourceReceipt:f.sourceReceipt,sourcePackHash:f.sourcePackHash,sourceNoteReceipt:f.sourceNoteReceipt}:undefined;
 return a.student===f.student&&equal(a.pack,f.pack)&&equal(a.followup,src)?"CONFIRMED":"CONFLICT";
}
async function reconcile(){const p=remember();if(!p)return false;const m=match(p);if(m==="CONFLICT")throw Error("學習待件與雲端資料衝突；不覆寫原件");if(m==="CONFIRMED"){localStorage.removeItem(K);return true;}return false;}
async function send(){const p=remember();if(!p)throw Error("尚無學習待件");const r=await call(p.action,p.fields);await refresh();if(await reconcile()){msg("學習紀錄已讀回核對。");return true;}throw Error(r.code==="CONFLICT"?"學習待件有版本衝突，原資料仍保留":"尚未核對收件，保留待件");}
async function prepare(p,pin=null,manual=false){
 const st=active();if(!st)throw Error("請選擇可使用學生");const prepared=validPack(p);if(pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("補充來源已變更");draft={family:C.family,epoch:C.epoch,student:st.id,pack:prepared};source=pin;custom=manual;paintPack();
}
function paintPack(){const b=$("pack-preview");b.hidden=!draft;b.replaceChildren();if(draft)b.append(element("h3",draft.pack.title),element("p",draft.pack.instructions),element("p",draft.pack.question));}
function render(){
 const st=data?.students.find(x=>x.id===selected);if(!st||st.id!==lastStudent){draft=null;source=null;custom=false;$("pack-choice").value="";for(const k of ["custom-title","custom-instructions","custom-question"])$(k).value="";$("custom-kind").value="text";$("progress").value=notes.get(st?.id)||"";lastStudent=st?.id||"";}
 $("learning-target").textContent=st?st.name+" · "+st.id.slice(0,8)+(st.archived?"（歷史唯讀）":""):"請先新增並選擇學生。";
 $("notes").textContent=data?.observations.filter(o=>o.student===selected).map(o=>o.note).join("／")||"尚無觀察。";
 $("results").replaceChildren();for(const a of data?.assignments.filter(a=>a.student===selected).slice().reverse()||[]){const n=element("div","");n.className="card";n.append(element("h3",a.pack.title),element("p",a.pack.question),element("p",a.answer?"原始答案："+a.answer.answer:"尚未收到答案"));$("results").append(n);}
 paintPack();const p=remember(),write=!!active()&&!busy&&data?.pilot.phase==="ACTIVE"&&!p;
 $("save-progress").disabled=!write;$("custom-prepare").disabled=!write;$("assign").disabled=!write||!draft;$("pack-choice").disabled=!write;$("progress").disabled=!write;
 $("retry-learning").hidden=!p;$("abandon-learning").hidden=!p;$("retry-learning").disabled=busy||data?.pilot.phase!=="ACTIVE";$("abandon-learning").disabled=busy;
 $("learning-pending").textContent=p?"一筆待件隔離保留；未核對不算收件。":"";
 LCNextPanel.refresh();
 if(!write)$("next-panel").querySelectorAll("button").forEach(b=>b.disabled=true);else{$("next-export").disabled=false;$("next-check").disabled=false;}
}
for(const p of Object.values(packs)){const o=element("option",p.title);o.value=p.pack_id;$("pack-choice").append(o);}
const blank=element("option","請選擇教材");blank.value="";$("pack-choice").append(blank);$("pack-choice").value="";
for(const k of ["custom-title","custom-kind","custom-instructions","custom-question"]){const f=()=>{if(custom){draft=null;source=null;custom=false;paintPack();render();}};$(k).addEventListener("input",f);$(k).addEventListener("change",f);}
attach($("custom-prepare"),async()=>{const p={pack_id:"lc_manual_"+bytes(16),version:1,kind:$("custom-kind").value,title:$("custom-title").value.trim(),instructions:$("custom-instructions").value.trim(),question:$("custom-question").value.trim()};$("pack-choice").value="";await prepare(p,null,true);});
$("pack-choice").addEventListener("change",()=>{try{const p=packs[$("pack-choice").value]||Object.values(packs).find(x=>x.pack_id===$("pack-choice").value);if(!p){draft=null;source=null;paintPack();return;}prepare(p).then(render).catch(e=>msg(e.message));}catch(e){msg(e.message);}});
$("progress").addEventListener("input",()=>{if(selected)notes.set(selected,$("progress").value);});
attach($("save-progress"),async()=>{const st=active(),note=$("progress").value.trim();if(!st||!note||note.length>1200)throw Error("請先確認學生與觀察");if(!await ask("保存 "+st.name+" · "+st.id.slice(0,8)+" 的自由學習觀察？"))return;
 await lock(async()=>{if(remember())throw Error("已有學習待件");await refresh();if(!active()||active().id!==st.id||data.pilot.phase!=="ACTIVE")throw Error("學生或權限已變更");const p={family:C.family,epoch:C.epoch,action:"observe",fields:{observation:bytes(16),student:st.id,assignment:null,answerReceipt:null,packHash:null,note,teaching:"unknown",correctness:"unknown",support:"unknown"}};localStorage.setItem(K,JSON.stringify(p));await send();if(notes.get(st.id)?.trim()===note)notes.delete(st.id);if(selected===st.id&&$("progress").value.trim()===note)$("progress").value="";});});
attach($("assign"),async()=>{const d=draft,pin=source,st=active();if(!d||!st||d.student!==st.id||pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("教材或來源已變更");if(!await ask("指派 "+d.pack.title+" · v"+d.pack.version+" 給 "+st.name+" · "+st.id.slice(0,8)+"？"))return;
 await lock(async()=>{if(remember())throw Error("已有學習待件");await refresh();if(draft!==d||!active()||active().id!==st.id||data.pilot.phase!=="ACTIVE"||pin&&!LCNext.isFresh(pin,modelState(),st.id))throw Error("來源或學生已變更，未提交");const fields={assignment:bytes(16),student:st.id,pack:d.pack,...(pin?{sourceAssignment:pin.assignment.id,sourceReceipt:pin.answer.id,sourcePackHash:pin.assignment.packHash,sourceNoteReceipt:pin.note?.id??null}:{})};localStorage.setItem(K,JSON.stringify({family:C.family,epoch:C.epoch,action:pin?"assign_followup":"assign",fields}));await send();draft=null;source=null;});});
attach($("retry-learning"),()=>lock(send));
attach($("abandon-learning"),async()=>{if(!await ask("只放棄已讀回確認尚未收件的本機學習待件？歷史不刪除。"))return;await lock(async()=>{await refresh();if(await reconcile()){msg("此筆資料已收件，保存原歷史。");return;}if(remember())localStorage.removeItem(K);msg("已放棄未收件的本機待件。");});});
LCNextPanel.launch({state:modelState,student:()=>selected,id:()=>bytes(16),pack:validPack,prepare:async(p,pin)=>{if(!active()||!LCNext.isFresh(pin,modelState(),selected))throw Error("原答已變更");await prepare(p,pin);render();}});
window.LC34Learning={validate,render,reconcile};
})();
