(()=>{"use strict";
const panel=document.getElementById("automation");
if(!panel)return;
const by=id=>document.getElementById(id);
const base="https://api.github.com/repos/musikfed/PLCodeStore/actions/workflows/";
const token=by("automation-token");
const message=by("automation-message");
const controls=["auto-on","auto-off","manual-run","auto-refresh","cleanup-preview","cleanup-run"].map(by);
let busy=false;
let auto=null,manual=null;
const label=state=>state==="active"?"Включён":state?.startsWith("disabled_")?"Выключен":"Неизвестно";
function show(){
  by("auto-status").textContent=label(auto);
  by("manual-status").textContent=manual==="active"?"Доступен":label(manual);
  const badge=by("auto-state");
  badge.textContent=auto==="active"?"Автоопрос включён":auto?.startsWith("disabled_")?"Автоопрос выключен · ручной режим":"Состояние не подтверждено";
  badge.dataset.state=auto==="active"?"active":auto?.startsWith("disabled_")?"disabled":"unknown";
  controls.forEach(b=>b.disabled=busy);
  by("auto-on").disabled=busy||auto==="active";
  by("auto-off").disabled=busy||!!auto?.startsWith("disabled_");
  by("manual-run").disabled=busy||!!manual?.startsWith("disabled_");
}
async function api(path,method="GET",body=null,credential=""){
 const headers={"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
 if(credential)headers.Authorization="Bearer "+credential;
 if(body!==null)headers["Content-Type"]="application/json";
 const response=await fetch(base+path,{method,headers,body:body===null?undefined:JSON.stringify(body),cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("GitHub API: HTTP "+response.status);
 if(response.status===204)return null;
 return response.json();
}
async function refresh(){
 const [a,m]=await Promise.allSettled([api("discover-auto.yml"),api("discover.yml")]);
 auto=a.status==="fulfilled"?a.value.state:null;
 manual=m.status==="fulfilled"?m.value.state:null;
 const last=await api("discover.yml/runs?per_page=1").catch(()=>null);
 const run=last?.workflow_runs?.[0];
 by("manual-last").textContent=run?("Последний запуск: "+new Date(run.created_at).toLocaleString("ru-RU")+(run.status==="completed"?" · "+(run.conclusion||"завершён"):" · "+run.status)):"По запросу владельца";
 show();
 if(!auto||!manual)throw Error("Не удалось подтвердить состояние workflow. Откройте Actions на GitHub.");
}
async function action(work){
 if(busy)return;
 busy=true;show();message.textContent="Запрашиваем GitHub…";
 try{await work();}catch(e){message.textContent=e.message;}finally{busy=false;show();}
}
function credential(){
 const t=token.value.trim();
 if(!t){token.focus();throw Error("Введите ограниченный токен Actions для PLCodeStore или откройте GitHub.");}
 if(!t.startsWith("github_pat_"))throw Error("Используйте только fine-grained PAT, ограниченный этим репозиторием.");
 return t;
}
async function toggle(enable){
 await api("discover-auto.yml/"+(enable?"enable":"disable"),"PUT",null,credential());
 await refresh();
 message.textContent=auto==="active"&&enable?"Автоопрос включён.":auto?.startsWith("disabled_")&&!enable?"Автоопрос выключен. Ручной опрос доступен.":"GitHub принял команду; состояние ещё не обновилось.";
}
async function dispatch(file,inputs){
 await api(file+"/dispatches","POST",{ref:"main",inputs},credential());
 message.textContent="GitHub принял запрос на запуск. Итог смотрите в Actions.";
}
by("auto-on").onclick=()=>action(()=>toggle(true));
by("auto-off").onclick=()=>action(()=>toggle(false));
by("auto-refresh").onclick=()=>action(async()=>{await refresh();message.textContent="Состояние обновлено."});
by("manual-run").onclick=()=>action(()=>dispatch("discover.yml",{full_scan:"false",propose_prs:"true"}));
by("cleanup-preview").onclick=()=>action(()=>dispatch("cleanup.yml",{execute:"false"}));
by("cleanup-run").onclick=()=>{if(confirm("Удалить завершённые запуски, кроме трёх последних на каждый workflow, независимо от даты? Удаление необратимо."))action(()=>dispatch("cleanup.yml",{execute:"true"}));};
by("automation-forget").onclick=()=>{token.value="";message.textContent="Токен очищен."};
window.addEventListener("pagehide",()=>{token.value="";});
panel.querySelector("details").addEventListener("toggle",e=>{if(e.target.open&&!auto&&!busy)action(async()=>{await refresh();message.textContent="Состояние обновлено.";});});
if(location.hash==="#automation")panel.querySelector("details").open=true;
show();
if(!busy)action(async()=>{await refresh();message.textContent="Состояние обновлено.";});
})();