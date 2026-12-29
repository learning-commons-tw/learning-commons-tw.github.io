/* LC33 P1: source-bound optional learning assistance; synthetic preview, never grades or writes by itself. */
(function(root,factory){const m=factory();if(typeof module!=="undefined"&&module.exports)module.exports=m;else root.LCNext=m;})(typeof window==="undefined"?globalThis:window,function(){
"use strict";
const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join("|")===ks.slice().sort().join("|");
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function snapshot(s,student){
 const a=s.assignments.filter(x=>x.student===student).at(-1),r=a&&s.answers.find(x=>x.assignment===a.id),n=s.notes.filter(x=>x.student===student).at(-1);
 if(!s.students.some(x=>x.id===student)||!r)return null;
 return clone({student,assignment:a,answer:r,note:n||null});
}
function isFresh(pin,s,student){return pin!==null&&pin.student===student&&same(pin,snapshot(s,student));}
function request(pin,cycle){
 if(!pin||!/^[0-9a-f]{32}$/.test(cycle))throw Error("尚無可引用的原答");
 return {schema:"lc-ai-assist-request/1",synthetic:true,cycle,evidence:{ref:"original-1",material:clone(pin.assignment.pack),original_answer:pin.answer.text,observation:pin.note?.text??null},limits:["advisory_only","unknown_is_unknown","no_mastery_claim","do_not_rewrite_evidence","one_optional_draft","do_not_set_approval","optional_sort_model: material.kind=sort; model={groups:[2-4 distinct labels],items:[2-10 distinct labels]}; each label 1-45 chars; no answer_key, no executable code"],output:{schema:"lc-ai-assist-proposal/1",cycle,source_ref:"original-1",source_pack_id:pin.assignment.pack.pack_id,source_version:pin.assignment.pack.version,correctness:"unknown",reasoning:"unknown",suggestion:"一段白話建議（非確定判讀）",material:{pack_id:"new_synthetic_pack",version:1,kind:"text",title:"練習名稱",instructions:"練習說明",question:"一題"}}};
}
function proposal(raw,pin,cycle,validatePack){
 if(typeof raw!=="string"||raw.length>16000||!pin)throw Error("建議格式或長度不符");
 const x=JSON.parse(raw);
 if(!exact(x,["schema","cycle","source_ref","source_pack_id","source_version","correctness","reasoning","suggestion","material"])||x.schema!=="lc-ai-assist-proposal/1"||x.cycle!==cycle||x.source_ref!=="original-1"||x.source_pack_id!==pin.assignment.pack.pack_id||x.source_version!==pin.assignment.pack.version)throw Error("AI 建議與本次原答／教材版本不符；重新產生");
 if(!["correct","incorrect","unknown"].includes(x.correctness)||!["provided","not_explained","unknown"].includes(x.reasoning)||typeof x.suggestion!=="string"||!x.suggestion.trim()||x.suggestion.length>600)throw Error("AI 判讀必須為可選建議及明示未知");
 const p=validatePack(x.material);
 if(p.pack_id===pin.assignment.pack.pack_id&&p.version===pin.assignment.pack.version)throw Error("補充教材不得覆用原教材 ID 與版本");
 return {...x,material:p};
}
function guidance(pin,model){
 if(!pin)return null;
 const fraction=model.isScopePack(pin.assignment.pack);
 return {title:"看過原答，下一步怎麼做？",summary:"已有一次作答，尚未自動評分。先看孩子是否能用自己的話解釋；不確定就先保留。",steps:fraction?[["想法還不清楚？先用分數帶看懂原因","lc_eqf_model"],["孩子已能說明？隔一段時間再換個情境","lc_eqf_transfer"]]:[],general:fraction?"這是練習方向，不是能力判定。已教範圍及提示情況仍由家長確認。":"如果孩子卡住，可先解釋一次，再選擇新題；如果已能獨立說明，可換情境檢查。"};
}
return {snapshot,isFresh,request,proposal,guidance};
});
