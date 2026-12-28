"use strict";
// LC31 frozen technical allowlist. Curriculum grade is a target, never a student grade.
const LC31_CURRICULUM=(()=>{
 const registry_version="lc31-anchor-registry-v1";
 const anchors={
 "tw-math-n4-6-equivalent-fractions-v1":{code:"N-4-6",curriculum_grade:4,label:"等值分數（同一整體）",source:"https://www.naer.edu.tw/PageSyllabus?fid=52"},
 "tw-math-n3-2-multi-carry-addition-v1":{code:"N-3-2",curriculum_grade:3,label:"四位數加法（多次進位）",source:"https://market.cloud.edu.tw/resources/web/1806982"}
 };
 const fraction="tw-math-n4-6-equivalent-fractions-v1",addition="tw-math-n3-2-multi-carry-addition-v1";
 const entries=[
 [fraction,"baseline",{pack_id:"lc_eqf_check",version:1,kind:"text",title:"等值分數｜先想一想",instructions:"先不看分數帶；可以自己畫圖。假設兩張紙條一樣長。",question:"甲塗了紙條的 1/2，乙塗了另一張的 2/4。誰塗得比較多？說說你怎麼知道。"}],
 [fraction,"supported",{pack_id:"lc_eqf_model",version:1,kind:"fractions",title:"等值分數｜用分數帶找原因",instructions:"先看兩條一樣長的分數帶，每份都一樣大。試著把 B 調成 3/6，比較和 A 的 1/2 是否一樣長。",question:"為什麼格子數變了，塗到的長度卻一樣？"}],
 [fraction,"fresh_check",{pack_id:"lc_eqf_transfer",version:1,kind:"text",title:"等值分數｜換個情境",instructions:"先收起分數帶和上一題。不給提示；可以自己畫圖。假設兩個圓餅一樣大。",question:"甲吃了圓餅的 2/3，乙吃了另一個圓餅的 4/6。誰吃得比較多？說說你怎麼知道。"}],
 [fraction,"fresh_check",{pack_id:"lc_eqf_delayed_check",version:1,kind:"text",title:"等值分數｜延後新情境檢查",instructions:"兩條一樣長的布帶。請自己作答；先不看舊答案或分數帶。",question:"甲用了一條布帶的 3/5，乙用了另一條布帶的 6/10。兩人誰用得比較多？請解釋。"}],
 [addition,"baseline",{pack_id:"lc_add_carry_check",version:1,kind:"text",title:"多位數加法｜兩次進位",instructions:"先不用計算機或提示，自行列直式，說明每次進位的意思。",question:"2487 + 1358 等於多少？請列直式並解釋個位與十位如何進位。"}]
 ];
 const fields=["pack_id","version","kind","title","instructions","question"];
 function binding(p){const e=p&&Object.keys(p).length===fields.length&&entries.find(x=>fields.every(k=>p[k]===x[2][k]));return e?{anchor:e[0],stage:e[1]}:{anchor:"unclassified",stage:"unknown"};}
 const labels={unknown:"保留未知",baseline:"起始檢查",supported:"有協助活動",fresh_check:"新情境檢查",confirm_teaching:"先確認是否教過",teach_first:"先教學",supported_practice:"協助練習",fresh_no_hint_check:"安排新的無提示檢查",later_transfer_check:"稍後新情境檢查",review_conflict:"判讀不一致，先核對"};
 function actions(q){
  if(q.anchor==="unclassified"||q.stage==="unknown")return ["unknown"];
  if(q.teaching==="unknown")return ["unknown","confirm_teaching"];
  if(q.teaching==="not_taught")return ["unknown","teach_first"];
  if(q.correctness==="incorrect")return ["unknown","supported_practice","fresh_no_hint_check"];
  if(q.support!=="independent"||q.correctness!=="correct"||q.stage==="supported")return ["unknown","fresh_no_hint_check","supported_practice"];
  return ["unknown",q.stage==="fresh_check"?"later_transfer_check":"fresh_no_hint_check"];
 }
 const extra=["anchor","stage","nextAction"],has=q=>extra.some(k=>Object.prototype.hasOwnProperty.call(q,k));
 function validate(q,p){if(!has(q))return true;const b=binding(p);return extra.every(k=>Object.prototype.hasOwnProperty.call(q,k))&&q.anchor===b.anchor&&(b.stage!=="supported"||q.support!=="independent")&&[b.stage,"unknown"].includes(q.stage)&&actions(q).includes(q.nextAction);}
 function descriptor(id){return anchors[id]?{registry_version,...anchors[id]}:null;}
 function project(evidence){
  if(!evidence.length||evidence.some(q=>!has(q)))return {anchor:"unclassified",stage:"unknown",nextAction:"unknown"};
  const first=evidence[0];
  if(evidence.some(q=>["anchor","stage","nextAction","teaching","correctness","support"].some(k=>q[k]!==first[k])))return {anchor:evidence.every(q=>q.anchor===first.anchor)?first.anchor:"unclassified",stage:"unknown",nextAction:"review_conflict"};
  return {anchor:first.anchor,stage:first.stage,nextAction:first.nextAction};
 }
 return {registry_version,binding,validate,has,extra,actions,labels,descriptor,project,samples:Object.fromEntries(entries.map(x=>[x[2].pack_id,x[2]]))};
})();
if(typeof module!=="undefined")module.exports=LC31_CURRICULUM;
