"use strict";
const KEY="lc33-synthetic-demo-v1", PREF="lc33-synthetic-demo-selected";
const $=id=>document.getElementById(id), page=document.body.dataset.page;
const samples={
 buoyancy:{pack_id:"buoyancy",version:1,kind:"buoyancy",title:"浮力小實驗",instructions:"物體體積固定為 10 cm³，水的密度為 1 g/cm³。調整質量，觀察物體浮在表面、懸浮或下沉。",question:"質量為 5、10、15 公克時，物體分別會怎樣？請用密度解釋。"},
 fractions:{pack_id:"fractions",version:1,kind:"fractions",title:"分數大小比較",instructions:"兩條等長的彩色分數帶代表相同的整體。調整分子、分母，觀察分數的大小。",question:"請解釋 1/2 和 2/4 的大小關係，並再舉一例。"},
 text:{pack_id:"text",version:1,kind:"text",title:"找出主要訊息",instructions:"小明把植物放在窗邊，每天記錄葉片的變化。他想知道陽光是否影響植物生長。",question:"小明想研究的問題是什麼？他可以如何比較？"}
};
for(const p of window.LCAbilityModel?.scopePacks?.()||[])samples[p.pack_id]=p;
function make(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function notice(t,ok=true){const n=$("notice");n.textContent=t;n.className=ok?"ok":"error";n.hidden=false;}
function fail(e){notice(e instanceof Error?e.message:String(e),false);}
function id(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");}
function date(){return new Date().toISOString();}
function exact(o,k){return o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join("|")===k.slice().sort().join("|");}
function str(x,n,min=1){if(typeof x!=="string"||x.length<min||x.length>n)throw Error("欄位格式或長度不符");return x;}
function key(x){const s=str(x,64);if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error("識別碼格式不符");return s;}
function stamp(x){if(typeof x!=="string"||!Number.isFinite(Date.parse(x))||x.length>40)throw Error("時間格式不符");return x;}
function pack(x){
 if(!exact(x,["pack_id","version","kind","title","instructions","question"]))throw Error("教材必須包含且僅包含 pack_id、version、kind、title、instructions、question");
 if(!Number.isInteger(x.version)||x.version<1||x.version>100000||!["buoyancy","fractions","text"].includes(x.kind))throw Error("教材版本或互動類型不支援");
 return {pack_id:key(x.pack_id),version:x.version,kind:x.kind,title:str(x.title,80),instructions:str(x.instructions,1500),question:str(x.question,600)};
}
function seed(){return {schema:1,students:[{id:"demo-a",name:"練習生甲"},{id:"demo-b",name:"練習生乙"}],notes:[],assignments:[],answers:[],drafts:[]};}
function validate(raw){
 if(!exact(raw,["schema","students","notes","assignments","answers","drafts"])||raw.schema!==1)throw Error("備份版本不符");
 let out={schema:1,students:[],notes:[],assignments:[],answers:[],drafts:[]};
 for(const field of ["students","notes","assignments","answers","drafts"])if(!Array.isArray(raw[field])||raw[field].length>1000)throw Error("備份資料太多或格式不符");
 for(const x of raw.students){if(!exact(x,["id","name"]))throw Error("學生格式不符");out.students.push({id:key(x.id),name:str(x.name,24)});}
 if(out.students.length<1||out.students.length>80)throw Error("學生數量不符");
 for(const x of raw.notes){if(!exact(x,["id","student","text","at"]))throw Error("觀察格式不符");out.notes.push({id:key(x.id),student:key(x.student),text:str(x.text,2000),at:stamp(x.at)});}
 for(const x of raw.assignments){if(!exact(x,["id","student","pack","at"]))throw Error("指派格式不符");out.assignments.push({id:key(x.id),student:key(x.student),pack:pack(x.pack),at:stamp(x.at)});}
 for(const x of raw.answers){if(!exact(x,["id","assignment","text","at"]))throw Error("答案格式不符");out.answers.push({id:key(x.id),assignment:key(x.assignment),text:str(x.text,2000),at:stamp(x.at)});}
 for(const x of raw.drafts){if(!exact(x,["id","text"]))throw Error("草稿格式不符");out.drafts.push({id:key(x.id),text:str(x.text,2000,0)});}
 for(const field of ["students","notes","assignments","answers","drafts"]){const a=out[field];if(new Set(a.map(x=>x.id)).size!==a.length)throw Error("備份含重複識別碼");}
 const ss=new Set(out.students.map(x=>x.id)),aa=new Set(out.assignments.map(x=>x.id));
 if([...out.notes,...out.assignments].some(x=>!ss.has(x.student))||out.answers.some(x=>!aa.has(x.assignment))||out.drafts.some(x=>!aa.has(x.id))||new Set(out.answers.map(x=>x.assignment)).size!==out.answers.length)throw Error("備份含未知學生、指派或重複答案");
 const versions=new Map();for(const a of out.assignments){const k=a.pack.pack_id+"|"+a.pack.version;const json=JSON.stringify(a.pack);if(versions.has(k)&&versions.get(k)!==json)throw Error("同教材 ID 與版本的內容不同");versions.set(k,json);}
 return out;
}
function read(){let s=localStorage.getItem(KEY);return s===null?seed():validate(JSON.parse(s));}
function save(s){const clean=validate(s),json=JSON.stringify(clean);if(json.length>1800000)throw Error("本機試用資料太大，請先匯出備份");localStorage.setItem(KEY,json);}
async function mutate(fn){
 const run=()=>{const s=read();const out=fn(s);save(s);return out;};
 if(navigator.locks?.request)return navigator.locks.request(KEY,{mode:"exclusive"},run);
 return run();
}
function on(e,event,fn){e.addEventListener(event,async ev=>{try{await fn(ev);}catch(err){fail(err);}});}
let selected="", activeId=null, previewed=null, nameGeneration=0, progressGeneration=0, loadedSample="",assignBusy=false,sampleBusy=false;
let nextPin=null,lastSeenAnswer=null;
function studentLabel(s){return s.name+"（"+s.id.slice(0,8)+"）";}
function populate(s,keep=selected){
 const sl=$("student-select");sl.replaceChildren();
 selected=s.students.some(x=>x.id===keep)?keep:s.students[0].id;
 for(const st of s.students){const op=make("option",studentLabel(st));op.value=st.id;sl.append(op);}
 sl.value=selected;
}
function studentName(s,sel=selected){return studentLabel(s.students.find(x=>x.id===sel));}
function assignmentAnswer(s,id){return s.answers.find(x=>x.assignment===id);}
function latest(s,sel=selected){return s.assignments.filter(x=>x.student===sel).at(-1);}
function displayTime(ts){return new Date(ts).toLocaleString("zh-TW",{dateStyle:"short",timeStyle:"short"});}
function renderList(e,items,empty){e.replaceChildren();if(!items.length)e.append(make("p",empty,"quiet"));else items.forEach(i=>e.append(i));}
function renderParent(){
 const s=read(), notes=s.notes.filter(x=>x.student===selected).slice().reverse().map(x=>{let n=make("div",undefined,"note");n.append(make("small",displayTime(x.at)),make("div",x.text));return n;});
 renderList($("notes"),notes,"尚無學習觀察。");
 const results=s.assignments.filter(x=>x.student===selected).slice().reverse().map(x=>{const n=make("article",undefined,"result"), a=assignmentAnswer(s,x.id);n.append(make("h3",x.pack.title),make("p",x.pack.pack_id+" · 版本 "+x.pack.version+" · "+displayTime(x.at),"small"),make("span",a?"已提交 · 本機紀錄":"待練習","tag"),make("p",x.pack.question));if(a)n.append(make("strong","原始答案"),make("p",a.text),make("small",displayTime(a.at)));return n;});
 renderList($("results"),results,"尚未指派教材。");
 if(window.LCAbilityPanel)LCAbilityPanel.refresh();
 if(window.LCNextPanel)LCNextPanel.refresh();
 const newest=latest(s), latestAnswer=newest&&assignmentAnswer(s,newest.id);
 if(latestAnswer&&lastSeenAnswer?.student===selected&&lastSeenAnswer.assignment===newest.id&&!lastSeenAnswer.answer&&$("notice").textContent==="已指派本機練習；請開啟學生頁並確認同一學生。")notice("已收到目前學生的原始作答。請查看下一步學習方向。");
 lastSeenAnswer={student:selected,assignment:newest?.id??null,answer:latestAnswer?.id??null};
}
function verifyPreview(){const p=pack(JSON.parse($("pack-json").value));previewed=JSON.stringify(p);const e=$("pack-preview");e.hidden=false;e.replaceChildren(make("h3",p.title),make("p",p.pack_id+" · v"+p.version+" · "+p.kind,"small"),make("p",p.instructions),make("strong","學生題目"),make("p",p.question));$("assign").disabled=false;return p;}
async function loadSample(){
 if(sampleBusy)return;sampleBusy=true;const target=$("sample").value,previous=loadedSample,raw=$("pack-json").value;
 try{
  if(target!==""&&!Object.hasOwn(samples,target))throw Error("教材不存在");
  const before=previous?JSON.stringify(samples[previous],null,2):"";
  if(raw&&raw!==before&&!await LCConfirm.ask({title:"切換教材？",text:"目前有自訂教材內容，切換會替換它。",confirmLabel:"切換教材"})){$("sample").value=previous;notice("保留原教材，未切換。");return;}
  nextPin=null;loadedSample=target;$("load-sample").disabled=!target;
  if(!target){$("pack-json").value="";previewed=null;$("pack-preview").hidden=true;$("assign").disabled=true;return;}
  $("pack-json").value=JSON.stringify(samples[target],null,2);verifyPreview();
 }finally{sampleBusy=false;}
}
function mergeBackup(old,incoming){
 for(const field of ["students","notes","assignments","answers","drafts"]){
  for(const item of incoming[field]){
   const same=old[field].find(x=>x.id===item.id);
   if(same&&JSON.stringify(same)!==JSON.stringify(item))throw Error("備份與本機資料有衝突，未變更任何資料");
   if(!same)old[field].push(item);
  }
 }
 validate(old);
}
function parentInit(){
 $("ai-template").value='請用繁體中文產生一份合成學習教材 JSON。不得包含真實姓名、個資、HTML 或 JavaScript。僅輸出 JSON 物件，欄位：{"pack_id":"example","version":1,"kind":"text","title":"教材名稱","instructions":"學習說明","question":"一個提問"}。kind 可為 buoyancy、fractions、text。前兩種會載入既有互動模組；更新既有教材請增加 version。';
 on($("student-name"),"input",()=>{nameGeneration++;});
 on($("progress"),"input",()=>{progressGeneration++;});
 on($("add-student"),"click",async()=>{const raw=$("student-name").value,name=raw.trim(),gen=nameGeneration,before=selected;str(name,24);const newId=id();await mutate(s=>{s.students.push({id:newId,name});});if(selected===before&&nameGeneration===gen){selected=newId;localStorage.setItem(PREF,selected);}populate(read());if(nameGeneration===gen&&$("student-name").value===raw)$("student-name").value="";renderParent();notice("已建立虛構學生："+name);});
 on($("save-progress"),"click",async()=>{const raw=$("progress").value,text=raw.trim(),sel=selected,gen=progressGeneration;str(text,2000);await mutate(s=>{s.notes.push({id:id(),student:sel,text,at:date()});});if(selected===sel&&progressGeneration===gen&&$("progress").value===raw)$("progress").value="";renderParent();notice("已儲存本機學習觀察。");});
 on($("load-sample"),"click",loadSample);on($("sample"),"change",loadSample);
 on($("copy-ai"),"click",async()=>{if(!navigator.clipboard)throw Error("請手動選取提示詞並複製");await navigator.clipboard.writeText($("ai-template").value);notice("已複製提示詞；可貼到你自己的 AI。");});
 on($("pack-json"),"input",()=>{previewed=null;$("assign").disabled=true;$("pack-preview").hidden=true;});
 on($("preview-pack"),"click",verifyPreview);
 on($("assign"),"click",async()=>{
 if(assignBusy)return;assignBusy=true;
 try{const p=pack(JSON.parse($("pack-json").value));const pinned=JSON.stringify(p);if(pinned!==previewed)throw Error("教材已修改，請重新預覽");const sel=selected;const label=studentName(read(),sel);const sourcePin=typeof nextPin==="undefined"?null:nextPin;if(sourcePin&&!LCNext.isFresh(sourcePin,read(),sel))throw Error("補充教材的原答或學生已變更，請重新預覽。");
 if(!await LCConfirm.ask({title:"確認指派練習",text:"將「"+p.title+"」v"+p.version+" 指派給 "+label+"？",confirmLabel:"確認指派",cancelLabel:"取消，不指派"})){notice("已取消，尚未指派。");return;}
 await mutate(x=>{if(selected!==sel||previewed!==pinned||JSON.stringify(pack(JSON.parse($("pack-json").value)))!==pinned||studentName(x,sel)!==label)throw Error("學生或教材已變更，請重新確認。");if(sourcePin&&(!LCNext.isFresh(sourcePin,x,sel)||nextPin!==sourcePin))throw Error("補充教材來源已變更，未指派。");x.assignments.push({id:id(),student:sel,pack:p,at:date()});});if(typeof nextPin!=="undefined")nextPin=null;renderParent();notice("已指派本機練習；請開啟學生頁並確認同一學生。");
 }finally{assignBusy=false;}
});
 on($("export"),"click",()=>{const content=JSON.stringify(read(),null,2), u=URL.createObjectURL(new Blob([content],{type:"application/json"})),a=make("a");a.href=u;a.download="LC-synthetic-backup.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);notice("已準備本機 JSON 備份。");});
 on($("restore"),"click",()=>$("import-file").click());
 on($("import-file"),"change",async()=>{const f=$("import-file").files[0];$("import-file").value="";if(!f)return;if(f.size>2000000)throw Error("備份超過 2 MB");const incoming=validate(JSON.parse(await f.text()));if(!await LCConfirm.ask({title:"確認合併備份",text:"合併 "+incoming.students.length+" 位虛構學生與 "+incoming.answers.length+" 筆答案？矛盾資料將拒絕。",confirmLabel:"確認合併"}))return;await mutate(s=>mergeBackup(s,incoming));populate(read());renderParent();notice("已安全合併備份。");});
 renderParent();
 if(window.LCAbilityPanel)LCAbilityPanel.launch({state:read,student:()=>selected,id,prepare:p=>{nextPin=null;$("pack-json").value=JSON.stringify(p,null,2);verifyPreview();}});
 if(window.LCNextPanel)LCNextPanel.launch({state:read,student:()=>selected,id,pack,prepare:async(p,pin)=>{const draft=$("pack-json").value;const sel=selected;if(draft&&draft!==JSON.stringify(p,null,2)&&!await LCConfirm.ask({title:"準備新補充教材？",text:"只替換教材草稿。原指派和原答不會變動。",confirmLabel:"預覽新教材"}))throw Error("已保留原教材草稿");if(!LCNext.isFresh(pin,read(),sel)||selected!==sel||draft!==$("pack-json").value)throw Error("學生、來源或草稿已變更");nextPin=pin;$("sample").value="";loadedSample="";$("load-sample").disabled=true;$("pack-json").value=JSON.stringify(p,null,2);verifyPreview();$("pack-preview").scrollIntoView({block:"nearest"});}});
}
function svg(tag,attrs={}){const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}
function buoyancy(root){
 const e=make("div",undefined,"exp"),label=make("label","物體質量（公克）"),range=make("input");range.type="range";range.min="2";range.max="18";range.step=".5";range.value="5";range.id="mass";label.htmlFor="mass";
 const status=make("p",undefined,"formula");status.setAttribute("aria-live","polite");const shape=svg("svg",{viewBox:"0 0 320 235",class:"tank",role:"img","aria-label":"水槽內物體的浮沉動態示意"});
 shape.append(svg("rect",{x:25,y:20,width:270,height:195,rx:8,fill:"#f8fcff",stroke:"#345c77","stroke-width":3}),svg("rect",{x:27,y:80,width:266,height:133,fill:"#bfe5fa"}),svg("line",{x1:27,x2:293,y1:80,y2:80,stroke:"#2772ad","stroke-width":2}));
 const group=svg("g",{class:"object"});group.append(svg("rect",{x:135,y:0,width:50,height:50,rx:6,fill:"#f6b24b",stroke:"#7a4a0c","stroke-width":2}));shape.append(group);
 const legend=make("p","水面以上的空間表示空氣，藍色表示水；橙色方塊表示固定體積物體。","small");e.append(label,range,status,shape,legend);root.append(e);
 const update=()=>{const m=Number(range.value),rho=m/10;let t,y;if(rho<1){t="上浮／部分浸沒";y=80-50+50*rho;}else if(rho===1){t="懸浮（與水等密度）";y=125;}else{t="下沉至底部";y=163;}group.setAttribute("transform","translate(0 "+y+")");status.textContent=m+" g ÷ 10 cm³ = "+rho.toFixed(2)+" g/cm³ · "+t;};range.addEventListener("input",update);update();
}
function fractions(root){
 const e=make("div",undefined,"exp"),info=make("p",undefined,"formula"),vals=[{n:1,d:2},{n:2,d:4}], strips=[];
 info.setAttribute("aria-live","polite");e.append(info);
 function draw(){for(let i=0;i<2;i++){const v=vals[i],{bar,heading,num}=strips[i];num.max=v.d;num.value=v.n;heading.textContent=(i?"B":"A")+"： "+v.n+"/"+v.d;bar.replaceChildren();for(let a=0;a<v.d;a++)bar.append(make("span",undefined,"part"+(a<v.n?" fill":"")));bar.setAttribute("aria-label",heading.textContent);}const c=vals[0].n*vals[1].d-vals[1].n*vals[0].d;info.textContent=vals[0].n+"/"+vals[0].d+" "+(c>0?"＞":c<0?"＜":"＝")+" "+vals[1].n+"/"+vals[1].d;}
 for(let i=0;i<2;i++){const heading=make("strong"),bar=make("div",undefined,"strip"),controls=make("div",undefined,"controls"),num=make("input"),den=make("input");for(const a of [num,den])a.type="range";num.min=0;den.min=2;den.max=12;den.value=vals[i].d;
 const labels=[make("label","分子"),make("label","分母")];labels[0].append(num);labels[1].append(den);controls.append(...labels);e.append(heading,bar,controls);strips.push({bar,heading,num});num.addEventListener("input",()=>{vals[i].n=Number(num.value);draw();});den.addEventListener("input",()=>{vals[i].d=Number(den.value);vals[i].n=Math.min(vals[i].n,vals[i].d);draw();});}root.append(e);draw();
}
function renderStudent(force=false){
 const s=read(), st=s.students.find(x=>x.id===selected), next=latest(s);$("student-identity").textContent="目前："+studentLabel(st);
 let a=s.assignments.find(x=>x.id===activeId&&x.student===selected);
 if(force||!a){a=next;activeId=a?.id??null;}
 const e=$("activity");e.replaceChildren();
 const pending=s.assignments.filter(x=>x.student===selected&&!assignmentAnswer(s,x.id)&&x.id!==a?.id).slice().reverse();
 if(pending.length){const list=make("details"),head=make("summary","其他待完成練習（"+pending.length+" 項）");list.append(head);
 for(const other of pending){const hasDraft=s.drafts.some(x=>x.id===other.id&&x.text),go=make("button",other.pack.title+" · v"+other.pack.version+(hasDraft?"（有草稿）":""),"secondary");on(go,"click",()=>{activeId=other.id;renderStudent();});list.append(go);}
 e.append(list);}
 if(!a)e.append(make("p","尚未有練習。請家長先指派教材，再回到此頁。","quiet"));
 else{
 if(next&&next.id!==a.id){const newer=make("button","開啟最新指派（保留目前草稿）","secondary");on(newer,"click",()=>renderStudent(true));e.append(make("p","有新版教材；目前練習仍保留原指派。","quiet"),newer);}
 e.append(make("h3",a.pack.title),make("p",a.pack.pack_id+" · 版本 "+a.pack.version,"small"),make("p",a.pack.instructions));
 if(a.pack.kind==="buoyancy")buoyancy(e);if(a.pack.kind==="fractions")fractions(e);
 e.append(make("h3",a.pack.question));const done=assignmentAnswer(s,a.id);
 if(done)e.append(make("div","已提交的原始答案（不可覆寫）\n"+done.text,"lock"));
 else{
 const textarea=make("textarea");textarea.rows=4;textarea.maxLength=2000;textarea.id="answer";textarea.setAttribute("aria-label","你的答案");textarea.placeholder="請寫下你的想法…";textarea.value=s.drafts.find(x=>x.id===a.id)?.text??"";
 const button=make("button","確認學生並提交答案");e.append(textarea,button);
 on(textarea,"input",async()=>{const text=textarea.value;await mutate(state=>{if(assignmentAnswer(state,a.id))return;const d=state.drafts.find(x=>x.id===a.id);if(d)d.text=text;else state.drafts.push({id:a.id,text});});});
 on(button,"click",async()=>{const answer=textarea.value;str(answer,2000);if(!answer.trim())throw Error("請輸入答案");const targetLabel=studentName(read(),a.student),pin=JSON.stringify(a.pack);if(!await LCConfirm.ask({title:"確認提交原始答案",text:"提交 "+targetLabel+" 的「"+a.pack.title+"」v"+a.pack.version+"？原答送出後不覆寫。",confirmLabel:"確認提交",cancelLabel:"取消，保留草稿"})){notice("已取消提交，草稿仍保留。");return;}const result=await mutate(state=>{const current=state.assignments.find(x=>x.id===a.id);if(selected!==a.student||activeId!==a.id||!textarea.isConnected||textarea.value!==answer||!current||current.student!==a.student||JSON.stringify(current.pack)!==pin||studentName(state,a.student)!==targetLabel)throw Error("學生、教材或草稿已變更，請重新確認。");const existing=assignmentAnswer(state,a.id);if(existing)return false;const r={id:id(),assignment:a.id,text:answer,at:date()};state.answers.push(r);state.drafts=state.drafts.filter(x=>x.id!==a.id);return r;});let contextSaved=true;if(result&&window.LCAbilityModel&&LCAbilityModel.isRecheck(a.pack)){try{const mk=LCAbilityModel.assessmentMark(a,result),k=LCAbilityModel.assessmentLogKey();if(!navigator.locks?.request)throw Error("no lock");await navigator.locks.request(k,{mode:"exclusive"},()=>{const v=JSON.parse(localStorage.getItem(k)||"[]");if(!Array.isArray(v)||v.length>=2000)throw Error("log");v.push(mk);localStorage.setItem(k,JSON.stringify(v));});}catch(_){contextSaved=false;}}renderStudent();notice(result?(contextSaved?"已提交本機原始答案。未傳送到雲端。":"原始答案已保存，但作答情境未記錄；獨立性未知。"):"已有原始答案，沒有覆寫。",contextSaved);});
 }
 }
 const hist=s.assignments.filter(x=>x.student===selected&&assignmentAnswer(s,x.id)).slice().reverse().map(x=>{const box=make("div",undefined,"result"),r=assignmentAnswer(s,x.id);box.append(make("h3",x.pack.title+" · v"+x.pack.version),make("p",r.text),make("small",displayTime(r.at)));return box;});const hideHistory=a&&window.LCAbilityModel&&LCAbilityModel.isRecheck(a.pack);if(hideHistory){$("history").replaceChildren(make("p","本題頁面的歷史區已隱藏。其他查閱或提示未技術封鎖，仍需家長觀察確認。","quiet"));}else renderList($("history"),hist,"尚無已提交的練習。");
}
function start(){
 const s=read();if(localStorage.getItem(KEY)===null)save(s);populate(s,localStorage.getItem(PREF));
 on($("student-select"),"change",async()=>{const target=$("student-select").value,prior=selected;if(page==="parent"&&$("progress").value.trim()&&!await LCConfirm.ask({title:"切換學生？",text:"未儲存的觀察會清除。",confirmLabel:"確定切換"})){$("student-select").value=selected;return;}if(page==="student"&&$("answer")?.value.trim()&&!await LCConfirm.ask({title:"切換學生？",text:"目前草稿已保存在原指派。",confirmLabel:"確定切換"})){$("student-select").value=selected;return;}if(selected!==prior||!read().students.some(x=>x.id===target)){$("student-select").value=selected;notice("學生已變更，請重新選擇。",false);return;}selected=target;localStorage.setItem(PREF,selected);if(page==="parent"){progressGeneration++;$("progress").value="";renderParent();}else{activeId=null;renderStudent(true);}});
 if(page==="parent")parentInit();else renderStudent(true);
 if(!navigator.locks?.request)notice("此瀏覽器不支援互斥鎖，請一次只操作一個頁面，勿同時多分頁寫入。",false);
 window.addEventListener("storage",ev=>{if(ev.key!==KEY)return;try{const s=read();populate(s);if(page==="parent")renderParent();else if(!$("answer")||!$("answer").value)renderStudent(false);else notice("本機資料已更新；目前草稿不切換，提交仍綁定原指派。");}catch(e){fail(e);}});
}
try{start();}catch(e){fail(e);document.querySelectorAll("button,input,textarea,select").forEach(x=>x.disabled=true);}
