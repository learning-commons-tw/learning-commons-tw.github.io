(function(){
"use strict";
const A=window.LC35Ability,registry=LC31_CURRICULUM,slot=key+":ability";
const labels={no_evidence:"尚無證據",unassessed:"原答未評閱",conflicting_reviews:"評閱不一致",not_taught:"家長標記尚未教",insufficient:"證據不足",observed_error:"曾觀察到錯誤",independent_fresh_attested:"新情境無提示答對（家長確認）",supported_correct:"有協助答對",independent_attested:"無提示答對（家長確認）",mixed_evidence:"有不同階段或相反證據",grade_unknown:"年級待確認",future_grade:"未到目標年級",current_grade:"當前年級",prior_grade:"較早年級"};
const reasonLabels={unknown:"原因尚未核對",explained:"家長確認能說明",partial:"只說明部分原因",not_explained:"尚不能說明原因"};
const suggestions={no_evidence:"還沒測，不是不會。找適合時機先做一題。",unassessed:"請先核對原答，記錄是否教過與有無提示。",conflicting_reviews:"先看同一原答的不同判讀，暫不下結論。",not_taught:"先教學，不作落後判定。",insufficient:"若已教過，可安排一題新情境；記錄有無提示並請孩子解釋。",observed_error:"先協助釐清不懂的概念，再做一題新檢查。",independent_fresh_attested:"之後另找新情境確認是否能持續應用。",supported_correct:"收起提示，再試新的題目並請孩子說明。",independent_attested:"請孩子換個情境解釋，避免把單次答對當精熟。",mixed_evidence:"核對不同次的紀錄、時間及提示情況；不要直接平均。"};
let pin=null,preview=null,studentPin=null;
function pending(){const x=localStorage.getItem(slot);if(!x)return null;const p=JSON.parse(x);if(p.family!==C.family||p.epoch!==C.epoch||!["grade_set","observe31","observe35"].includes(p.action)||!M.hex(p.fields?.student,32))throw Error("能力待件範圍不符");return p;}
function match(p){const old=p.action==="grade_set"?data.gradeEvents.find(e=>e.op===p.fields.op):data.observations.find(e=>e.observation===p.fields.observation);if(!old)return false;if(!Object.keys(p.fields).every(k=>old[k]===p.fields[k]))throw Error("能力待件衝突，沒有覆寫");return true;}
async function reconcile(){const p=pending();if(p&&match(p))localStorage.removeItem(slot);}
async function send(){const p=pending();if(!p)throw Error("無待件");await call(p.action,p.fields);await refresh();await reconcile();if(pending())throw Error("尚未確認收件，保留原待件");msg("能力證據已從本機合成資料核對。");}
function render(){
 const s=data?.students.find(x=>x.id===selected);
 const currentStudent=s?.id??null;
 if(studentPin!==currentStudent){window.LC36Backup?.clear();for(const field of ["ability-grade","ability-assignment","ability-note"])$(field).value="";for(const field of ["ability-teaching","ability-correctness","ability-support","ability-reasoning"])$(field).value="unknown";studentPin=currentStudent;}
 const newPin=s?C.family+"|"+C.epoch+"|"+s.id+"|"+data.journalHead:null;
 if(pin!==newPin){preview=null;$("ability-export-status").textContent="尚未準備摘要或備份。";$("ability-export").value="";$("ability-copy").disabled=true;$("ability-assignment").value="";pin=newPin;}
 $("ability-table").replaceChildren();
 $("ability-target").textContent=s?s.name+" · "+s.id.slice(0,8):"請先選學生";
 const p=s?A.profile(data,s.id):{grade:null};
 $("ability-grade-current").textContent=p.grade===null?"年級未知":p.grade+" 年級（家長設定）";
 if(s)for(const i of A.report(data,s.id,registry).items){
  const row=element("div","");row.className="card";row.append(element("h3",i.label+" · "+i.code),element("p",i.curriculum_grade+" 年級目標／"+labels[i.target_relation]),element("strong",labels[i.status]),element("p",i.evidence.length+" 筆原答；"+i.evidence.map(e=>labels[e.status]+"（"+new Date(e.at).toLocaleDateString("zh-TW")+"，作答時"+(e.answer_context.grade===null?"年級未知":e.answer_context.grade+" 年級")+"）"+(e.reviews.length?"；"+e.reviews.map(r=>reasonLabels[r.reasoning]+"（評閱時"+(r.context.grade===null?"年級未知":r.context.grade+" 年級")+"）").join("、"):"")).join("、")),element("p","下一步："+(i.target_relation==="future_grade"&&i.status==="no_evidence"?"尚未到此課綱年級，不急著測。":suggestions[i.status])+(i.code==="N-4-6"?" 比較分數時用相同大小的紙條或圓餅。":"")));$("ability-table").append(row);
 }
 const prior=$("ability-assignment").value;$("ability-assignment").replaceChildren();const blank=element("option","選擇已讀回的原答");blank.value="";$("ability-assignment").append(blank);
 for(const a of data?.assignments.filter(a=>a.student===selected&&a.answer&&registry.binding(a.pack).anchor!=="unclassified")||[]){const o=element("option",a.pack.title+" · "+a.assignment.slice(0,8));o.value=a.assignment;$("ability-assignment").append(o);}
 $("ability-assignment").value=prior;showAnswer();
 const writable=!!active()&&data.pilot.phase==="ACTIVE"&&!busy&&!pending();
 for(const id of ["ability-grade-save","ability-review","ability-grade","ability-assignment"])$(id).disabled=!writable;
 $("ability-retry").hidden=!pending();$("ability-retry").disabled=busy||data?.pilot.phase!=="ACTIVE";
 for(const id of ["ability-ai","ability-archive"])$(id).disabled=!s||busy;
 $("ability-copy").disabled=!preview||busy;$("ability-download").disabled=!preview||busy;
}
function showAnswer(){const a=data?.assignments.find(a=>a.student===selected&&a.assignment===$("ability-assignment").value&&a.answer);$("ability-original").textContent=a?"題目："+a.pack.question+"\n原答："+a.answer.answer:"先選擇原答再判讀。";}
$("ability-assignment").addEventListener("change",()=>{for(const field of ["ability-teaching","ability-correctness","ability-support","ability-reasoning"])$(field).value="unknown";$("ability-note").value="";showAnswer();});
async function write(action,fields){
 const st=active();if(!st||st.id!==fields.student)throw Error("學生已變更");
 if(!await ask("保存 "+st.name+" · "+st.id.slice(0,8)+" 的能力紀錄？這不是 AI 自動評分。"))return;
 await lock(async()=>{if(pending())throw Error("有未核對的能力待件");await refresh();if(!active()||active().id!==st.id||data.pilot.phase!=="ACTIVE")throw Error("學生或權限已變更");
 if(action==="grade_set"&&A.profile(data,st.id).revision!==fields.expectedRevision)throw Error("年級版本已變更，請重新確認");
 if(["observe31","observe35"].includes(action)&&!data.assignments.some(a=>a.student===st.id&&a.assignment===fields.assignment&&a.answer?.receipt===fields.answerReceipt&&a.packHash===fields.packHash))throw Error("原答來源變更");
 localStorage.setItem(slot,JSON.stringify({family:C.family,epoch:C.epoch,action,fields}));await send();});
}
attach($("ability-grade-save"),async()=>{const raw=$("ability-grade").value;if(!["unknown","1","2","3","4","5","6"].includes(raw)||!active())throw Error("請選擇年級");await write("grade_set",{op:bytes(16),student:selected,grade:raw==="unknown"?null:Number(raw),expectedRevision:A.profile(data,selected).revision});});
attach($("ability-review"),async()=>{const a=data?.assignments.find(a=>a.student===selected&&a.assignment===$("ability-assignment").value&&a.answer);if(!a)throw Error("請選擇原答");
 const b=registry.binding(a.pack),teaching=$("ability-teaching").value,correctness=$("ability-correctness").value,support=$("ability-support").value,note=$("ability-note").value.trim();
 const reasoning=$("ability-reasoning").value||"unknown";const nextAction="unknown",q={observation:bytes(16),student:selected,assignment:a.assignment,answerReceipt:a.answer.receipt,packHash:a.packHash,note,teaching,correctness,support,anchor:b.anchor,stage:b.stage,nextAction,reasoning};
 if(!note||note.length>1200||!registry.validate(q,a.pack))throw Error("請填寫判讀依據；有協助教材不能標記無提示");await write("observe35",q);
});
attach($("ability-retry"),()=>lock(send));
async function prepare(kind){
 const st=data?.students.find(x=>x.id===selected);if(!st)throw Error("沒有學生");
 await refresh();if(selected!==st.id||!data.students.some(x=>x.id===st.id))throw Error("學生已變更");
 const payload=A.backup(data,st.id,registry,kind),bundle={payload,sha256:await sha(JSON.stringify(payload))};
 preview={pin:C.family+"|"+C.epoch+"|"+st.id+"|"+data.journalHead,kind,bundle};pin=preview.pin;$("ability-export").value=JSON.stringify(bundle,null,2);msg("已準備單一學生資料；請先核對內容，尚未向任何外部服務傳送。");
}
function revealExport(ok){const status=$("ability-export-status");status.textContent=ok&&preview?(preview.kind==="ai"?"能力摘要已準備完成。這是能力背景，不是答案判讀，也尚未傳送給 AI。":"私人學習備份已準備完成，請勿公開或交給外部 AI。"):"未準備完成："+$("status").textContent;status.focus?.({preventScroll:true});status.scrollIntoView?.({block:"center"});}
attach($("ability-ai"),()=>prepare("ai"),revealExport);attach($("ability-archive"),()=>prepare("archive"),revealExport);
async function confirmedExport(download){const p=preview;if(!p||p.pin!==pin)throw Error("資料預覽已失效");if(!await ask((download?"下載":"複製")+(p.kind==="ai"?"此學生的去姓名能力資料？仍含穩定代號，僅合成資料可交給外部 AI。":"此學生的私人學習備份？含原答與觀察，請保存到你自己的私人空間，不可公開。")))return;
 await refresh();const now=C.family+"|"+C.epoch+"|"+selected+"|"+data.journalHead;if(now!==p.pin){preview=null;throw Error("來源有新資料，請重新準備");}
 const content=JSON.stringify(p.bundle,null,2);
 if(download){try{const u=URL.createObjectURL(new Blob([content],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download=(p.kind==="ai"?"AI能力摘要_僅合成_":"私人學習備份_勿上傳_")+selected.slice(0,8)+"_"+p.bundle.payload.source_head.slice(0,12)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);msg("已要求下載；若瀏覽器未儲存，請使用複製備援。");}catch(_){$("ability-export").select();msg("無法下載，請複製內容至私人檔案。");}return;}
 try{await navigator.clipboard.writeText(content);}catch(_){$("ability-export").select();msg("剪貼簿不可用，請複製選取內容。");}
}
attach($("ability-copy"),()=>confirmedExport(false),revealExport);attach($("ability-download"),()=>confirmedExport(true),revealExport);
window.LC35Panel={render,reconcile,validate:v=>A.validate(v,C)};
})();
