/* Parent-only P1 local preview. Import is a draft, never parent consent. */
(function(){
"use strict";
const M=window.LCNext,$=x=>document.getElementById(x);
let api,session=null,proposal=null,identity="";
const set=(id,text)=>{$(id).textContent=text;};
function say(text,error=false){set("next-status",text);$("next-status").className=error?"error":"quiet";}
function clear(){session=null;proposal=null;$("next-request").value="";$("next-import").value="";$("next-preview").hidden=true;$("next-preview").replaceChildren();$("next-prepare").disabled=true;$("next-request").hidden=true;$("next-copy").disabled=true;}
function valid(){return session&&M.isFresh(session.pin,api.state(),api.student());}
function refresh(){
 if(!api)return;
 const student=api.student(),pin=M.snapshot(api.state(),student),g=M.guidance(pin,window.LCAbilityModel);
 if(identity!==student||(session&&!valid())){const hadDraft=!!session||!!proposal;clear();say(hadDraft?"學生或最新原答已變更；若需要 AI 協助，請重新準備本次資料。":"");}
 identity=student;$("next-main").hidden=!g;
 if(!g){set("next-empty","學生完成練習後，這裡會提供下一步方向。");$("next-empty").hidden=false;return;}
 $("next-empty").hidden=true;set("next-title",g.title);set("next-summary",g.summary);set("next-general",g.general);
 $("next-builtins").replaceChildren();
 for(const [label,id] of g.steps){const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=label;b.addEventListener("click",guard(async()=>{if(!M.isFresh(pin,api.state(),api.student()))throw Error("最新作答已變更");const p=window.LCAbilityModel.scopePacks().find(x=>x.pack_id===id);if(!p)throw Error("教材不在精確版本白名單");await api.prepare(p,pin);say("已預覽補充教材；尚未指派。請核對學生與題目。");}));$("next-builtins").append(b);}
}
function guard(fn){return async()=>{try{await fn()}catch(e){say(e.message,true);}}}
function launch(a){if(api)return;api=a;
 $("next-export").addEventListener("click",guard(async()=>{const pin=M.snapshot(api.state(),api.student());if(!pin)throw Error("尚無已提交原答");clear();session={pin,cycle:api.id()};$("next-request").value=JSON.stringify(M.request(pin,session.cycle),null,2);$("next-request").hidden=false;$("next-copy").disabled=false;say("已產生合成資料預覽。只有確定內容適合分享時，才複製到自己的 AI；沒有自動傳送。");}));
 $("next-copy").addEventListener("click",guard(async()=>{if(!valid())throw Error("原始證據已變更");if(!await LCConfirm.ask({title:"確認複製合成原答",text:"含最新原答、教材及最新觀察；請確認完全不含真實學生資料。只複製到剪貼簿，不會上傳。",confirmLabel:"確認複製"}))return;if(!valid())throw Error("原始證據已變更");await navigator.clipboard.writeText($("next-request").value);say("已複製；請在自己的 AI 取得建議後貼回。");}));
 $("next-import").addEventListener("input",()=>{proposal=null;$("next-preview").hidden=true;$("next-prepare").disabled=true;});
 $("next-check").addEventListener("click",guard(()=>{if(!valid())throw Error("請先產生本次原答的 AI 資料");const raw=$("next-import").value,p=M.proposal(raw,session.pin,session.cycle,api.pack);proposal={raw,p};const view=$("next-preview");view.replaceChildren();for(const [tag,text] of [["strong","AI 建議（未經家長判讀，不是能力評分）"],["p",p.suggestion],["p","答題正確性："+({correct:"AI 認為正確",incorrect:"AI 認為不正確",unknown:"未知"}[p.correctness])+"；理由："+({provided:"AI 認為已提出",not_explained:"AI 認為尚未說明",unknown:"未知"}[p.reasoning])],["h3",p.material.title],["p",p.material.instructions],["p",p.material.question]]){const e=document.createElement(tag);e.textContent=text;view.append(e);}view.hidden=false;$("next-prepare").disabled=false;say("已檢查來源與版本，只能成為待確認草稿。");}));
 $("next-prepare").addEventListener("click",guard(async()=>{if(!valid()||!proposal||proposal.raw!==$("next-import").value)throw Error("資料或建議已變更，請重新預覽");const p=M.proposal(proposal.raw,session.pin,session.cycle,api.pack);await api.prepare(p.material,session.pin);say("已載入教材預覽；最後仍需家長確認指派。");}));
 refresh();
}
window.LCNextPanel={launch,refresh};
})();
