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

// LC28 synthetic-only pure journal protocol; shared by GAS and local fixture.
// No real credentials, network calls, arbitrary Drive targets, or production policy.
const LC28_VERSION = 3;
const LC34_MAX_STUDENTS=32;
const LC28_ACTIONS = {
  owner_read:[], grade_set:["op","student","grade","expectedRevision"], roster_add:["op","student","name"], roster_rename:["op","student","name","expectedRevision"], roster_archive:["op","student","expectedRevision"], approve_device:["student","device","verificationCode"], pair_status:[], ticket:["student","label","ticketId","ticketHash"], cancel_ticket:["ticketId"], enroll:["ticket","device","student"], revoke:["device"],
  assign:["assignment","student","pack"], assign_followup:["assignment","student","pack","sourceAssignment","sourceReceipt","sourcePackHash","sourceNoteReceipt"], student_read:[], submit:["assignment","op","answer"],
  observe:["observation","student","assignment","answerReceipt","packHash","note","teaching","correctness","support"], observe31:["observation","student","assignment","answerReceipt","packHash","note","teaching","correctness","support",...LC31_CURRICULUM.extra], observe35:["observation","student","assignment","answerReceipt","packHash","note","teaching","correctness","support",...LC31_CURRICULUM.extra,"reasoning"]
};
function lc28Exact_(x,fields){ return x && typeof x==="object" && !Array.isArray(x) && Object.keys(x).sort().join(",")===fields.slice().sort().join(","); }
function lc28Hex_(x,n){return typeof x==="string" && x.length===n && /^[a-f0-9]+$/.test(x);}
function lc28String_(x,max){return typeof x==="string"&&x.length>=1&&x.length<=max&&x.trim().length>0;}
function lc34Family_(c){return !!c&&lc28Hex_(c.tag,32)&&Number.isSafeInteger(c.epoch)&&c.epoch===1;}
function lc34Endpoint_(x){return typeof x==="string"&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,300}\/exec$/.test(x);}
function lc34Connection_(p,c){try{const e=JSON.parse(p.getProperty("LC34_ENDPOINTS")||"null");return lc28Exact_(e,["family","epoch","owner_url","student_url"])&&lc34Matches_(e,c)&&lc34Endpoint_(e.owner_url)&&lc34Endpoint_(e.student_url)&&e.owner_url!==e.student_url?e:null;}catch(_){return null;}}
function lc34Matches_(q,c){return lc34Family_(c)&&q.family===c.tag&&q.epoch===c.epoch;}
function lc34PairCode_(d,hash){return hash("LC34-PAIR|"+d.device+"|"+d.capHash+"|"+d.enrollmentReceipt).slice(0,8);}
function lc34Genesis_(c){if(!lc34Family_(c))throw Error("BAD_FAMILY");return "LC34-FAMILY-V1|"+c.tag+"|"+c.epoch;}
function lc28Student_(x,s){return lc28Hex_(x,32)&&s.students.some(y=>y.id===x&&!y.archived);}
function lc34Name_(x){return lc28String_(x,32)&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x);}
function lc34RosterFields_(q){
 const f={op:q.op,student:q.student};
 if(q.action!=="roster_archive")f.name=q.name;
 if(q.action!=="roster_add")f.expectedRevision=q.expectedRevision;
 return f;
}
function lc34RosterValid_(s,action,q){
 if(!lc28Hex_(q.op,32)||!lc28Hex_(q.student,32))return false;
 if(action==="roster_add")return lc34Name_(q.name)&&s.students.length<LC34_MAX_STUDENTS&&!s.students.some(x=>x.id===q.student);
 const st=s.students.find(x=>x.id===q.student&&!x.archived);
 return !!st&&Number.isSafeInteger(q.expectedRevision)&&q.expectedRevision===st.revision&&(action==="roster_archive"||action==="roster_rename"&&lc34Name_(q.name));
}
function lc38SortModel_(m){
      const labels=(xs,min,max)=>Array.isArray(xs)&&xs.length>=min&&xs.length<=max&&new Set(xs).size===xs.length&&xs.every(s=>typeof s==="string"&&s===s.trim()&&s.length>=1&&s.length<=45&&!/[\x00-\x1f\x7f]/.test(s));
      if(!lc28Exact_(m,["groups","items"])||!labels(m.groups,2,4)||!labels(m.items,2,10))return null;
      return {groups:m.groups.slice(),items:m.items.slice()};
    }
    function lc28Pack_(x){
  if(!lc28Exact_(x,["pack_id","version","kind","title","instructions","question",...(x&&x.kind==="sort"?["model"]:[])])||
      typeof x.pack_id!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(x.pack_id)||
      !Number.isInteger(x.version)||x.version<1||x.version>100000||
      !["text","fractions","buoyancy","sort"].includes(x.kind)||
      !lc28String_(x.title,80)||!lc28String_(x.instructions,1500)||!lc28String_(x.question,600))return null;
  const model=x.kind==="sort"?lc38SortModel_(x.model):null;if(x.kind==="sort"&&!model)return null;
    return {pack_id:x.pack_id,version:x.version,kind:x.kind,title:x.title,instructions:x.instructions,question:x.question,...(model?{model}:{})};
}
function lc28PayloadHash_(x,hash,c){return hash(JSON.stringify({family:c.tag,epoch:c.epoch,student:x.student,device:x.device,assignment:x.assignment,op:x.op,answer:x.answer}));}
function lc28Eq_(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function lc28Reply_(rid,code,data){return {v:LC28_VERSION,rid,code,...(data===undefined?{}:{data})};}
function lc28Assert_(x){if(!x)throw Error("BAD_JOURNAL");}
// LC30 evidence extension: free notes allowed before assignment, classification only on exact answer receipt.
function lc30Observation_(q,s){
  if(Object.prototype.hasOwnProperty.call(q,"reasoning")&&(!["unknown","explained","partial","not_explained"].includes(q.reasoning)||!LC31_CURRICULUM.has(q)||q.assignment===null))return false;
  if(!lc28Hex_(q.observation,32)||!lc28Student_(q.student,s)||!lc28String_(q.note,1200)||!["unknown","taught","not_taught"].includes(q.teaching)||!["unknown","correct","incorrect"].includes(q.correctness)||!["unknown","independent","supported"].includes(q.support))return false;
  if(q.assignment===null&&q.answerReceipt===null&&q.packHash===null)return q.correctness==="unknown"&&q.support==="unknown"&&LC31_CURRICULUM.validate(q,null);
  if(!lc28Hex_(q.assignment,32)||!lc28Hex_(q.answerReceipt,64)||!lc28Hex_(q.packHash,64))return false;
  const answer=s.answers.find(x=>x.assignment===q.assignment&&x.student===q.student&&x.receipt===q.answerReceipt);
  return !!answer&&s.assignments.some(a=>a.assignment===q.assignment&&a.student===q.student&&a.packHash===q.packHash&&LC31_CURRICULUM.validate(q,a.pack));
}
function lc30ObservationFields_(q){return {observation:q.observation,student:q.student,assignment:q.assignment,answerReceipt:q.answerReceipt,packHash:q.packHash,note:q.note,teaching:q.teaching,correctness:q.correctness,support:q.support,...(LC31_CURRICULUM.has(q)?Object.fromEntries(LC31_CURRICULUM.extra.map(k=>[k,q[k]])): {}),...(Object.prototype.hasOwnProperty.call(q,"reasoning")?{reasoning:q.reasoning}:{})};}
function lc33FollowupFields_(q){return {sourceAssignment:q.sourceAssignment,sourceReceipt:q.sourceReceipt,sourcePackHash:q.sourcePackHash,sourceNoteReceipt:q.sourceNoteReceipt};}
function lc33FollowupSource_(q,s){
 if(!lc28Student_(q.student,s)||!lc28Hex_(q.sourceAssignment,32)||!lc28Hex_(q.sourceReceipt,64)||!lc28Hex_(q.sourcePackHash,64)||!(q.sourceNoteReceipt===null||lc28Hex_(q.sourceNoteReceipt,64)))return false;
 const a=s.assignments.filter(x=>x.student===q.student).at(-1);
 const r=s.answers.find(x=>x.assignment===q.sourceAssignment&&x.student===q.student);
 const n=s.observations.filter(x=>x.student===q.student).at(-1);
 return !!a&&a.assignment===q.sourceAssignment&&a.packHash===q.sourcePackHash&&!!r&&r.receipt===q.sourceReceipt&&(n?.receipt??null)===q.sourceNoteReceipt;
}
function lc35Positions_(rows){
 return rows.flatMap((row,i)=>{const e=JSON.parse(row[0]);return ["grade_set","assign","followup","answer","observation"].includes(e.type)?[{type:e.type,student:e.student,reference:e.type==="assign"||e.type==="followup"?e.assignment:row[1],seq:i+1}]:[];});
}
function lc35GradeFields_(q){return {op:q.op,student:q.student,grade:q.grade,expectedRevision:q.expectedRevision};}
function lc35GradeValid_(q,s){return lc28Student_(q.student,s)&&lc28Hex_(q.op,32)&&(q.grade===null||Number.isInteger(q.grade)&&q.grade>=1&&q.grade<=6)&&q.expectedRevision===s.gradeEvents.filter(x=>x.student===q.student).length;}
function lc28Initial_(){return {students:[],gradeEvents:[],rosterOps:[],tickets:[],devices:[],assignments:[],answers:[],observations:[]};}
function lc28Apply_(s,e,hash){
  lc28Assert_(e&&lc28String_(e.at,40)&&Number.isFinite(Date.parse(e.at)));
  if(e.type==="grade_set"){
    lc28Assert_(lc28Exact_(e,["type","at","op","student","grade","expectedRevision"])&&lc35GradeValid_(e,s)&&!s.gradeEvents.some(x=>x.op===e.op));
    s.gradeEvents.push(e);
  }else if(["roster_add","roster_rename","roster_archive"].includes(e.type)){
    const q={action:e.type,...e},fields=lc34RosterFields_(q);
    lc28Assert_(lc28Exact_(e,["type","at",...Object.keys(fields)])&&lc34RosterValid_(s,e.type,q)&&!s.rosterOps.some(x=>x.op===e.op));
    if(e.type==="roster_add")s.students.push({id:e.student,name:e.name,revision:1,archived:false});
    else {
      const st=s.students.find(x=>x.id===e.student);st.revision++;
      if(e.type==="roster_rename")st.name=e.name;
      else {
        st.archived=true;
        // Archive is append-only. Never erase historical events or rebind old devices/tickets.
        for(const d of s.devices.filter(x=>x.student===st.id))d.revoked=true;
        for(const t of s.tickets.filter(x=>x.student===st.id&&!x.device))t.cancelled=true;
      }
    }
    s.rosterOps.push({type:e.type,...fields});
  }else if(e.type==="ticket"){
    lc28Assert_(lc28Exact_(e,["type","at","student","label","ticketId","ticketHash","expires"])&&lc28Student_(e.student,s)&&lc28String_(e.label,32)&&lc28Hex_(e.ticketId,32)&&lc28Hex_(e.ticketHash,64)&&Number.isInteger(e.expires)&&e.expires>Date.parse(e.at)&&e.expires<=Date.parse(e.at)+120000&&!s.tickets.some(t=>t.ticketId===e.ticketId||t.ticketHash===e.ticketHash));
    for(const t of s.tickets.filter(x=>x.student===e.student&&!x.cancelled&&!x.device&&x.expires>Date.parse(e.at)))t.cancelled=true;
    s.tickets.push({...e,device:null,cancelled:false});
  }else if(e.type==="cancel_ticket"){
    lc28Assert_(lc28Exact_(e,["type","at","ticketId"]));const t=s.tickets.find(t=>t.ticketId===e.ticketId);lc28Assert_(t&&!t.cancelled&&!t.device);t.cancelled=true;
  }else if(e.type==="enroll"){
    const t=s.tickets.find(t=>t.ticketId===e.ticketId);
    lc28Assert_(lc28Exact_(e,["type","at","ticketId","student","label","device","capHash"])&&t&&!t.cancelled&&!t.device&&lc28Student_(e.student,s)&&e.student===t.student&&e.label===t.label&&Date.parse(e.at)>=Date.parse(t.at)&&Date.parse(e.at)<t.expires&&lc28Hex_(e.device,32)&&lc28Hex_(e.capHash,64)&&!s.devices.some(d=>d.device===e.device||d.capHash===e.capHash));
    // The ticket consumption AND enrollment are represented by the exact same immutable event.
    t.device=e.device;s.devices.push({student:e.student,label:e.label,device:e.device,capHash:e.capHash,ticketId:e.ticketId,revoked:false,approved:false});
  }else if(e.type==="approve_device"){
    const d=s.devices.find(x=>x.device===e.device&&x.student===e.student);
    lc28Assert_(lc28Exact_(e,["type","at","student","device"])&&d&&!d.revoked&&!d.approved&&lc28Student_(e.student,s));d.approved=true;
  }else if(e.type==="revoke"){
    lc28Assert_(lc28Exact_(e,["type","at","device"]));let d=s.devices.find(d=>d.device===e.device);
    lc28Assert_(d&&!d.revoked);d.revoked=true;
  }else if(e.type==="assign"||e.type==="followup"){
    const p=lc28Pack_(e.pack),follow=e.type==="followup";
    lc28Assert_(lc28Exact_(e,["type","at","student","assignment","pack",...(follow?["sourceAssignment","sourceReceipt","sourcePackHash","sourceNoteReceipt"]:[])])&&p&&lc28Eq_(p,e.pack)&&(!follow||lc33FollowupSource_(e,s))&&lc28Student_(e.student,s)&&lc28Hex_(e.assignment,32)&&!s.assignments.some(a=>a.assignment===e.assignment));
    lc28Assert_(!s.assignments.some(a=>a.pack.pack_id===p.pack_id&&a.pack.version===p.version&&!lc28Eq_(a.pack,p)));
    s.assignments.push({...e,packHash:hash(JSON.stringify(p))});
  }else if(e.type==="answer"){
    let a=s.assignments.find(a=>a.assignment===e.assignment),d=s.devices.find(d=>d.device===e.device);
    lc28Assert_(lc28Exact_(e,["type","at","student","device","assignment","op","answer"])&&a&&d&&!d.revoked&&d.approved&&lc28Student_(e.student,s)&&a.student===e.student&&d.student===e.student&&lc28Hex_(e.op,64)&&e.op.startsWith(e.device)&&lc28String_(e.answer,2000)&&!s.answers.some(x=>x.op===e.op||x.assignment===e.assignment));
    s.answers.push(e);
  }else if(e.type==="observation"){
    lc28Assert_(lc28Exact_(e,["type","at","observation","student","assignment","answerReceipt","packHash","note","teaching","correctness","support",...(LC31_CURRICULUM.has(e)?LC31_CURRICULUM.extra:[]),...(Object.prototype.hasOwnProperty.call(e,"reasoning")?["reasoning"]:[])])&&lc30Observation_(e,s)&&!s.observations.some(x=>x.observation===e.observation));
    s.observations.push(e);
  }else throw Error("BAD_JOURNAL");
}
function lc28Replay_(rows,hash,c){
  lc28Assert_(Array.isArray(rows)&&rows.length<=80);const s=lc28Initial_();let prev=lc34Genesis_(c);
  for(const row of rows){
    lc28Assert_(Array.isArray(row)&&row.length===2&&typeof row[0]==="string"&&lc28Hex_(row[1],64)&&hash(prev+"|"+row[0])===row[1]);
    const event=JSON.parse(row[0]);lc28Assert_(JSON.stringify(event)===row[0]);
    lc28Apply_(s,event,hash);if(event.type==="grade_set")s.gradeEvents.at(-1).receipt=row[1]; if(event.type==="answer")s.answers.at(-1).receipt=row[1]; if(event.type==="enroll")s.devices.at(-1).enrollmentReceipt=row[1]; if(event.type==="observation")s.observations.at(-1).receipt=row[1]; if(["roster_add","roster_rename","roster_archive"].includes(event.type))s.rosterOps.at(-1).receipt=row[1];
    prev=row[1];
  }
  return {state:s,prev};
}
function lc28Handle_(raw,env){
  let rid=null;
  try{
    if(typeof raw!=="string"||raw.length>12000)return lc28Reply_(rid,"DENIED");
    let q;try{q=JSON.parse(raw)}catch(_){return lc28Reply_(rid,"DENIED");}
    if(q&&lc28Hex_(q.rid,32))rid=q.rid;
    const f=q&&typeof q.action==="string"&&Object.prototype.hasOwnProperty.call(LC28_ACTIONS,q.action)?LC28_ACTIONS[q.action]:null;
    if(!f||!lc28Exact_(q,["v","rid","cap","family","epoch","action",...f])||q.v!==LC28_VERSION||!rid||!lc28Hex_(q.cap,64)||JSON.stringify(q)!==raw)return lc28Reply_(rid,"DENIED");
    const cfg=env.config(), now=env.now();
    if(!lc34Matches_(q,cfg)||cfg.revoked||!Number.isFinite(cfg.until)||now>=cfg.until||!lc28Hex_(cfg.adminHash,64))return lc28Reply_(rid,"DENIED");
    const rows=env.rows(), replay=lc28Replay_(rows,env.hash,cfg),s=replay.state;
    const capHash=env.hash(q.cap), isAdmin=capHash===cfg.adminHash;
    const dev=s.devices.find(d=>!d.revoked&&lc28Student_(d.student,s)&&d.capHash===capHash);
    const isEnroll=q.action==="enroll";
    const owner=["owner_read","ticket","cancel_ticket","revoke","assign","assign_followup","observe","observe31","observe35","roster_add","roster_rename","roster_archive","approve_device","grade_set"].includes(q.action);
    if(!isEnroll){
      if(!isAdmin&&!dev)return lc28Reply_(rid,"DENIED");
      if(owner!==isAdmin||(!owner&&(!dev||(!dev.approved&&q.action!=="pair_status"))))return lc28Reply_(rid,"DENIED");
      if(!env.takeRequest())return lc28Reply_(rid,"DENIED");
    }
    // Enrollment has its own trusted ticket check before quota consumption. No credential in URL.

    function append(e){
      // Validate prospective event before any persistence and verify append by readback.
      lc28Apply_(s,e,env.hash);const content=JSON.stringify(e), ch=env.hash(replay.prev+"|"+content),row=[content,ch];
      if(rows.length>=80)throw Error("CAPACITY");
      env.append(row);
      const after=env.rows();lc28Assert_(lc28Eq_(after,rows.concat([row])));lc28Replay_(after,env.hash,cfg);
      return ch;
    }
    const at=new Date(now).toISOString();
    const view=a=>({assignment:a.assignment,student:a.student,pack:a.pack,packHash:a.packHash,at:a.at,answer:s.answers.find(x=>x.assignment===a.assignment)||null,...(a.type==="followup"?{followup:lc33FollowupFields_(a)}:{})});
    if(q.action==="enroll"){
      if(isAdmin||!lc28Hex_(q.ticket,32)||!lc28Hex_(q.device,32))return lc28Reply_(rid,"DENIED");
      const t=s.tickets.find(t=>t.ticketHash===env.hash(q.ticket));if(!t||t.cancelled||t.student!==q.student||!lc28Student_(q.student,s))return lc28Reply_(rid,"DENIED");
      if(t.device){
        const d=s.devices.find(d=>d.device===t.device);
        // Receipt recovery is not another consumption. Require original device AND proof of its secret, still authorized.
        if(!d||d.revoked||d.device!==q.device||d.capHash!==capHash||!lc28Hex_(d.enrollmentReceipt,64))return lc28Reply_(rid,"DENIED");
        if(!env.takeRequest())return lc28Reply_(rid,"DENIED");
        return lc28Reply_(rid,"OK",{family:cfg.tag,epoch:cfg.epoch,student:d.student,label:d.label,device:d.device,enrollmentReceipt:d.enrollmentReceipt,approved:d.approved,verificationCode:d.approved?null:lc34PairCode_(d,env.hash)});
      }
      if(now>=t.expires||s.devices.length>=10||s.devices.some(x=>x.device===q.device||x.capHash===capHash))return lc28Reply_(rid,"DENIED");
      if(!env.takeRequest())return lc28Reply_(rid,"DENIED");
      const receipt=append({type:"enroll",at,ticketId:t.ticketId,student:t.student,label:t.label,device:q.device,capHash});
      const d={device:q.device,capHash,enrollmentReceipt:receipt};
      return lc28Reply_(rid,"OK",{family:cfg.tag,epoch:cfg.epoch,student:t.student,label:t.label,device:q.device,enrollmentReceipt:receipt,approved:false,verificationCode:lc34PairCode_(d,env.hash)});
    }
    if(q.action==="owner_read")return lc28Reply_(rid,"OK",{family:cfg.tag,epoch:cfg.epoch,students:s.students,gradeEvents:s.gradeEvents,journalHead:replay.prev,journalRows:rows.length,learningPositions:lc35Positions_(rows),rosterOps:s.rosterOps,tickets:s.tickets.map(t=>({student:t.student,label:t.label,ticketId:t.ticketId,device:t.device,expires:t.expires,status:t.device?"used":t.cancelled?"cancelled":now>=t.expires?"expired":"open"})),devices:s.devices.map(d=>({student:d.student,label:d.label,device:d.device,revoked:d.revoked,approved:d.approved})),assignments:s.assignments.map(view),observations:s.observations,until:cfg.until});
    if(q.action==="grade_set"){
      const fields=lc35GradeFields_(q),old=s.gradeEvents.find(x=>x.op===q.op);
      if(old)return lc28Reply_(rid,lc28Eq_(lc35GradeFields_(old),fields)?"OK":"CONFLICT");
      if(!lc35GradeValid_(q,s))return lc28Reply_(rid,"CONFLICT");
      append({type:"grade_set",at,...fields});return lc28Reply_(rid,"OK");
    }
    if(["roster_add","roster_rename","roster_archive"].includes(q.action)){
      if(!lc28Hex_(q.op,32)||!lc28Hex_(q.student,32))return lc28Reply_(rid,"DENIED");
      const fields=lc34RosterFields_(q),old=s.rosterOps.find(x=>x.op===q.op);
      if(old){const prior={action:old.type,...old};return lc28Reply_(rid,old.type===q.action&&lc28Eq_(lc34RosterFields_(prior),fields)?"OK":"CONFLICT",old.type===q.action&&lc28Eq_(lc34RosterFields_(prior),fields)?{op:q.op,receipt:old.receipt}:undefined);}
      if(!lc34RosterValid_(s,q.action,q))return lc28Reply_(rid,"CONFLICT");
      const receipt=append({type:q.action,at,...fields});return lc28Reply_(rid,"OK",{op:q.op,receipt});
    }
    if(q.action==="ticket"){
      if(!lc28Student_(q.student,s)||!lc28String_(q.label,32)||!lc28Hex_(q.ticketId,32)||!lc28Hex_(q.ticketHash,64))return lc28Reply_(rid,"DENIED");
      const old=s.tickets.find(t=>t.ticketId===q.ticketId);
      if(old)return !old.cancelled&&!old.device&&now<old.expires&&old.student===q.student&&old.label===q.label&&old.ticketHash===q.ticketHash?lc28Reply_(rid,"OK",{ticketId:old.ticketId,expires:old.expires}):lc28Reply_(rid,"CONFLICT");
      if(s.devices.some(d=>d.student===q.student&&!d.revoked&&!d.approved)||s.tickets.length>=20||s.tickets.some(t=>t.ticketHash===q.ticketHash))return lc28Reply_(rid,"CONFLICT");
      const expires=Math.min(now+120000,cfg.until);if(expires<=now)return lc28Reply_(rid,"DENIED");
      append({type:"ticket",at,student:q.student,label:q.label,ticketId:q.ticketId,ticketHash:q.ticketHash,expires});
      return lc28Reply_(rid,"OK",{ticketId:q.ticketId,expires});
    }
    if(q.action==="cancel_ticket"){
      if(!lc28Hex_(q.ticketId,32))return lc28Reply_(rid,"DENIED");const t=s.tickets.find(x=>x.ticketId===q.ticketId);
      if(!t||t.device)return lc28Reply_(rid,"DENIED");
      if(!t.cancelled)append({type:"cancel_ticket",at,ticketId:q.ticketId});return lc28Reply_(rid,"OK");
    }
    if(q.action==="pair_status")return lc28Reply_(rid,"OK",{family:cfg.tag,epoch:cfg.epoch,student:dev.student,device:dev.device,enrollmentReceipt:dev.enrollmentReceipt,approved:dev.approved,verificationCode:dev.approved?null:lc34PairCode_(dev,env.hash)});
    if(q.action==="approve_device"){
      if(!lc28Hex_(q.device,32)||!lc28Hex_(q.verificationCode,8))return lc28Reply_(rid,"DENIED");
      const d=s.devices.find(d=>d.device===q.device&&d.student===q.student&&!d.revoked);
      if(!d||!lc28Student_(d.student,s)||lc34PairCode_(d,env.hash)!==q.verificationCode)return lc28Reply_(rid,"DENIED");
      if(!d.approved)append({type:"approve_device",at,student:d.student,device:d.device});return lc28Reply_(rid,"OK");
    }
    if(q.action==="revoke"){
      if(!lc28Hex_(q.device,32))return lc28Reply_(rid,"DENIED");
      const d=s.devices.find(d=>d.device===q.device);if(!d)return lc28Reply_(rid,"DENIED");
      if(!d.revoked)append({type:"revoke",at,device:q.device});return lc28Reply_(rid,"OK");
    }
    if(q.action==="assign"||q.action==="assign_followup"){
      const follow=q.action==="assign_followup",p=lc28Pack_(q.pack);if(!p||!lc28Student_(q.student,s)||!lc28Hex_(q.assignment,32))return lc28Reply_(rid,"DENIED");
      const old=s.assignments.find(a=>a.assignment===q.assignment);
      if(old)return lc28Reply_(rid,old.student===q.student&&lc28Eq_(old.pack,p)&&(follow?old.type==="followup"&&lc28Eq_(lc33FollowupFields_(old),lc33FollowupFields_(q)):old.type==="assign")?"OK":"CONFLICT");
      if(follow&&!lc33FollowupSource_(q,s))return lc28Reply_(rid,"CONFLICT");
      if(s.assignments.some(a=>a.pack.pack_id===p.pack_id&&a.pack.version===p.version&&!lc28Eq_(a.pack,p)))return lc28Reply_(rid,"CONFLICT");
      append({type:follow?"followup":"assign",at,student:q.student,assignment:q.assignment,pack:p,...(follow?lc33FollowupFields_(q):{})});return lc28Reply_(rid,"OK");
    }
    if(q.action==="observe"||q.action==="observe31"||q.action==="observe35"){
      if(!lc30Observation_(q,s))return lc28Reply_(rid,"DENIED");
      const fields=lc30ObservationFields_(q),existing=s.observations.find(x=>x.observation===q.observation);
      if(existing)return lc28Eq_(lc30ObservationFields_(existing),fields)?lc28Reply_(rid,"OK",{observation:existing.observation,receipt:existing.receipt}):lc28Reply_(rid,"CONFLICT");
      const receipt=append({type:"observation",at,...fields});return lc28Reply_(rid,"OK",{observation:q.observation,receipt});
    }
    if(q.action==="student_read")return lc28Reply_(rid,"OK",{family:cfg.tag,epoch:cfg.epoch,student:dev.student,studentName:s.students.find(x=>x.id===dev.student).name,label:dev.label,device:dev.device,enrollmentReceipt:dev.enrollmentReceipt,until:cfg.until,assignments:s.assignments.filter(a=>a.student===dev.student&&!s.answers.some(x=>x.assignment===a.assignment)).map(a=>({assignment:a.assignment,student:a.student,pack:a.pack,at:a.at})),receipts:s.answers.filter(x=>x.student===dev.student&&x.device===dev.device).map(x=>({assignment:x.assignment,op:x.op,receipt:x.receipt,payloadHash:lc28PayloadHash_(x,env.hash,cfg)}))});
    if(q.action==="submit"){
      if(!lc28Hex_(q.assignment,32)||!lc28Hex_(q.op,64)||!q.op.startsWith(dev.device)||!lc28String_(q.answer,2000))return lc28Reply_(rid,"DENIED");
      const a=s.assignments.find(a=>a.assignment===q.assignment&&a.student===dev.student);if(!a)return lc28Reply_(rid,"DENIED");
      const old=s.answers.find(x=>x.op===q.op);
      if(old){
        if(old.student!==dev.student||old.device!==dev.device||old.assignment!==q.assignment)return lc28Reply_(rid,"DENIED");
        return old.answer===q.answer?lc28Reply_(rid,"ACCEPTED",{assignment:old.assignment,op:old.op,receipt:old.receipt,payloadHash:lc28PayloadHash_(old,env.hash,cfg)}):lc28Reply_(rid,"CONFLICT");
      }
      if(s.answers.some(x=>x.assignment===q.assignment))return lc28Reply_(rid,"CONFLICT");
      const receipt=append({type:"answer",at,student:dev.student,device:dev.device,assignment:q.assignment,op:q.op,answer:q.answer});
      return lc28Reply_(rid,"ACCEPTED",{assignment:q.assignment,op:q.op,receipt,payloadHash:lc28PayloadHash_({student:dev.student,device:dev.device,assignment:q.assignment,op:q.op,answer:q.answer},env.hash,cfg)});
    }
    return lc28Reply_(rid,"DENIED");
  }catch(_){return lc28Reply_(rid,"RETRY");}
}
