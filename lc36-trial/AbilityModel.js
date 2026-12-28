// LC35: evidence coverage only; grade target != attained grade. No AI-generated score.
(function(root,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else root.LC35Ability=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
const hex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
const anchors=["tw-math-n3-2-multi-carry-addition-v1","tw-math-n4-6-equivalent-fractions-v1"];
const date=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
function validate(v,C){
 if(v.family!==C.family||v.epoch!==C.epoch||!Array.isArray(v.gradeEvents)||v.gradeEvents.length>80||!Number.isSafeInteger(v.journalRows)||v.journalRows<0||v.journalRows>80||!(v.journalRows===0?v.journalHead==="LC34-FAMILY-V1|"+C.family+"|"+C.epoch:hex(v.journalHead,64)))throw Error("能力資料來源不符");
 const ops=new Set(),counts=new Map();
 if(!Array.isArray(v.learningPositions)||v.learningPositions.length>v.journalRows)throw Error("證據位置缺失");
 const positions=new Set(),refs=new Set();
 for(const x of v.learningPositions){
  if(!exact(x,["type","student","reference","seq"])||!["grade_set","assign","followup","answer","observation"].includes(x.type)||!v.students.some(s=>s.id===x.student)||!Number.isInteger(x.seq)||x.seq<1||x.seq>v.journalRows||positions.has(x.seq)||refs.has(x.type+"|"+x.reference)||!hex(x.reference,["assign","followup"].includes(x.type)?32:64))throw Error("證據位置不符");
  positions.add(x.seq);refs.add(x.type+"|"+x.reference);
 }
 const expected=[...v.gradeEvents.map(e=>["grade_set",e.student,e.receipt]),...v.observations.map(e=>["observation",e.student,e.receipt]),...v.assignments.flatMap(a=>[[a.followup?"followup":"assign",a.student,a.assignment],...(a.answer?[["answer",a.student,a.answer.receipt]]:[])])];
 if(expected.length!==v.learningPositions.length||expected.some(([type,student,reference])=>!v.learningPositions.some(x=>x.type===type&&x.student===student&&x.reference===reference)))throw Error("證據位置未與原件對齊");
 
 for(const e of v.gradeEvents){
  if(!exact(e,["type","at","op","student","grade","expectedRevision","receipt"])||e.type!=="grade_set"||!date(e.at)||!hex(e.op,32)||ops.has(e.op)||!v.students.some(s=>s.id===e.student)||!hex(e.receipt,64)||!(e.grade===null||Number.isInteger(e.grade)&&e.grade>=1&&e.grade<=6)||e.expectedRevision!==(counts.get(e.student)||0))throw Error("年級紀錄不符");
  counts.set(e.student,e.expectedRevision+1);ops.add(e.op);
 }
 return v;
}
function profile(v,student){const list=v.gradeEvents.filter(e=>e.student===student);return {grade:list.at(-1)?.grade??null,revision:list.length,receipt:list.at(-1)?.receipt??null};}
function atGrade(v,student,type,reference,target){
 const pos=v.learningPositions.find(x=>x.type===type&&x.student===student&&x.reference===reference);if(!pos)throw Error("證據位置缺失");
 const past=v.gradeEvents.filter(e=>e.student===student&&v.learningPositions.find(x=>x.type==="grade_set"&&x.reference===e.receipt&&x.student===student).seq<pos.seq);
 const g=past.at(-1),grade=g?.grade??null;
 return {seq:pos.seq,grade,grade_revision:past.length,grade_receipt:g?.receipt??null,relation:grade===null?"grade_unknown":target>grade?"future_grade":target===grade?"current_grade":"prior_grade"};
}
function report(v,student,registry){
 if(!v.students.some(s=>s.id===student))throw Error("學生未核對");
 const p=profile(v,student),items=anchors.map(anchor=>{
  const d=registry.descriptor(anchor),a=v.assignments.filter(x=>x.student===student&&registry.binding(x.pack).anchor===anchor),evidence=[];
  for(const a1 of a){
   if(!a1.answer)continue;
   const reviews=v.observations.filter(q=>q.student===student&&q.assignment===a1.assignment&&q.answerReceipt===a1.answer.receipt&&q.packHash===a1.packHash&&q.anchor===anchor&&registry.validate(q,a1.pack));
   let status="unassessed";
   if(reviews.length){
    const signatures=new Set(reviews.map(x=>[x.teaching,x.correctness,x.support,x.stage,x.reasoning??"unknown"].join("|")));
    if(signatures.size>1)status="conflicting_reviews";
    else {const q=reviews[0];if(q.teaching==="not_taught")status="not_taught";else if(q.teaching!=="taught"||q.correctness==="unknown")status="insufficient";
      else if(q.correctness==="incorrect")status="observed_error";
      else if(q.support==="independent"&&q.stage==="fresh_check")status="independent_fresh_attested";
      else if(q.support==="supported"||q.stage==="supported")status="supported_correct";
      else if(q.support==="independent")status="independent_attested";
      else status="insufficient";}
   }
   evidence.push({assignment:a1.assignment,answer_receipt:a1.answer.receipt,pack_hash:a1.packHash,pack_id:a1.pack.pack_id,pack_version:a1.pack.version,stage:registry.binding(a1.pack).stage,at:a1.answer.at,status,assignment_context:atGrade(v,student,a1.followup?"followup":"assign",a1.assignment,d.curriculum_grade),answer_context:atGrade(v,student,"answer",a1.answer.receipt,d.curriculum_grade),reviews:reviews.map(q=>({receipt:q.receipt,context:atGrade(v,student,"observation",q.receipt,d.curriculum_grade),teaching:q.teaching,correctness:q.correctness,support:q.support,stage:q.stage,reasoning:q.reasoning??"unknown",at:q.at})),review_receipts:reviews.map(q=>q.receipt)});
  }
  const statuses=[...new Set(evidence.map(e=>e.status))];
  // Older contrary evidence is not overwritten by a later good answer.
  return {anchor,...d,target_relation:p.grade===null?"grade_unknown":d.curriculum_grade>p.grade?"future_grade":d.curriculum_grade===p.grade?"current_grade":"prior_grade",status:statuses.length===0?"no_evidence":statuses.length===1?statuses[0]:"mixed_evidence",evidence};
 });
 return {grade:p.grade,grade_receipt:p.receipt,as_of_grade_revision:p.revision,registry_version:registry.registry_version,scope:"two_pinned_math_targets_only",mastery:"not_assessed",items};
}
function backup(v,student,registry,kind){
 const st=v.students.find(s=>s.id===student);if(!st)throw Error("學生不存在");
 const base={schema:kind==="ai"?"lc-ability-context/1":"lc-student-archive/1",family:v.family,epoch:v.epoch,student,source_head:v.journalHead,source_rows:v.journalRows,snapshot_scope:"one_student_one_epoch_read_only",source_authenticity:"not_proven_by_checksum",latest_status:"as_of_source_head_not_live",included_positions:v.learningPositions.filter(x=>x.student===student).filter(x=>kind==="archive"||x.type==="grade_set"||v.assignments.some(a=>a.student===student&&registry.binding(a.pack).anchor!=="unclassified"&&(x.reference===a.assignment||x.reference===a.answer?.receipt||v.observations.some(q=>q.receipt===x.reference&&q.assignment===a.assignment&&q.student===student&&q.answerReceipt===a.answer?.receipt&&q.packHash===a.packHash&&q.anchor===registry.binding(a.pack).anchor&&registry.validate(q,a.pack))))),analysis:report(v,student,registry)};
 base.included_receipt_count=base.included_positions.length;
 if(kind==="ai")return base;
 if(kind!=="archive")throw Error("格式錯誤");
 // Learning archive only: no device state, credentials, endpoints or other students. Not an operational restore.
 return {...base,grade_history:v.gradeEvents.filter(e=>e.student===student).map(({grade,at,receipt,expectedRevision})=>({grade,at,receipt,expectedRevision})),observations:v.observations.filter(e=>e.student===student).map(({observation,assignment,answerReceipt,packHash,note,teaching,correctness,support,anchor,stage,nextAction,reasoning,at,receipt})=>({observation,assignment,answerReceipt,packHash,note,teaching,correctness,support,...(anchor===undefined?{}:{anchor,stage,nextAction}),...(reasoning===undefined?{}:{reasoning}),at,receipt})),assignments:v.assignments.filter(a=>a.student===student).map(({assignment,pack,packHash,at,answer,followup})=>({assignment,pack,packHash,at,answer:answer?{answer:answer.answer,at:answer.at,receipt:answer.receipt}:null,...(followup?{followup}:{})}))};
}
return{validate,profile,report,backup};
});
