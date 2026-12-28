"use strict";
// LC30 capability evidence is a conservative, parent-attested projection; not a grade-scale or mastery assessment.
const LC30_EVIDENCE=(()=>{
 const isHex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
 const exact=(q,keys)=>q&&typeof q==="object"&&!Array.isArray(q)&&Object.keys(q).sort().join(",")===keys.slice().sort().join(",");
 const fields=["observation","student","assignment","answerReceipt","packHash","note","teaching","correctness","support"];
 const field=q=>Object.fromEntries(fields.map(k=>[k,q[k]]));
 const same=(a,b)=>JSON.stringify(field(a))===JSON.stringify(field(b));
 function valid(q,assignments){
  if(!q||!isHex(q.observation,32)||!["demo-a","demo-b"].includes(q.student)||typeof q.note!=="string"||!q.note.trim()||q.note.length>1200||!["unknown","taught","not_taught"].includes(q.teaching)||!["unknown","correct","incorrect"].includes(q.correctness)||!["unknown","independent","supported"].includes(q.support))return false;
  if(q.assignment===null&&q.answerReceipt===null&&q.packHash===null)return q.correctness==="unknown"&&q.support==="unknown";
  return isHex(q.assignment,32)&&isHex(q.answerReceipt,64)&&isHex(q.packHash,64)&&assignments.some(a=>a.assignment===q.assignment&&a.student===q.student&&a.answer?.receipt===q.answerReceipt&&a.packHash===q.packHash);
 }
 function validate(v){
  if(!Array.isArray(v.observations)||v.observations.length>80)throw Error("觀察資料未驗證。");
  const ids=new Set(),receipts=new Set();
  for(const q of v.observations){
   if(!exact(q,["type","at",...fields,"receipt"])||q.type!=="observation"||!Number.isFinite(Date.parse(q.at))||!valid(q,v.assignments)||!isHex(q.receipt,64)||ids.has(q.observation)||receipts.has(q.receipt))throw Error("觀察資料未驗證。");
   ids.add(q.observation);receipts.add(q.receipt);
  }
 }
 function status(q){
  if(!q.assignment)return "progress_note";
  if(q.correctness==="incorrect")return "observed_error";
  if(q.support==="supported")return "supported_practice";
  if(q.correctness==="correct"&&q.support==="independent")return "parent_attested_independent_correct";
  return "insufficient_evidence";
 }
 const labels={progress_note:"一般進度觀察",observed_error:"家長確認有誤",supported_practice:"有協助的練習",parent_attested_independent_correct:"家長確認獨立正確（單次，非達標）",insufficient_evidence:"證據不足／獨立性未知",mixed:"多筆判讀不一致或含不確定，需另核對",unassessed:"尚未判讀"};
 function summary(v,student){
  validate(v);
  if(!["demo-a","demo-b"].includes(student))throw Error("未知學生。");
  const observations=v.observations.filter(q=>q.student===student),groups=[];
  for(const a of v.assignments.filter(a=>a.student===student&&a.answer)){
   const evidence=observations.filter(q=>q.assignment===a.assignment&&q.answerReceipt===a.answer.receipt),statuses=[...new Set(evidence.map(status))].sort();
   groups.push({pack_id:a.pack.pack_id,kind:a.pack.kind,pack_version:a.pack.version,pack_content_sha256:a.packHash,curriculum_target:"unclassified",assignment:a.assignment,answerReceipt:a.answer.receipt,classification:statuses.length>1?"mixed":statuses[0]||"unassessed",evidence:evidence.map(q=>({receipt:q.receipt,teaching:q.teaching,correctness:q.correctness,support:q.support,classification:status(q)}))});
  }
  return {schema:"LC30-minimal-evidence-v1",student,scope:"one_synthetic_student",assessment:"parent_attestations_only_not_grade_mastery",grade_alignment:"not_assessed",generalProgressNoteCount:observations.filter(q=>q.assignment===null).length,answers:groups};
 }
 // External/AI handoff intentionally drops even pseudonymous local IDs and receipt hashes.
 function portable(v,student){
  const x=summary(v,student);
  const materials=new Map();
  // Arbitrary pack_id and content hashes remain private; no unapproved curriculum mapping.
  return {schema:x.schema,scope:"one_anonymous_synthetic_student",assessment:x.assessment,grade_alignment:x.grade_alignment,generalProgressNoteCount:x.generalProgressNoteCount,answers:x.answers.map(a=>{
   if(!materials.has(a.pack_content_sha256))materials.set(a.pack_content_sha256,materials.size+1);
   return {material_ordinal:materials.get(a.pack_content_sha256),material_kind:a.kind,pack_version:a.pack_version,curriculum_target:a.curriculum_target,classification:a.classification,evidence:a.evidence.map(q=>({teaching:q.teaching,correctness:q.correctness,support:q.support,classification:q.classification}))};
  })};
 }
 return {fields,field,same,valid,validate,status,labels,summary,portable};
})();
if(typeof module!=="undefined")module.exports=LC30_EVIDENCE;
