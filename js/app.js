/* app.js: states (before / live / ended), live total + percentage bar, donors list, payment numbers, admin panel.
   With no backend link in config.js it runs a local DEMO (data kept in this browser only, admin key: demo). */
(function(){
'use strict';
const $=s=>document.querySelector(s),CFG=window.CHARITY||{},GRACE=6*3600e3,DAY=864e5;
const nf=n=>Math.round(n*100)/100,fmt=n=>(Math.round(n*100)/100).toLocaleString('en-US',{maximumFractionDigits:2});
const dayName=t=>new Date(t).toLocaleDateString('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long'});
const timeName=t=>new Date(t).toLocaleTimeString('ar-EG-u-nu-latn',{hour:'numeric',minute:'2-digit'});
const DW={1:'يوم واحد',2:'يومين',3:'ثلاثة أيام',4:'أربعة أيام',5:'خمسة أيام',6:'ستة أيام',7:'سبعة أيام',8:'ثمانية أيام',9:'تسعة أيام',10:'عشرة أيام'};
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
let tt=0;function toast(m,ms){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),ms||2600)}

/* ================= data layer ================= */
/* eventId من config.js: غيّره عشان تبدأ الحدث من جديد (بياناته منفصلة عن الحدث القديم) */
const EV=/^[\w-]{1,40}$/.test(CFG.eventId||'')?CFG.eventId:'event-1';
const DEMO_KEY=EV==='event-1'?'aud_charity_demo_v1':'aud_charity_demo_v1_'+EV;
function demoLoad(){try{const j=JSON.parse(localStorage.getItem(DEMO_KEY));if(j&&j.cfg)return j}catch(e){}
 const n=Date.now(),d={cfg:{start:n-36e5,end:n+2*DAY,initial:12500,goal:60000},donors:[],seq:0};[250,100,500,50,1000,200,75].forEach((a,i)=>d.donors.push({id:'d'+(++d.seq),a,t:n-(7-i)*6e5}));demoSave(d);return d}
const demoSave=d=>{try{localStorage.setItem(DEMO_KEY,JSON.stringify(d))}catch(e){}};
function demoView(d,admin){const c=d.cfg,now=Date.now(),sum=d.donors.reduce((s,x)=>s+x.a,0),total=(c.initial||0)+sum;
 const state=!c.start||!c.end?'unset':now<c.start?'before':now>c.end+GRACE?'ended':'live';
 const list=d.donors.map((x,i)=>({n:i+1,a:x.a,id:x.id})).reverse();
 if(!admin){if(state!=='live')return{ok:1,now,state,start:state==='before'?c.start:0,end:state==='before'?c.end:0};
  return{ok:1,now,state,start:c.start,end:c.end,total,pct:c.goal>0?Math.min(100,Math.round(total/c.goal*1000)/10):0,count:list.length,donors:list.map(x=>({n:x.n,a:x.a}))}}
 return{ok:1,admin:1,now,state,start:c.start,end:c.end,total,pct:c.goal>0?Math.min(100,Math.round(total/c.goal*1000)/10):0,count:list.length,donors:list,cfg:c,started:!!c.start&&now>=c.start}}
function demo(a,p){const d=demoLoad(),now=Date.now();
 if(a==='pub')return demoView(d,false);
 if(p.key!=='demo')return{ok:0,error:'key'};
 if(a==='add'){const v=Number(p.amount);if(!(v>0)||v>1e7)return{ok:0,error:'bad'};d.donors.push({id:'d'+(++d.seq),a:Math.round(v*100)/100,t:now});demoSave(d)}
 if(a==='del'){d.donors=d.donors.filter(x=>x.id!==p.id);demoSave(d)}
 if(a==='cfg'){const c=d.cfg,started=!!c.start&&now>=c.start;
  if(started&&(p.start!=null||p.initial!=null||p.goal!=null))return{ok:0,error:'locked'};
  const s=p.start!=null?+p.start:c.start,e=p.end!=null?+p.end:c.end,i=p.initial!=null?+p.initial:c.initial,g=p.goal!=null?+p.goal:c.goal;
  if(!(i>=0)||!(g>0)||!isFinite(s)||!isFinite(e))return{ok:0,error:'bad'};if(!(e>s))return{ok:0,error:'range'};if(!started&&p.start!=null&&s<now-6e4)return{ok:0,error:'past'};
  d.cfg={start:s,end:e,initial:i,goal:g};demoSave(d)}
 return demoView(d,true)}
async function call(a,p){if(!CFG.backend)return demo(a,p||{});
 const r=await fetch(CFG.backend,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({action:a,event:EV},p||{}))});return r.json()}
async function getPub(){if(!CFG.backend)return demo('pub');
 if(window.__pub){const p=window.__pub;window.__pub=null;try{const r=await p;if(r&&r.ok)return r}catch(e){}}   /* الطلب اللي بدأ من <head> */
 const u=CFG.backend+(CFG.backend.includes('?')?'&':'?')+'event='+encodeURIComponent(EV)+'&t='+Date.now();const r=await fetch(u);return r.json()}

/* ================= state ================= */
let KEY='';try{KEY=sessionStorage.getItem('aud_charity_key')||''}catch(e){}
let DATA=null,skew=0,timer=0,shown={amt:0,pct:0},lastN=0,lastCount=-1,lastSig='';
const nowS=()=>Date.now()+skew;

async function refresh(){let d;try{d=KEY?await call('adm',{key:KEY}):await getPub();if(KEY&&d&&!d.ok){KEY='';try{sessionStorage.removeItem('aud_charity_key')}catch(e){}d=await getPub()}}catch(e){fail();return schedule()}
 if(d&&d.ok){apply(d);if(!d.admin)saveCache(d)}else fail();schedule()}
function fail(){if(!DATA){const t=$('#bootT');if(t)t.textContent='تعذّر الاتصال، بنحاول تاني…'}}
/* أول فتح: لو في نسخة محفوظة من آخر زيارة والحدث شغال، الصفحة تظهر فورًا وبعدين الأرقام الجديدة تيجي فوقها */
const CK='aud_pub_v1_'+EV;
function saveCache(d){if(d.state!=='live')return;try{localStorage.setItem(CK,JSON.stringify(d))}catch(e){}}
function loadCache(){if(KEY||!CFG.backend)return;try{const d=JSON.parse(localStorage.getItem(CK));if(d&&d.ok&&d.state==='live'&&Date.now()<d.end+GRACE)apply(Object.assign({},d,{now:Date.now()}))}catch(e){}}
function schedule(){clearTimeout(timer);let ms=DATA?(CFG.pollSeconds||20)*1000:4000;
 if(DATA){const n=nowS(),c=DATA;if(c.state==='before'&&c.start)ms=Math.min(ms,Math.max(500,c.start-n+400));if(c.state==='live'&&c.end)ms=Math.min(ms,Math.max(500,c.end+GRACE-n+400))}
 timer=setTimeout(()=>{if(document.hidden)schedule();else refresh()},Math.min(ms,2147e3))}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});

function apply(d){const b=$('#boot');if(b)b.hidden=true;skew=(d.now||Date.now())-Date.now();DATA=d;const adm=!!d.admin;$('#admPill').hidden=!adm;
 if(adm||d.state==='live')live(d);else gate(d);adminUI(d)}

/* ================= gate (before / after) ================= */
function gate(d){$('#live').hidden=true;const g=$('#gate');g.hidden=false;const T=$('#gateT'),S=$('#gateS');
 if(d.state==='before'){T.innerHTML=`انتظر يوم <mark>${dayName(d.start)}</mark> إلى يوم <mark>${dayName(d.end)}</mark><br>لتجميع <mark>المشروع الخيري</mark>`;S.textContent=`من الساعة ${timeName(d.start)} حتى الساعة ${timeName(d.end)}`}
 else if(d.state==='ended'){T.innerHTML=`تم <mark>انتهاء</mark> الحدث`;S.textContent='شكرًا لكل من ساهم، جزاكم الله خيرًا.'}
 else{T.innerHTML=`المشروع الخيري <mark>قريبًا</mark>`;S.textContent=''}}

/* ================= live ================= */
function countTo(el,from,to,dur,f){if(reduce||from===to){el.textContent=f(to);return}const t0=performance.now();(function s(t){const u=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-u,3);el.textContent=f(from+(to-from)*e);if(u<1)requestAnimationFrame(s)})(t0)}
function live(d){$('#gate').hidden=true;$('#live').hidden=false;
 const total=+d.total||0,pct=+d.pct||0;countTo($('#amt'),shown.amt,total,1400,fmt);shown.amt=total;
 $('#barFg').style.width=pct+'%';$('#bar').setAttribute('aria-valuenow',String(pct));countTo($('#pct'),shown.pct,pct,1500,v=>(Math.round(v*10)/10).toString());shown.pct=pct;
 note(d);donors(d)}
function note(d){const e=$('#eventNote');if(!d.start||!d.end){e.hidden=true;return}e.hidden=false;const n=Math.max(1,Math.round((d.end-d.start)/DAY));
 e.innerHTML=`حدثٌ لمدة <b>${DW[n]||n+' أيام'}</b>، من يوم <b>${dayName(d.start)}</b> إلى يوم <b>${dayName(d.end)}</b>. نحاول خلاله أن نجمع أكبر قدرٍ ممكن من التبرعات قبل بداية السنة الجديدة.`}
function donors(d){const dl=$('#dl'),list=d.donors||[],adm=!!d.admin,cnt=d.count!=null?d.count:list.length;
 $('#dcnt').textContent=!cnt?'':cnt===1?'متبرع واحد':cnt===2?'متبرعان':`${cnt} ${cnt>10?'متبرعًا':'متبرعين'}`;$('#dEmpty').hidden=!!list.length;
 const sig=(adm?'a':'p')+cnt+'|'+list.map(x=>x.n+':'+x.a).join();if(sig===lastSig){lastCount=cnt;return}lastSig=sig;   /* مفيش تغيير: متعيدش بناء القايمة */
 const fresh=lastCount>=0&&cnt>lastCount,frag=document.createDocumentFragment();
 list.forEach(x=>{const li=document.createElement('li');if(fresh&&x.n>lastN)li.classList.add('new');
  li.innerHTML=`<span class="n">#${x.n}</span><span class="a"><small>جنيه</small><span>${fmt(x.a)}</span></span>`;
  if(adm&&x.id){const b=document.createElement('button');b.type='button';b.className='x';b.textContent='✕';b.title='حذف هذا التبرع';b.onclick=()=>delDonation(x);li.append(b)}frag.append(li)});dl.replaceChildren(frag);
 lastN=list.length?Math.max(...list.map(x=>x.n)):0;lastCount=cnt;if(fresh)dl.scrollTop=0;listArrow()}
function listArrow(){const dl=$('#dl'),more=dl.scrollHeight-dl.scrollTop-dl.clientHeight>10;$('#dlDown').hidden=!more;dl.classList.toggle('end',!more)}
$('#dl').addEventListener('scroll',listArrow,{passive:true});addEventListener('resize',listArrow);
$('#dlDown').onclick=()=>{const dl=$('#dl');dl.scrollBy({top:dl.clientHeight*.8,behavior:reduce?'auto':'smooth'})};
async function delDonation(x){if(!confirm(`حذف التبرع رقم ${x.n} (${fmt(x.a)} جنيه)؟`))return;const r=await call('del',{key:KEY,id:x.id});if(r.ok){apply(r);toast('تم حذف التبرع')}else toast('تعذّر الحذف')}

/* chips, payment cards, the 3D bed */
(function(){const c=$('#chips');(CFG.chips||[]).slice(0,4).forEach(t=>{const p=document.createElement('p');p.className='chip';p.textContent=t;c.append(p)});
 $('#siteTitle').textContent=CFG.title||'';$('#siteSub').textContent=CFG.subtitle||'';$('#eyebrow').textContent=CFG.subtitle||'';$('#heroLead').textContent=CFG.goalLine||'';
 const ICON={vf:'<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/></svg>',ip:'<svg viewBox="0 0 24 24"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>'};
 const g=$('#pay');(CFG.pay||[]).forEach(p=>{const b=document.createElement('button');b.type='button';b.className='pcard '+(p.brand||'vf');
  b.innerHTML=`<span class="pic">${ICON[p.brand]||ICON.vf}</span><span class="pn"><b></b><span class="num"></span><em class="pc">اضغط للنسخ</em></span>`;b.querySelector('b').textContent=p.name;b.querySelector('.num').textContent=p.num;
  b.onclick=async()=>{try{await navigator.clipboard.writeText(p.num)}catch(e){const x=document.createElement('textarea');x.value=p.num;x.style.cssText='position:fixed;opacity:0';document.body.append(x);x.select();try{document.execCommand('copy')}catch(_){}x.remove()}
   b.classList.add('done');b.querySelector('.pc').textContent='تم النسخ ✓';toast('تم نسخ الرقم ✓');setTimeout(()=>{b.classList.remove('done');b.querySelector('.pc').textContent='اضغط للنسخ'},1800)};g.append(b)})})();

/* ================= admin ================= */
const login=$('#login');
function openLogin(){if(KEY){$('#admin').hidden=false;return}$('#loginK').value='';$('#loginE').hidden=true;login.showModal();setTimeout(()=>$('#loginK').focus(),50)}
$('#admLink').onclick=openLogin;if(location.hash==='#admin')addEventListener('load',()=>setTimeout(openLogin,300));addEventListener('hashchange',()=>{if(location.hash==='#admin')openLogin()});
$('#loginX').onclick=()=>login.close();
$('#loginF').onsubmit=async e=>{e.preventDefault();const k=$('#loginK').value.trim();if(!k)return;$('#loginGo').disabled=true;let r;try{r=await call('adm',{key:k})}catch(x){r=null}$('#loginGo').disabled=false;
 if(r&&r.ok){KEY=k;try{sessionStorage.setItem('aud_charity_key',k)}catch(x){}login.close();apply(r);$('#admin').hidden=false;toast('أهلاً بك')}else{$('#loginE').textContent=r?'المفتاح غير صحيح':'تعذّر الاتصال، حاول مرة أخرى';$('#loginE').hidden=false}};
$('#admToggle').onclick=()=>{const o=$('#admBody').hidden;$('#admBody').hidden=!o;$('#admToggle').setAttribute('aria-expanded',String(o))};
$('#admOut').onclick=()=>{KEY='';try{sessionStorage.removeItem('aud_charity_key')}catch(e){}$('#admin').hidden=true;lastCount=-1;refresh()};
const loc=t=>t?new Date(t-new Date(t).getTimezoneOffset()*6e4).toISOString().slice(0,16):'';
function adminUI(d){const box=$('#admin');if(!d.admin){box.hidden=true;return}
 if(KEY&&box.hidden&&!login.open)box.hidden=false;
 $('#admState').textContent=d.state==='live'?'الموقع ظاهر للزوار':d.state==='before'?'مخفي عن الزوار (قبل البدء)':d.state==='ended'?'مخفي عن الزوار (انتهى)':'لم يتم ضبط الحدث بعد';
 const set=$('#setBox');if(!set.open||!set.dataset.f){fillSettings(d)}if(d.state==='unset'&&!set.dataset.f){set.open=true}}
function fillSettings(d){const c=d.cfg||{};$('#sInit').value=c.initial!=null?c.initial:'';$('#sGoal').value=c.goal||'';$('#sStart').value=loc(c.start);$('#sEnd').value=loc(c.end);
 ['#sInit','#sGoal','#sStart'].forEach(s=>$(s).disabled=!!d.started);$('#lockNote').hidden=!d.started;$('#setBox').dataset.f='1'}
$('#setBox').addEventListener('toggle',()=>{if($('#setBox').open&&DATA)fillSettings(DATA)});
$('#addF').onsubmit=async e=>{e.preventDefault();const v=parseFloat($('#addA').value);if(!(v>0))return;const b=$('#addGo');b.disabled=true;
 let r;try{r=await call('add',{key:KEY,amount:v})}catch(x){r=null}b.disabled=false;
 if(r&&r.ok){$('#addA').value='';apply(r);toast(`تمت إضافة ${fmt(v)} جنيه`)}else toast(r&&r.error==='key'?'انتهت الجلسة، ادخل تاني':'تعذّرت الإضافة')};
const ERR={locked:'بدأ الحدث: لا يمكن تعديل المبلغ الابتدائي أو الهدف أو موعد البداية.',past:'موعد البداية لازم يكون في المستقبل.',range:'نهاية الحدث لازم تكون بعد البداية.',bad:'في قيمة غير صحيحة، راجع الأرقام والتواريخ.',key:'انتهت الجلسة، ادخل تاني.'};
$('#setF').onsubmit=async e=>{e.preventDefault();const started=DATA&&DATA.started,p={key:KEY},ts=v=>v?new Date(v).getTime():NaN;
 const end=ts($('#sEnd').value);if(!isFinite(end)){return setErr('حدد موعد النهاية.')}p.end=end;
 if(!started){const st=ts($('#sStart').value);if(!isFinite(st))return setErr('حدد موعد البداية.');p.start=st;p.initial=parseFloat($('#sInit').value||'0');p.goal=parseFloat($('#sGoal').value);if(!(p.goal>0))return setErr('اكتب الهدف الإجمالي.')}
 $('#setGo').disabled=true;let r;try{r=await call('cfg',p)}catch(x){r=null}$('#setGo').disabled=false;
 if(r&&r.ok){$('#setE').hidden=true;apply(r);fillSettings(r);toast('تم حفظ الإعدادات')}else setErr(r?(ERR[r.error]||'تعذّر الحفظ'):'تعذّر الاتصال')};
function setErr(m){const e=$('#setE');e.textContent=m;e.hidden=false}

loadCache();refresh();
})();
