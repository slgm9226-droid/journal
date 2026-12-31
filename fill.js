// 수어센터 업무일지 채우기 — 협회 시스템 등록 화면의 입력칸만 채웁니다. 등록 버튼은 누르지 않습니다.
(function(){
var F=document.transForm;
var APP=(document.currentScript&&document.currentScript.src)?new URL(document.currentScript.src).origin:"*";
var path=location.pathname,pageKind=/week_form\.php/.test(path)?"week":/edu2_form\.php/.test(path)?"program":/edu_form\.php/.test(path)?"edu":/trans_form\.php/.test(path)?((F&&F.doc_type&&F.doc_type.value==="C")?"counsel":"trans"):"";
var KN={trans:"통역",counsel:"상담",edu:"수어교육",program:"기타프로그램",week:"주간업무일지"},KS={trans:"통역관리",counsel:"상담관리",edu:"수어교육관리",program:"기타프로그램관리",week:"주간업무관리"};
if(!F||!pageKind){if(/\/trans_admin\/[a-z0-9]+_list\.php/.test(path)){importPanel();return;}alert("이 화면에는 채울 칸이 없습니다.\n\n협회 시스템에 로그인되어 있는지 확인하고, 업무일지 앱의 ‘기록 복사하고 등록 화면 열기’를 다시 눌러 주세요.");return;}
if((F.trans_seq&&F.trans_seq.value)||(F.edu_seq&&F.edu_seq.value)){alert("이미 등록된 기록 화면입니다. ‘신규등록’ 화면에서 사용하세요.");return;}
var old=document.getElementById("ksl-fill");if(old)old.remove();
var box=document.createElement("div");box.id="ksl-fill";
box.style.cssText="position:fixed;right:14px;bottom:14px;z-index:2147483647;width:360px;max-height:60vh;overflow:auto;background:#fff;color:#172847;border:3px solid #184bad;border-radius:12px;padding:14px;font:14px/1.55 'Malgun Gothic',sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);text-align:left";
box.innerHTML="<b style='font-size:16px'>업무일지 채우기</b><p style='margin:6px 0'>앱에서 복사했다면 지금 <b>Ctrl+V</b>를 누르세요. (마우스 오른쪽 단추 → 붙여넣기도 됩니다)</p><textarea aria-label='붙여넣기' style='width:100%;height:46px;font-size:12px'></textarea><div class='ksl-out'></div><p style='margin:8px 0 0;text-align:right'><button type='button' class='ksl-close'>닫기</button></p>";
document.body.appendChild(box);
var ta=box.querySelector("textarea"),out=box.querySelector(".ksl-out");ta.focus();
box.querySelector(".ksl-close").onclick=function(){box.remove();};
ta.addEventListener("paste",function(e){var t=(e.clipboardData||window.clipboardData).getData("text");e.preventDefault();run(t);});
ta.addEventListener("input",function(){if(ta.value.trim().charAt(0)==="{")run(ta.value);});
function importPanel(){
var old2=document.getElementById("ksl-fill");if(old2)old2.remove();
var bx=document.createElement("div");bx.id="ksl-fill";
bx.style.cssText="position:fixed;right:14px;bottom:14px;z-index:2147483647;width:360px;max-height:60vh;overflow:auto;background:#fff;color:#172847;border:3px solid #1f5b6b;border-radius:12px;padding:14px;font:14px/1.55 'Malgun Gothic',sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);text-align:left";
var canSend=!!(window.opener&&!window.opener.closed&&APP!=="*");
bx.innerHTML="<b style='font-size:16px'>지난 기록 가져오기</b><p style='margin:6px 0;background:#fff3d9;color:#674207;padding:8px;border-radius:8px'>여기는 <b>목록 화면</b>입니다. 기록을 등록하려던 것이면 앱에서 ‘기록 복사하고 등록 화면 열기’를 누른 뒤, 열린 등록 화면에서 다시 눌러 주세요.</p><p style='margin:6px 0'>최근 <b>수어교육·기타프로그램</b> 각 40건과 <b>주간업무일지</b> 30주를 읽어서 업무일지 앱에 참고용으로 보냅니다. 협회 시스템에는 아무것도 바꾸지 않습니다.</p>"+
 (canSend?"<p><button type='button' class='ksl-go' style='font-weight:700;padding:6px 14px'>가져오기 시작</button></p>":"<p style='color:#a02424'>업무일지 앱(PC) 처음 화면의 <b>협회 목록 열기</b> 단추로 이 화면을 열어야 앱으로 보낼 수 있습니다.</p>")+
 "<div class='ksl-prog'></div><p style='margin:8px 0 0;text-align:right'><button type='button' class='ksl-close'>닫기</button></p>";
document.body.appendChild(bx);
bx.querySelector(".ksl-close").onclick=function(){bx.remove();};
var prog=bx.querySelector(".ksl-prog"),go=bx.querySelector(".ksl-go");
window.addEventListener("message",function(ev){if(ev.origin!==APP||!ev.data||ev.data.k!=="ksl-import-done")return;prog.innerHTML="<p style='color:#11634d'><b>앱에 "+ev.data.added+"건을 넣었습니다.</b>"+(ev.data.skipped?" (이미 있던 "+ev.data.skipped+"건 제외)":"")+" 이 창은 닫아도 됩니다.</p>";});
if(!go)return;
go.onclick=function(){go.disabled=true;
 var getDoc=function(u){return fetch(u,{credentials:"same-origin"}).then(function(r){return r.text();}).then(function(t){return new DOMParser().parseFromString(t,"text/html");});};
 var ids=function(u,n){return getDoc(u).then(function(d){var m=d.documentElement.innerHTML.match(/_detail\('(\d+)'\)/g)||[];return m.map(function(x){return x.replace(/\D/g,"");});}).catch(function(){return [];});};
 var lists=[["edu","edu_list.php?",40,"edu_form.php?doc_type=R&page=1&modify="],["program","edu2_list.php?",40,"edu2_form.php?doc_type=R&page=1&modify="],["week","week_list.php?doc_type=C&",30,"week_form.php?doc_type=C&page=1&modify="]];
 var jobs=[];prog.innerHTML="<p>목록을 읽는 중…</p>";
 Promise.all(lists.map(function(L){return Promise.all([ids(L[1]+"page=1"),ids(L[1]+"page=2")]).then(function(r){var seen={},a=[];r[0].concat(r[1]).forEach(function(i){if(!seen[i]){seen[i]=1;a.push(i);}});a.slice(0,L[2]).forEach(function(i){jobs.push([L[0],i,L[3]+i]);});});})).then(function(){
  var items=[],done=0,fail=0,idx=0;
  var val=function(F,n){var e=F.elements[n];return e&&e.value!=null?String(e.value).trim():"";};
  var one=function(j){return getDoc(j[2]).then(function(d){var F=d.forms.transForm;if(!F){fail++;return;}
   if(j[0]==="week"){var days=[];for(var i=1;i<=7;i++)days.push(val(F,"etc_content_"+i));items.push({kind:"week",sysId:"week:"+j[1],date:val(F,"report_dt").slice(0,10),days:days});return;}
   var st=[].slice.call(F.querySelectorAll("[name='visitPersonNm[]']")).map(function(e){return e.value.trim();}).filter(Boolean);
   var et=F.querySelector("[name=etc_type]:checked");var p2=function(n){var v=val(F,n);return v.length===1?"0"+v:v;};
   items.push({kind:j[0],sysId:j[0]+":"+j[1],teacher:val(F,"teacher_nm"),program:val(F,"lecture_nm"),group:val(F,"location_grp_nm"),aidTeacher:val(F,"aid_teacher_nm"),date:val(F,"edu_dt").slice(0,10),
    start:val(F,"start_time_1")?p2("start_time_1")+":"+p2("start_time_2"):"",end:val(F,"end_time_1")?p2("end_time_1")+":"+p2("end_time_2"):"",place:val(F,"edu_place"),etcType:et?et.value:"",students:st,content:val(F,"edu_content"),result:val(F,"evaluation")});
  }).catch(function(){fail++;}).then(function(){done++;prog.innerHTML="<p>기록을 읽는 중… "+done+" / "+jobs.length+"</p>";});};
  var worker=function(){if(idx>=jobs.length)return Promise.resolve();var j=jobs[idx++];return one(j).then(worker);};
  return Promise.all([worker(),worker(),worker(),worker()]).then(function(){
   if(!items.length){prog.innerHTML="<p style='color:#a02424'>가져올 기록을 찾지 못했습니다. 로그인되어 있는지 확인하세요.</p>";go.disabled=false;return;}
   try{window.opener.postMessage({k:"ksl-import",v:1,items:items},APP);prog.innerHTML="<p>"+items.length+"건을 앱으로 보냈습니다"+(fail?" (읽지 못한 "+fail+"건 제외)":"")+". 앱 화면을 확인하세요.</p>";}
   catch(x){prog.innerHTML="<p style='color:#a02424'>앱으로 보내지 못했습니다. 앱 창이 열려 있는지 확인하세요.</p>";go.disabled=false;}
  });
 });
};
}
function h(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function run(t){
var d;try{d=JSON.parse(t);}catch(x){out.innerHTML="<p style='color:#a02424'>업무일지 앱의 ‘기록 복사하고 등록 화면 열기’로 복사한 내용이 아닙니다.</p>";return;}
if(!d||d.k!=="ksl-fill"){out.innerHTML="<p style='color:#a02424'>업무일지 앱에서 복사한 내용이 아닙니다.</p>";return;}
var dk=KN[d.kind]?d.kind:"trans",isEduK=dk==="edu"||dk==="program";
if(dk!==pageKind){out.innerHTML="<p style='color:#a02424'><b>"+KN[dk]+" 기록입니다.</b> "+KS[dk]+"의 "+(dk==="week"?"작성":"신규 작성")+" 화면을 열고 다시 눌러 주세요.</p>";return;}
if(dk==="week"){var rd=F.report_dt?F.report_dt.value:"";if(rd!==d.date){out.innerHTML="<p style='color:#a02424'><b>다른 주의 화면입니다.</b> 이 화면은 "+h(rd||"날짜 없음")+", 복사한 일지는 "+h(d.date)+"(월) 주입니다.</p><p><button type='button' class='ksl-goweek'>"+h(d.date)+" 주 화면으로 이동</button></p><p style='font-size:12px;margin:4px 0 0'>이동한 뒤 ‘업무일지 채우기’를 다시 누르고 Ctrl+V 하세요.</p>";box.querySelector(".ksl-goweek").onclick=function(){location.href="week_form.php?doc_type=C&report_dt="+encodeURIComponent(d.date);};return;}}
var P=dk==="counsel"?"상담":"수어통역",N=dk==="counsel"?"상담":"통역",PS=dk==="counsel"?"상담사":"수어통역사";
var done=[],warn=[],todo=[];
// 같은 화면에 다른 기록을 다시 채울 때 앞 기록의 값이 남지 않게, 채우기 전 상태로 되돌리고 시작합니다.
var OWN=/^(translater_nm|teacher_nm|aid_teacher_nm|lecture_nm|location_grp_nm|(edu|trans)_dt|(start|end)_time_[12]|edu_duration|trans_duration_\d|(edu|trans)_place|etc_type|edu_content|evaluation|program_nm|trans_support_type|req_type|job_yn|person_type\[\]|trans_type|content_type|trans_content|trans_result|etc_content_\d)$/;
if(!F.__kslSnap)F.__kslSnap=[].slice.call(F.elements).filter(function(e){return OWN.test(e.name);}).map(function(e){return [e,e.value,e.checked];});
else{F.__kslSnap.forEach(function(s){if(s[0].type==="radio"||s[0].type==="checkbox")s[0].checked=s[2];else s[0].value=s[1];});
 (F.__kslMarks||[]).forEach(function(e){e.style.background="";e.style.outline="";});
 if(window.__kslFillId&&window.__kslFillId!==d.id)warn.push("이 화면에 다른 기록을 먼저 채웠습니다. 의뢰인과 참석인원이 이 기록의 것인지 꼭 확인하세요.");}
F.__kslMarks=[];
function mark(el){F.__kslMarks.push(el);el.style.background="#fff3b0";el.style.outline="2px solid #e0a73a";}
function text(name,val,label,max){var el=F.elements[name];if(!el){warn.push(label+": 입력칸을 찾지 못함");return;}if(val==null||val===""){return;}
 if(el.value&&el.value!==val&&(name==="translater_nm"||name==="teacher_nm"))warn.push((name==="teacher_nm"?"강사명":PS)+": 화면의 ‘"+el.value+"’을 ‘"+val+"’로 바꿈");
 if(max&&val.length>max)warn.push(label+": "+max+"자 제한보다 깁니다 ("+val.length+"자). 줄여 주세요.");
 el.value=val;mark(el);done.push(label);}
function pick(name,label,val,map){var els=F.querySelectorAll("[name='"+name+"']"),hit=null;for(var i=0;i<els.length;i++){var lt=lab(els[i]);if(lt===val)hit=els[i];}
 if(!val){return;}if(!hit){warn.push(label+": ‘"+val+"’ 선택지를 찾지 못함");return;}hit.checked=true;mark(hit.parentNode||hit);try{hit.dispatchEvent(new Event("change",{bubbles:true}));}catch(x){}done.push(label);}
function lab(el){var n=el.nextSibling,s="";while(n&&!(n.nodeType===1&&n.tagName==="INPUT")){s+=n.textContent||"";n=n.nextSibling;if(s.trim().length>10)break;}return s.replace(/\s+/g," ").trim();}
if(dk==="week"){
var DN="월화수목금토일",changed=[],left=[];
for(var wi=0;wi<7;wi++){var wel=F.elements["etc_content_"+(wi+1)],wv=(d.days&&d.days[wi])||"";if(!wel){warn.push(DN.charAt(wi)+"요일 기타: 입력칸을 찾지 못함");continue;}if(!wv){if(wel.value.trim())left.push(DN.charAt(wi));continue;}
 var wcur=wel.value.replace(/\s+$/,"");if(wcur&&wcur!==wv)changed.push(DN.charAt(wi));wel.value=wv;mark(wel);done.push(DN.charAt(wi)+"요일 기타");}
if(changed.length)warn.push("이미 적혀 있던 "+changed.join("·")+"요일 기타 내용을 앱 내용으로 바꿨습니다. 확인하세요.");
if(left.length)warn.push("앱에는 비어 있는 "+left.join("·")+"요일 기타에 협회 화면의 내용이 남아 있습니다. 필요 없으면 직접 지우세요.");
var tcn=0;for(var tj=1;tj<=7;tj++){var tel=F.elements["trans_content_"+tj];if(tel&&tel.value.trim())tcn++;}
todo.push(tcn?"통역및상담 칸은 협회 시스템이 채운 그대로 두었습니다. 빠진 건이 없는지 확인하세요.":"통역및상담 칸이 비어 있습니다. 이 주의 통역·상담을 먼저 등록했는지 확인하세요.");
d.client="";d.deafNames="";d.hearingNames="";
}else if(isEduK){
text("teacher_nm",d.interpreter,"강사명",20);text("aid_teacher_nm",d.aidTeacher,"보조강사명",40);text("lecture_nm",d.program,dk==="edu"?"강좌명":"프로그램명",40);text("location_grp_nm",d.group,"단체명",40);
var me=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date||"");
if(me&&F.edu_dt){var de=new Date(+me[1],+me[2]-1,+me[3]),ve=null;try{ve=window.jQuery&&jQuery.datepicker?jQuery.datepicker.formatDate(jQuery.datepicker._defaults.dateFormat||"yy-mm-dd",de):null;}catch(x){ve=null;}if(!ve)ve=d.date;F.edu_dt.value=ve;mark(F.edu_dt);done.push("날짜");}
var se=(d.start||"").split(":"),ee=(d.end||"").split(":");
if(se.length===2&&ee.length===2){F.start_time_1.value=se[0];F.start_time_2.value=se[1];F.end_time_1.value=ee[0];F.end_time_2.value=ee[1];[F.start_time_1,F.start_time_2,F.end_time_1,F.end_time_2].forEach(mark);done.push("시작·종료 시각");
 if(typeof window.chk_time==="function"){window.chk_time();var gm=+((F.elements.edu_duration||{}).value)||0;if(d.total!=null&&gm!==d.total)warn.push("총 시간이 앱 계산("+d.total+"분)과 화면("+gm+"분)이 다릅니다.");else done.push("총 시간(자동 계산)");}
 else todo.push("총 시간이 계산되지 않았습니다. 시각 칸을 한 번 눌렀다가 나오세요.");}
text("edu_place",d.place,dk==="edu"?"교육장소":"장소",70);
if(dk==="program")pick("etc_type","구분",d.etcType);
text("edu_content",d.content,KN[dk]+"내용");
text("evaluation",d.result,"평가");
d.client="";d.deafNames="";d.hearingNames=d.students||"";
}else{
text("translater_nm",d.interpreter,PS,20);
var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date||"");
if(m&&F.trans_dt){var dt=new Date(+m[1],+m[2]-1,+m[3]),v;
 try{v=window.jQuery&&jQuery.datepicker?jQuery.datepicker.formatDate("yy-mm-dd-DD ",dt,jQuery.datepicker._defaults):null;}catch(x){v=null;}
 if(!v)v=d.date+"-"+"일월화수목금토".charAt(dt.getDay())+" ";
 F.trans_dt.value=v;mark(F.trans_dt);done.push(P+"일");}
var st=(d.start||"").split(":"),en=(d.end||"").split(":");
if(st.length===2&&en.length===2){F.start_time_1.value=st[0];F.start_time_2.value=st[1];F.end_time_1.value=en[0];F.end_time_2.value=en[1];
 [F.start_time_1,F.start_time_2,F.end_time_1,F.end_time_2].forEach(mark);done.push("시작·종료 시각");
 if(typeof window.chk_time==="function"){window.chk_time();
  var got=[1,2,3,4].map(function(i){return +(F.elements["trans_duration_"+i]||{}).value||0;});
  if(d.bands&&got.join()!==d.bands.join())warn.push("시간대별 분이 앱 계산("+d.bands.join("·")+")과 화면("+got.join("·")+")이 다릅니다.");
  else done.push("시간대별 분(자동 계산)");}
 else todo.push("시간대별 분이 계산되지 않았습니다. 시각 칸을 한 번 눌렀다가 나오세요.");}
text("trans_place",d.place,P+"장소",40);
text("program_nm",d.program,"프로그램명");
pick("trans_support_type","분류",d.division);
pick("req_type","의뢰방법",d.request);
if(d.kind==="counsel"&&d.consultType)pick("job_yn","상담구분",d.consultType);
var boxes=F.querySelectorAll("[name='person_type[]']");if(boxes.length&&d.targets){var hits=0;for(var i=0;i<boxes.length;i++){var on=d.targets.indexOf(lab(boxes[i]))>=0;boxes[i].checked=on;if(on){mark(boxes[i].parentNode||boxes[i]);hits++;}}
 if(hits!==d.targets.length)warn.push(N+"대상 일부를 찾지 못함");else done.push(N+"대상");}
pick("trans_type",N+"방법",d.method);
pick("content_type",N+"영역",d.area);
text("trans_content",d.content,P+"내용");
text("trans_result",d.result,"결과",200);
}
// 채운 뒤 이 화면에서 고친 값을 ‘등록’할 때 앱에 알려 주기 위해, 채운 직후의 값을 기억해 둡니다.
var read=(function(){
 var v=function(n){var e=F.elements[n];return e&&typeof e.value==="string"?e.value:null;},hm=function(n){var a=v(n+"_time_1"),b=v(n+"_time_2");return /^\d{1,2}$/.test(a||"")&&/^\d{1,2}$/.test(b||"")?("0"+a).slice(-2)+":"+("0"+b).slice(-2):null;};
 var on=function(n){return [].slice.call(F.querySelectorAll("[name='"+n+"']")).filter(function(e){return e.checked;}).map(lab);},one=function(n){var a=on(n);return a.length===1?a[0]:null;},day=function(n){var x=v(n);return x?x.trim().slice(0,10):null;};
 return function(){var o={};
  if(dk==="week"){for(var i=1;i<=7;i++)o["w"+i]=v("etc_content_"+i);return o;}
  o.start=hm("start");o.end=hm("end");
  if(isEduK){o.date=day("edu_dt");o.place=v("edu_place");o.program=v("lecture_nm");o.group=v("location_grp_nm");o.aidTeacher=v("aid_teacher_nm");o.content=v("edu_content");o.result=v("evaluation");if(dk==="program")o.etcType=one("etc_type");}
  else{o.date=day("trans_dt");o.place=v("trans_place");o.program=v("program_nm");o.content=v("trans_content");o.result=v("trans_result");o.division=one("trans_support_type");o.request=one("req_type");o.method=one("trans_type");o.area=one("content_type");o.targets=on("person_type[]");if(dk==="counsel")o.consultType=one("job_yn");}
  return o;};
})();
var filled=read();
window.__kslEdits=function(){var now=read(),ed={};for(var k in now){if(now[k]===null||JSON.stringify(now[k])===JSON.stringify(filled[k]))continue;ed[k]={from:dk==="week"?((d.days&&d.days[k.slice(1)-1])||""):(d[k]||(k==="targets"?[]:"")),to:now[k]};}return ed;};
var html="<p style='margin:8px 0;color:#11634d'><b>"+done.length+"개 항목을 채웠습니다.</b> 노란 칸을 확인하세요.</p>";
html+="<div class='ksl-time' role='status'></div>";
if(warn.length)html+="<div style='background:#fff3d9;color:#674207;padding:8px;border-radius:8px;margin:6px 0'>"+warn.map(h).join("<br>")+"</div>";
html+="<p style='margin:8px 0 4px'><b>직접 할 일</b></p><ol style='margin:0;padding-left:20px'>";
if(F.req_name&&!F.req_name.value){html+="<li>의뢰인 선택: <button type='button' class='ksl-client'>‘"+h(d.client)+"’ 검색 창 열기</button></li>";}
var dn=(d.deafNames||"").split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean),hn=(d.hearingNames||"").split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean);
if(dn.length)html+="<li>참석인원(농인) 선택: "+dn.map(function(n,i){return "<button type='button' class='ksl-person' data-kind='deaf' data-name='"+h(n)+"'>"+h(n)+"</button>";}).join(" ")+"</li>";
else if(!isEduK&&dk!=="week")html+="<li>앱에 참석 농인이 적혀 있지 않습니다. 함께한 분이 있으면 참석인원(농인)에서 선택하세요.</li>";
if(hn.length)html+="<li>"+(dk==="edu"?"수강인원":dk==="program"?"프로그램실인원":"참석인원(청인)")+" 선택: "+hn.map(function(n){return "<button type='button' class='ksl-person' data-kind='hearing' data-name='"+h(n)+"'>"+h(n)+"</button>";}).join(" ")+"</li>";
todo.forEach(function(x){html+="<li>"+h(x)+"</li>";});
var linked=false;try{linked=!!(window.opener&&!window.opener.closed);}catch(x){linked=false;}
html+="<li>틀린 곳은 이 화면에서 바로 고쳐도 됩니다. "+(linked?"고친 값은 <b>등록</b>할 때 앱 기록에도 저장됩니다.":"고친 값은 앱에 저장되지 않으니 앱에서도 고쳐 주세요.")+"</li>";
html+="<li>내용을 확인한 뒤 화면 아래 <b>등록</b>을 직접 누르세요.</li>"+(linked?"<li>등록되면 앱에 <b>입력 완료</b>가 자동으로 표시됩니다.</li>":"<li>앱으로 돌아가 <b>등록 완료로 표시</b>를 누르세요. (앱의 ‘등록 화면 열기’로 연 화면이면 자동으로 표시됩니다.)</li>")+"</ol>";
window.__kslFillId=d.id;window.__kslFillKind=dk;window.__kslFillSig=d.sig;
if(!F.__kslHooked){F.__kslHooked=true;
 var notify=function(){var id=window.__kslFillId;if(!id||window.__kslNotified===id)return;window.__kslNotified=id;try{if(window.opener&&!window.opener.closed)window.opener.postMessage({k:"ksl-registered",id:id,kind:window.__kslFillKind,sig:window.__kslFillSig,edits:window.__kslEdits()},APP);}catch(x){}};
 // 제출이 실제로 진행되어 화면이 넘어갈 때 앱에 알립니다. 제출이 막히거나 응답이 없으면 알리지 않습니다.
 var sentAt=0,arm=function(){var tg=F.target;if(tg&&!/^_(self|top|parent)$/.test(tg))notify();else sentAt=Date.now();};
 window.addEventListener("pagehide",function(){if(sentAt&&Date.now()-sentAt<60000)notify();});
 var nativeSubmit=F.submit;F.submit=function(){var r=nativeSubmit.call(F);arm();return r;};
 F.addEventListener("submit",function(e){setTimeout(function(){if(!e.defaultPrevented)arm();},0);});}
html+="<p style='margin:8px 0 0'><button type='button' class='ksl-again'>다른 기록 붙여넣기</button></p>";
var tip=box.querySelector("p");out.innerHTML=html;ta.value="";ta.style.display="none";tip.style.display="none";
// 통역·상담의 끝 시각이 시작보다 빠르거나 5시간이 넘으면 맞는지 묻습니다. 이 화면에서 고칠 때마다 다시 봅니다. 등록을 막지는 않습니다.
window.__kslTime=function(){var tb=box.querySelector(".ksl-time");if(!tb)return;var o=(dk==="trans"||dk==="counsel")?read():{},mi=function(t){return +t.slice(0,2)*60+ +t.slice(3);},s=o.start?mi(o.start):0,e=o.end?mi(o.end):0,next=e<s,tot=next?1440-s+e:e-s;
 var ask=o.start&&o.end&&s<1440&&e<1440&&(next||tot>300);
 tb.style.cssText=ask?"background:#fde8e8;color:#8a1f1f;padding:8px;border-radius:8px;margin:6px 0":"";
 var msg=ask?"<b>시각이 맞나요?</b> "+h(o.start)+" ~ "+(next?"다음 날 ":"")+h(o.end)+", 총 "+tot+"분입니다. "+(next?"종료 시각이 시작보다 빠릅니다.":"5시간이 넘습니다.")+" 틀렸으면 등록하기 전에 고치세요.":"";if(tb.innerHTML!==msg)tb.innerHTML=msg;};
window.__kslTime();
if(!F.__kslTimeOn){F.__kslTimeOn=true;["input","change"].forEach(function(n){F.addEventListener(n,function(ev){if(/_time_[12]$/.test(ev.target.name||""))window.__kslTime();});});}
out.querySelector(".ksl-again").onclick=function(){ta.style.display="";tip.style.display="";ta.focus();box.scrollTop=0;};
if(dk==="week"&&!(F.modify&&F.modify.value)&&window.fetch){var wend=new Date(d.date+"T00:00:00Z");wend.setUTCDate(wend.getUTCDate()+6);wend=wend.toISOString().slice(0,10);
 fetch("week_list.php?doc_type=C",{credentials:"same-origin"}).then(function(r){return r.text();}).then(function(t){
  var re=/week_detail\('(\d+)'\)[^>]*>\s*([\d-]{10})/g,mm,hits=[];while((mm=re.exec(t))){if(mm[2]>=d.date&&mm[2]<=wend)hits.push(mm);}
  if(!hits.length)return;var dv=document.createElement("div");dv.style.cssText="background:#fde8e8;color:#8a1f1f;padding:8px;border-radius:8px;margin:8px 0";
  dv.innerHTML="<b>이 주의 주간업무일지가 이미 등록되어 있습니다.</b> 새로 등록하면 두 건이 됩니다. 기존 일지를 열어 고치려면: "+hits.map(function(x){return "<a href='week_form.php?modify="+x[1]+"&doc_type=C&page=1'>"+h(x[2])+" 일지 열기</a>";}).join(" ")+"<br><span style='font-size:12px'>연 뒤 ‘업무일지 채우기’를 다시 누르고 Ctrl+V 하세요.</span>";
  out.insertBefore(dv,out.firstChild);}).catch(function(){});}
var cb=box.querySelector(".ksl-client");if(cb)cb.onclick=function(){openPop("pop_deaf_list.php?person_type=&search_type=name&search="+encodeURIComponent(d.client||""),"target_member_detail");};
Array.prototype.forEach.call(box.querySelectorAll(".ksl-person"),function(b){b.onclick=function(){
 var deaf=b.getAttribute("data-kind")==="deaf",nm=deaf?"reqPersonNm[]":"visitPersonNm[]",rows=document.getElementsByName(nm),idx=-1;
 for(var i=0;i<rows.length;i++)if(!rows[i].value){idx=i;break;}
 if(idx<0){if(deaf&&typeof window.addReqPerson==="function")window.addReqPerson();else if(!deaf&&typeof window.addVisitPerson==="function")window.addVisitPerson();idx=document.getElementsByName(nm).length-1;}
 openPop((deaf?"pop_deaf_list.php":"pop_target_list.php")+"?mode=sel_name&idx="+idx+"&search_type=name&search="+encodeURIComponent(b.getAttribute("data-name")),"target_member_detail");};});
function openPop(u,n){if(typeof window.openWindow==="function")window.openWindow(u,n,"1","620","600");else window.open(u,n,"width=620,height=600,scrollbars=yes");}
}
})();
