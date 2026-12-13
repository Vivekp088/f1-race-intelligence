/* Persistent, accessible light/dark display control; no account, cookies or network calls. */
(function (root, factory) {
  "use strict";
  const api=factory();
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  if (typeof document!=="undefined") api.init();
  if(root)root.F1Theme=api;
})(typeof window!=="undefined"?window:null,function(){
  "use strict";
  const KEY="f1-race-intelligence-theme";
  const allowed=new Set(["dark","light","auto"]);
  function choose(stored,systemDark) {
    const value=allowed.has(stored)?stored:"auto";
    return {value,resolved:value==="auto"?(systemDark?"dark":"light"):value};
  }
  function read() {
    try{return localStorage.getItem(KEY)||"auto";}catch(_){return "auto";}
  }
  function systemDark() {
    return !window.matchMedia || window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function apply(value) {
    const state=choose(value,systemDark());
    document.documentElement.dataset.theme=state.resolved;
    document.documentElement.dataset.themePreference=state.value;
    const select=document.getElementById("f1-theme-choice");
    if(select)select.value=state.value;
    return state;
  }
  function init(){
    apply(read());
    function controls(){
      const nav=document.querySelector(".site-nav, .passport-nav, .standings-nav, .demo-header-links");
      if(!nav || document.getElementById("f1-theme-choice"))return;
      const label=document.createElement("label");
      label.className="f1-theme-label";
      label.setAttribute("for","f1-theme-choice");
      label.textContent="APPEARANCE";
      const select=document.createElement("select");
      select.id="f1-theme-choice";
      select.className="f1-theme-select";
      select.setAttribute("aria-label","Choose website color theme");
      for(const [value,text] of [["dark","Dark"],["light","Light"],["auto","System"]]){
        const option=document.createElement("option");
        option.value=value;
        option.textContent=text;
        select.append(option);
      }
      select.value=choose(read(),systemDark()).value;
      select.addEventListener("change",()=>{
        const value=allowed.has(select.value)?select.value:"auto";
        try{localStorage.setItem(KEY,value);}catch(_){}
        apply(value);
      });
      const field=document.createElement("div");field.className="f1-theme-control";
      field.append(label,select);
      nav.append(field);
    }
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",controls);
    else controls();
    if(window.matchMedia){
      const media=window.matchMedia("(prefers-color-scheme: dark)");
      if(media.addEventListener)media.addEventListener("change",()=>{
        if(choose(read(),true).value==="auto")apply("auto");
      });
    }
  }
  return {choose,init};
});
