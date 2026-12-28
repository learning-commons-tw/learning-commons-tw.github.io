/* LC28 synthetic private candidate. Evidence classification, never automatic scoring. */
(function(root,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else root.LCAbilityModel=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const AXES=[["concept","概念理解"],["reasoning","理由說明"],["application","換情境應用"]];
const RECHECK_PACK={pack_id:"lc_eqf_delayed_check",version:1,kind:"text",title:"等值分數｜延後新情境檢查",instructions:"兩條一樣長的布帶。請自己作答；先不看舊答案或分數帶。",question:"甲用了一條布帶的 3/5，乙用了另一條布帶的 6/10。兩人誰用得比較多？請解釋。"};
const SCOPE_TEMPLATES=[{"pack_id":"lc_eqf_check","version":1,"kind":"text","title":"等值分數｜先想一想","instructions":"先不看分數帶；可以自己畫圖。假設兩張紙條一樣長。","question":"甲塗了紙條的 1/2，乙塗了另一張的 2/4。誰塗得比較多？說說你怎麼知道。"},{"pack_id":"lc_eqf_model","version":1,"kind":"fractions","title":"等值分數｜用分數帶找原因","instructions":"先看兩條一樣長的分數帶，每份都一樣大。試著把 B 調成 3/6，比較和 A 的 1/2 是否一樣長。","question":"為什麼格子數變了，塗到的長度卻一樣？"},{"pack_id":"lc_eqf_transfer","version":1,"kind":"text","title":"等值分數｜換個情境","instructions":"先收起分數帶和上一題。不給提示；可以自己畫圖。假設兩個圓餅一樣大。","question":"甲吃了圓餅的 2/3，乙吃了另一個圓餅的 4/6。誰吃得比較多？說說你怎麼知道。"}];
const isScopePack=p=>[...SCOPE_TEMPLATES,RECHECK_PACK].some(q=>p&&Object.keys(p).length===6&&Object.keys(q).every(k=>p[k]===q[k]));
const SOURCE="https://www.naer.edu.tw/PageSyllabus?fid=52", SKILL="N-4-6 等值分數（僅本子技能）";
const isRecheck=p=>p&&Object.keys(p).length===6&&Object.keys(RECHECK_PACK).every(k=>p[k]===RECHECK_PACK[k]);
function sourceOf(s,student,responseId){const r=s.answers.find(x=>x.id===responseId);const a=r&&s.assignments.find(x=>x.id===r.assignment);if(!a||a.student!==student)throw Error("找不到此學生的已提交原答");if(!isScopePack(a.pack))throw Error("教材不在本次 N-4-6 等值分數子技能的精確版本白名單");return {assignment_id:a.id,pack_id:a.pack.pack_id,version:a.pack.version,kind:a.pack.kind,response_id:r.id,submitted_at:r.at,question:a.pack.question,raw:r.text};}
function assessmentLogKey(){return "lc33-synthetic-assessment-mode-v1";}
function assessmentMark(a,r){if(!isRecheck(a.pack)||r.assignment!==a.id)throw Error("非固定新題或指派不符");return {assignment_id:a.id,response_id:r.id,student:a.student,pack_id:a.pack.pack_id,version:a.pack.version,submitted_at:r.at,mode:"candidate_history_hidden_v1"};}
function contextOf(s,student,source,marks=[]){
 if(source.kind!=="text")return "interactive_help_possible";
 const a=s.assignments.find(x=>x.id===source.assignment_id), r=s.answers.find(x=>x.id===source.response_id);
 if(isRecheck(a?.pack)&&marks.some(m=>JSON.stringify(m)===JSON.stringify(assessmentMark(a,r))))return "candidate_history_hidden_v1";
 // Previously completed answers may be displayed in the original public student page.
 const other=s.answers.some(x=>x.id!==source.response_id&&Date.parse(x.at)<=Date.parse(source.submitted_at)&&s.assignments.some(z=>z.id===x.assignment&&z.student===student));
 return other?"prior_history_possible":"help_context_not_logged";
}
function review({s,student,grade,taught,entries,confirmed,id,at,marks=[]}){
 if(!s.students.some(x=>x.id===student)||!confirmed)throw Error("確認目前學生與判讀內容後才能保存");
 if(Number(grade)!==4)throw Error("目前只驗證四年級等值分數子技能，不評估其他年級");
 if(!["yes","no","unknown"].includes(taught)||!Array.isArray(entries)||entries.length!==3)throw Error("確認已教範圍與三項證據");
 const results=AXES.map(([axis,label],i)=>{
  const e=entries[i]; if(e.axis!==axis)throw Error("能力欄位錯誤");
  if(!["correct","incorrect","unknown"].includes(e.outcome)||!["none_observed","hint_used","unknown"].includes(e.hints))throw Error("正確性或提示狀態不符");
  if(e.response_id!==""&&typeof e.response_id!=="string")throw Error("來源識別無效");
  const source=e.response_id?sourceOf(s,student,e.response_id):null;
  if(!source&&(e.outcome!=="unknown"||e.hints!=="unknown"))throw Error("無原答不能確認正確性或提示");
  const exposure=source?contextOf(s,student,source,marks):"no_source";
  let status=taught==="no"?"not_taught":taught==="unknown"?"taught_unknown":"insufficient";
  if(taught==="yes"&&source&&e.outcome==="incorrect")status="observed_error";
  if(taught==="yes"&&source&&e.outcome==="correct"){
   if(e.hints==="hint_used"||exposure==="interactive_help_possible")status="supported_practice";
   else if(e.hints==="none_observed"&&exposure==="candidate_history_hidden_v1")status="one_independent_observation";
   else status="independence_unverified";
  }
  return {axis,label,status,outcome:e.outcome,hints:e.hints,exposure,source};
 });
 const next=taught==="no"?"先完成此子技能教學，再評估；不要把尚未教解讀為低能力。":taught==="unknown"?"先確認是否已教；不評定落後。":results.every(x=>x.status==="one_independent_observation")?"已有單次獨立觀察，仍需跨時間與題型補證；不要因單題判定全面掌握。":"暫不增加同型機械練習；延後一次新情境、無提示且不顯示歷史的檢查，再決定是否跳過或補救。";
 return {schema:"lc-capability-review/1",id,student,grade:4,subject:"數學",skill:SKILL,curriculum_source:SOURCE,taught,reviewed_at:at,provenance:"teacher_confirmed_synthetic_local",results,next};
}
function validateSources(record,s,marks=[]){
 if(record.schema!=="lc-capability-review/1"||!s.students.some(x=>x.id===record.student))throw Error("能力紀錄來源不存在");
 for(const r of record.results){if(r.source&&JSON.stringify(r.source)!==JSON.stringify(sourceOf(s,record.student,r.source.response_id)))throw Error("原始證據有變更／遺失。保留歷史，但不匯出當前判讀");}
 // Recalculate using stored inputs. The original historical assessment event cannot be replaced by assertion.
 const again=review({s,student:record.student,grade:record.grade,taught:record.taught,entries:record.results.map(x=>({axis:x.axis,outcome:x.outcome,hints:x.hints,response_id:x.source?.response_id||""})),confirmed:true,id:record.id,at:record.reviewed_at,marks});
 if(JSON.stringify(again)!==JSON.stringify(record))throw Error("能力證據狀態不再吻合，須重新確認");
 return record;
}
function minimal(record,s,marks=[]){
 validateSources(record,s,marks);
 return {schema:"lc-ability-context/1",synthetic:true,review_id:record.id,reviewed_at:record.reviewed_at,student_id:record.student,grade:record.grade,subject:record.subject,skill:record.skill,curriculum_source:record.curriculum_source,taught:record.taught,provenance:record.provenance,axes:record.results.map(x=>({axis:x.axis,status:x.status,teacher_outcome:x.outcome,teacher_hint_observation:x.hints,evidence_context:x.exposure,evidence:x.source?{assignment_id:x.source.assignment_id,pack_id:x.source.pack_id,version:x.source.version,response_id:x.source.response_id,submitted_at:x.source.submitted_at}:null})),next_step:record.next,limitations:["no_numeric_score","not_grade_wide_assessment","single_observation_is_not_mastery","external_help_not_technically_detected","synthetic_local_only"]};
}
return {AXES,RECHECK_PACK,scopePacks:()=>SCOPE_TEMPLATES.map(x=>({...x})),SOURCE,SKILL,isRecheck,isScopePack,sourceOf,assessmentLogKey,assessmentMark,contextOf,review,validateSources,minimal};
});
