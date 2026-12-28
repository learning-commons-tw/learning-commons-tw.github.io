/* LC32 synthetic UX candidate: accessible, in-page, explicit confirmation. */
(function(root){
"use strict";
function ask({title="請確認",text,confirmLabel="確認",cancelLabel="取消"}){
 if(root.LCConfirm.active)return Promise.resolve(false);
 return new Promise(resolve=>{
  const dialog=document.createElement("dialog");
  if(typeof dialog.showModal!=="function"){resolve(false);return;}
  const prior=document.activeElement,heading=document.createElement("h2"),description=document.createElement("p"),buttons=document.createElement("div"),yes=document.createElement("button"),no=document.createElement("button");
  heading.id="lc-confirm-heading";heading.textContent=title;description.id="lc-confirm-description";description.textContent=String(text);buttons.className="row";yes.type=no.type="button";yes.textContent=confirmLabel;no.textContent=cancelLabel;no.className="secondary";
  dialog.setAttribute("aria-labelledby",heading.id);dialog.setAttribute("aria-describedby",description.id);dialog.className="lc-confirm";
  buttons.append(yes,no);dialog.append(heading,description,buttons);document.body.append(dialog);
  root.LCConfirm.active=true;let finished=false;
  const finish=ok=>{if(finished)return;finished=true;root.LCConfirm.active=false;root.LCConfirm.cancel=null;if(dialog.open)dialog.close();dialog.remove();if(prior?.isConnected)prior.focus();resolve(ok);};
  root.LCConfirm.cancel=()=>finish(false);yes.addEventListener("click",()=>finish(true));no.addEventListener("click",()=>finish(false));dialog.addEventListener("cancel",e=>{e.preventDefault();finish(false);});dialog.addEventListener("close",()=>finish(false));
  try{dialog.showModal();no.focus();}catch(_){finish(false);}
 });
}
root.LCConfirm={ask,active:false,cancel:null};
})(window);
