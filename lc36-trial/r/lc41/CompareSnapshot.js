// Strict scope, historical prefix reconstruction, no writes. Compare with a fresh trusted owner projection.
(function(root,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else root.LC37Diff=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function compare(snapshot,live,student,ability,registry){
 if(!snapshot||snapshot.family!==live.family||snapshot.epoch!==live.epoch||snapshot.student!==student||!live.students.some(s=>s.id===student))return {code:"WRONG_SCOPE"};
 if(!Number.isInteger(snapshot.source_rows)||snapshot.source_rows<0||snapshot.source_rows>live.journalRows)return {code:"SOURCE_AHEAD_OR_UNKNOWN"};
 const kind=snapshot.schema==="lc-student-archive/1"?"archive":snapshot.schema==="lc-ability-context/1"?"ai":null;if(!kind)return {code:"BAD_SCHEMA"};
 const sameRows=snapshot.source_rows===live.journalRows,sameHead=snapshot.source_head===live.journalHead;
 if(sameRows!==sameHead)return {code:"HEAD_MISMATCH"};
 if(sameHead){const expected=ability.backup(live,student,registry,kind);return eq(snapshot,expected)?{code:"CURRENT_MATCH",newRecords:0}:{code:"CONTENT_MISMATCH"};}
 const at=snapshot.source_rows;
 const pos=live.learningPositions.filter(x=>x.seq<=at),present=(type,reference)=>pos.some(x=>x.type===type&&x.reference===reference&&x.student===student);
 const exactEnd=live.learningPositions.find(x=>x.seq===at);
 const knownHead=at===0?("LC34-FAMILY-V1|"+live.family+"|"+live.epoch):exactEnd&&["grade_set","answer","observation"].includes(exactEnd.type)?exactEnd.reference:null;
 if(knownHead!==null&&snapshot.source_head!==knownHead)return {code:"HEAD_MISMATCH"};
 const prefix={
 ...live,journalRows:at,journalHead:snapshot.source_head,learningPositions:pos.filter(x=>x.student===student),
 gradeEvents:live.gradeEvents.filter(x=>x.student===student&&present("grade_set",x.receipt)),
 assignments:live.assignments.filter(x=>x.student===student&&present(x.followup?"followup":"assign",x.assignment)).map(x=>({...x,answer:x.answer&&present("answer",x.answer.receipt)?x.answer:null})),
 observations:live.observations.filter(x=>x.student===student&&present("observation",x.receipt))
 };
 // Compute exact historical projection from current append-only source records. Missing, extra, changed or reordered records fail.
 const expected=ability.backup(prefix,student,registry,kind);
 if(!eq(snapshot,expected))return {code:"CONTENT_MISMATCH"};
 return {code:knownHead===null?"OLDER_RECORDS_MATCH_HEAD_UNPROVEN":"OLDER_PREFIX_MATCH",newRecords:live.learningPositions.filter(x=>x.student===student&&x.seq>at).length};
}
return {compare};
});
