// Read-only archive preview. No writes, no restoration of credentials, no upload.
(function(){
"use strict";
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
let displayed=null;
function clear(){displayed=null;for(const n of ["archive-file","archive-paste"])$(n).value="";$("archive-status").textContent="";$("archive-result").replaceChildren();}
async function verify(bundle,target){
 if(!exact(bundle,["payload","sha256"])||!M.hex(bundle.sha256,64)||await sha(JSON.stringify(bundle.payload))!==bundle.sha256)throw Error("內容校驗不符，不顯示資料。");
 const p=bundle.payload;
 if(!p||p.family!==target.family||p.epoch!==target.epoch||p.student!==target.student||!["lc-ability-context/1","lc-student-archive/1"].includes(p.schema)||p.snapshot_scope!=="one_student_one_epoch_read_only"||p.source_authenticity!=="not_proven_by_checksum"||p.latest_status!=="as_of_source_head_not_live")throw Error("不是目前家庭／學生的快照，不顯示資料。");
 const rows=p.source_rows;if(!Number.isInteger(rows)||rows<0||rows>80||!(rows===0?p.source_head==="LC34-FAMILY-V1|"+p.family+"|"+p.epoch:M.hex(p.source_head,64))||!Array.isArray(p.included_positions)||p.included_positions.length!==p.included_receipt_count||p.included_positions.length>rows)throw Error("來源範圍不符");
 const seqs=new Set(),refs=new Set();for(const e of p.included_positions){if(!exact(e,["type","student","reference","seq"])||e.student!==p.student||!Number.isInteger(e.seq)||e.seq<1||e.seq>rows||seqs.has(e.seq)||!["grade_set","assign","followup","answer","observation"].includes(e.type)||!M.hex(e.reference,["assign","followup"].includes(e.type)?32:64)||refs.has(e.type+"|"+e.reference))throw Error("來源位置不符");seqs.add(e.seq);refs.add(e.type+"|"+e.reference);}
 const has=(t,r)=>refs.has(t+"|"+r);
 const a=p.analysis;if(!a||a.mastery!=="not_assessed"||a.scope!=="two_pinned_math_targets_only"||!Array.isArray(a.items)||a.items.length!==2||a.grade_receipt!==null&&!has("grade_set",a.grade_receipt))throw Error("能力摘要不符");
 const ids=new Set();for(const i of a.items){if(!LC31_CURRICULUM.descriptor(i.anchor)||ids.has(i.anchor)||!Array.isArray(i.evidence))throw Error("課綱與證據不符");ids.add(i.anchor);for(const e of i.evidence){if(!(has("assign",e.assignment)||has("followup",e.assignment))||!has("answer",e.answer_receipt)||!Array.isArray(e.review_receipts)||e.review_receipts.some(r=>!has("observation",r)))throw Error("證據引用不符");}}
 if(p.schema==="lc-student-archive/1"){
  if(!Array.isArray(p.assignments)||!Array.isArray(p.observations)||!Array.isArray(p.grade_history))throw Error("私人備份內容缺漏");
  const seen=new Set();for(const x of p.assignments){if(seen.has(x.assignment)||!has(x.followup?"followup":"assign",x.assignment)||await sha(JSON.stringify(x.pack))!==x.packHash||x.answer!==null&&(!has("answer",x.answer.receipt)||typeof x.answer.answer!=="string"))throw Error("教材或原答校驗不符");seen.add(x.assignment);}
  for(const q of p.observations){if(!has("observation",q.receipt)||typeof q.note!=="string"||q.assignment!==null&&!p.assignments.some(x=>x.assignment===q.assignment&&x.packHash===q.packHash&&x.answer?.receipt===q.answerReceipt))throw Error("觀察引用不符");}
  for(const g of p.grade_history)if(!has("grade_set",g.receipt))throw Error("年級歷史不符");
 }else if("assignments" in p||"observations" in p||"grade_history" in p)throw Error("AI 摘要不應包含私人原答");
 return p;
}
attach($("archive-check"),async()=>{
 const status=$("archive-status"),result=$("archive-result");displayed=null;result.replaceChildren();status.textContent="";
 const st=data?.students.find(s=>s.id===selected);if(!st){status.textContent="請先選擇學生。";return;}
 const pin={family:C.family,epoch:C.epoch,student:st.id};
 try{
  const file=$("archive-file").files?.[0],text=$("archive-paste").value.trim();if(file&&text)throw Error("請只選一種輸入方式");const raw=file?(file.size>2000000?null:await file.text()):text;if(!raw||raw.length>2000000)throw Error("檔案空白或過大");
  const p=await verify(JSON.parse(raw),pin);
  if(selected!==pin.student)throw Error("學生已變更，停止查看");
  // Latest comparison is from a fresh readback, but no writes.
  await refresh();if(selected!==pin.student||!data.students.some(x=>x.id===pin.student))throw Error("學生已變更，停止查看");
  const cmp=window.LC37Diff.compare(p,data,pin.student,window.LC35Ability,LC31_CURRICULUM);
  if(!["CURRENT_MATCH","OLDER_PREFIX_MATCH","OLDER_RECORDS_MATCH_HEAD_UNPROVEN"].includes(cmp.code))throw Error("與本次原始紀錄比對不符（"+cmp.code+"），不顯示快照內容。");
  status.textContent=(cmp.code==="CURRENT_MATCH"?"與此次讀回的單生資料完整一致。":cmp.code==="OLDER_PREFIX_MATCH"?"舊快照：原始紀錄與可核對的歷史 head 相符。":"舊快照：原始紀錄相符，但歷史 head 無法獨立核對。")+" 此後 "+cmp.newRecords+" 個單生學習事件。唯讀、不匯回，也不證明帳號或目前最新。";
  displayed={student:selected,head:data.journalHead};
  result.append(element("h3",p.schema==="lc-student-archive/1"?"私人學習備份（勿上傳）":"AI 能力摘要（僅合成資料可分享）"));
  result.append(element("p","年級："+(p.analysis.grade??"未知")+"；資料位置："+p.source_rows+"；來源："+p.source_head.slice(0,12)));
  for(const i of p.analysis.items)result.append(element("p",LC31_CURRICULUM.descriptor(i.anchor).label+"： "+i.evidence.length+" 筆原答，未認證整體精熟。"));
  if(p.schema==="lc-student-archive/1"){for(const a of p.assignments)result.append(element("h4",a.pack.title),element("p",a.pack.question),element("p",a.answer?"原答："+a.answer.answer:"尚無原答"));for(const q of p.observations)result.append(element("p","觀察："+q.note));}
 }catch(e){result.replaceChildren();status.textContent=e.message;}
});
function onData(){if(displayed&&(!data||selected!==displayed.student||data.journalHead!==displayed.head)){displayed=null;$("archive-result").replaceChildren();$("archive-status").textContent="讀回資料已變更，請重新核對舊快照；尚未匯回。";}}
window.LC36Backup={clear,verify,onData};
})();
