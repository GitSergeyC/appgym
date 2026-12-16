// Закупки: список на месяц и на неделю во вкладке «Питание».
// Хранится в S.shop, попадает в выгрузку. Суммы — ввод вручную, подсказка цены — последняя введённая.
(function(){
const PER={month:"На месяц",week:"На неделю"};
const esc0=t=>String(t).replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
const money=n=>Math.round(n||0).toLocaleString("ru-RU");
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const todayStr=()=>{const d=new Date();return ymd(d)};
const shiftDate=(s,per,dir)=>{const d=new Date(s+"T12:00:00");
  if(per==="month")d.setMonth(d.getMonth()+dir);else d.setDate(d.getDate()+7*dir);return ymd(d)};
const fmtDay=s=>{const [y,m,d]=s.split("-");return d+"."+m+"."+y.slice(2)};

function ensure(){
  S.shop=S.shop||{};
  ["month","week"].forEach(p=>{S.shop[p]=S.shop[p]||{start:todayStr(),items:[]};S.shop[p].items=S.shop[p].items||[]});
  S.shop.arch=S.shop.arch||[];S.shopPrice=S.shopPrice||{};
}
const M=()=>MoneyAPI.M;
// куда относим покупку: стики — «Привычки → Сигареты → Стики / IQOS», остальное — «Продукты»
function catFor(n){return /стик|iqos|айкос|сигар|пачк|блок/i.test(n)?{c:"habit",s:"Сигареты",n:"Стики / IQOS"}:{c:"food",s:"Без уточнения",n}}
function moneyTx(it){
  if(!(+it.p>0))return;
  const m=M(),cat=catFor(it.n),acc=(m.acc[m.acc.length>1?1:0]||m.acc[0]).id;
  const tx={id:m.nid++,d:MoneyAPI.today(),t:"exp",c:cat.c,a:+it.p||0,acc,lines:[{c:cat.c,s:cat.s,n:cat.n||it.n,a:+it.p||0}],shop:it.id};
  m.tx.push(tx);it.tx=tx.id;
}
function dropTx(it){const m=M();if(it.tx){m.tx=m.tx.filter(t=>t.id!==it.tx);it.tx=null}}
function syncTx(it){const m=M();const t=it.tx&&m.tx.find(x=>x.id===it.tx);
  if(!it.done){dropTx(it);return}
  if(t){t.a=+it.p||0;if(t.lines[0])t.lines[0].a=t.a}else moneyTx(it)}
function sum(list,done){return list.items.filter(i=>!done||i.done).reduce((s,i)=>s+(+i.p||0),0)}
function row(per,i,it){
  return '<div class="shoprow'+(it.done?" done":"")+'">'+
    '<label class="shopchk"><input type="checkbox" data-sact="done" data-per="'+per+'" data-id="'+it.id+'"'+(it.done?" checked":"")+"></label>"+
    '<div class="shopname">'+esc0(it.n)+'<small>'+esc0(it.q||"")+"</small></div>"+
    '<input class="inp shopp" type="text" inputmode="numeric" value="'+(it.p||"")+'" placeholder="₸" data-sact="price" data-per="'+per+'" data-id="'+it.id+'" aria-label="Цена">'+
    '<button type="button" class="del" data-sact="del" data-per="'+per+'" data-id="'+it.id+'" aria-label="Удалить">×</button></div>';
}
function block(per){
  const L=S.shop[per];
  const items=L.items.map(it=>row(per,0,it)).join("")||'<div class="muted">Пока пусто. Добавь первую позицию ниже.</div>';
  return '<div class="shopblock"><div class="shophead"><b>'+PER[per]+'</b>'+
    '<label class="shopdate">с <input type="date" value="'+L.start+'" data-sact="start" data-per="'+per+'"></label></div>'+
    '<div class="shoptot">Итого <b>'+money(sum(L))+' ₸</b> · куплено <b>'+money(sum(L,true))+' ₸</b></div>'+
    items+
    '<div class="shopadd"><input class="inp" type="text" placeholder="Что купить" data-add="n" data-per="'+per+'" aria-label="Название">'+
    '<input class="inp" type="text" placeholder="кол-во" data-add="q" data-per="'+per+'" aria-label="Количество">'+
    '<input class="inp shopp" type="text" inputmode="numeric" placeholder="₸" data-add="p" data-per="'+per+'" aria-label="Цена">'+
    '<button type="button" class="chipbtn" data-sact="add" data-per="'+per+'">Добавить</button></div>'+
    '<button type="button" class="linkbtn" data-sact="copy" data-per="'+per+'">Скопировать на следующий период</button></div>';
}
function render(){
  const box=document.getElementById("shopBox");if(!box)return;
  ensure();
  box.innerHTML='<div class="label">Закупки</div>'+block("month")+block("week")+
    (S.shop.arch.length?'<div class="muted">Прошлых списков: '+S.shop.arch.length+"</div>":"");
}
function add(per,n,q,p){
  n=(n||"").trim();if(!n)return false;
  const L=S.shop[per];const price=p!=null&&p!==""?+String(p).replace(/\s/g,"").replace(",","."):(S.shopPrice[n.toLowerCase()]||0);
  L.items.push({id:Date.now()+Math.random().toString(36).slice(2,6),n,q:(q||"").trim(),p:price||0,done:false});
  if(price)S.shopPrice[n.toLowerCase()]=price;
  return true;
}
function copyList(per){
  const L=S.shop[per];if(!L.items.length){return}
  const start=shiftDate(L.start,per,1);
  S.shop.arch.unshift({per,start:L.start,items:L.items});S.shop.arch=S.shop.arch.slice(0,12);
  S.shop[per]={start,items:L.items.map(it=>({id:Date.now()+Math.random().toString(36).slice(2,6),n:it.n,q:it.q,p:it.p,done:false}))};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}

const box=()=>document.getElementById("shopBox");
document.addEventListener("click",e=>{const b=e.target.closest("[data-sact]");if(!b||!box()||!box().contains(b))return;
  const act=b.dataset.sact,per=b.dataset.per;ensure();
  if(act==="add"){const inp=q=>box().querySelector('[data-add="'+q+'"][data-per="'+per+'"]');
    if(!add(per,inp("n").value,inp("q").value,inp("p").value)){inp("n").focus();return}
    save();render();return}
  if(act==="del"){const it=S.shop[per].items.find(i=>i.id===b.dataset.id);if(it)dropTx(it);S.shop[per].items=S.shop[per].items.filter(i=>i.id!==b.dataset.id);save();MoneyAPI.rerender();render();return}
  if(act==="copy"){copyList(per);save();render();return}
});
document.addEventListener("change",e=>{const t=e.target;if(!t.dataset||!t.dataset.sact||!box()||!box().contains(t))return;
  ensure();const per=t.dataset.per;
  if(t.dataset.sact==="done"){const it=S.shop[per].items.find(i=>i.id===t.dataset.id);if(it){it.done=t.checked;syncTx(it)}}
  else if(t.dataset.sact==="price"){const it=S.shop[per].items.find(i=>i.id===t.dataset.id);
    if(it){it.p=+String(t.value).replace(/\s/g,"").replace(",",".")||0;if(it.p)S.shopPrice[it.n.toLowerCase()]=it.p;syncTx(it)}}
  else if(t.dataset.sact==="start"){if(t.value)S.shop[per].start=t.value}
  save();MoneyAPI.rerender();render();
});
window.renderShop=render;
document.addEventListener("DOMContentLoaded",()=>{const pf=document.getElementById("pageFood");if(!pf||document.getElementById("shopBox"))return;
  const s=document.createElement("section");s.className="card";s.id="shopBox";pf.appendChild(s);render()});
})();
