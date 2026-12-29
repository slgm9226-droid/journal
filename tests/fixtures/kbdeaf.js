// 가짜 협회 화면(fixture): http://www.kbdeaf.or.kr/** 요청을 테스트 안에서 이 페이지들로 돌립니다.
// 실제 협회 시스템에는 절대 접속하지 않습니다. 이름·기록은 모두 가짜입니다.
"use strict";

const pad = n => String(n).padStart(2, "0");
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 지난 기록(가져오기용)
const PAST = {
  edu: [
    { seq: "101", teacher: "이통역", program: "초급 수어반", group: "구미시청", aid: "", date: "2026-03-03", s: ["14", "00"], e: ["16", "00"], place: "센터 교육실", students: ["가나다", "라마바"], content: "지문자 익히기", eval: "참여도 높음" },
    { seq: "102", teacher: "이통역", program: "초급 수어반", group: "구미시청", aid: "", date: "2026-02-24", s: ["14", "00"], e: ["16", "00"], place: "센터 교육실", students: ["가나다"], content: "인사 표현", eval: "" },
    { seq: "103", teacher: "이통역", program: "중급 수어반", group: "", aid: "박수어", date: "2026-02-26", s: ["10", "00"], e: ["12", "00"], place: "센터", students: [], content: "가족 표현", eval: "복습 필요" }
  ],
  program: [
    { seq: "301", teacher: "이통역", program: "인식개선 교육", group: "OO초등학교", aid: "", date: "2026-02-20", s: ["10", "00"], e: ["11", "00"], place: "OO초등학교 강당", students: [], content: "농인 문화 소개", eval: "", etc: "A" }
  ],
  week: [
    { seq: "201", date: "2026-03-02", days: ["직원회의", "", "자원봉사자 실적 등록", "", "", "토요일 휴무", "일요일 휴일"] },
    { seq: "202", date: "2026-02-23", days: ["직원회의", "개인연차 휴가", "", "", "", "토요일 휴무", "일요일 휴일"] }
  ]
};

function createKbdeaf() {
  const state = { submits: [], popups: [], registeredWeeks: [] };

  const page = (title, bodyHtml, script = "") => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<script>
function openWindow(u,n){ (window.__popups=window.__popups||[]).push(u); }
function addReqPerson(){ var d=document.createElement('input'); d.name='reqPersonNm[]'; document.getElementById('req-people').appendChild(d); }
function addVisitPerson(){ var d=document.createElement('input'); d.name='visitPersonNm[]'; document.getElementById('visit-people').appendChild(d); }
function fn_save(){ document.transForm.submit(); }
${script}
</script></head><body><h1>${title}</h1>${bodyHtml}</body></html>`;

  const radios = (name, opts) => opts.map(([v, l]) => `<input type="radio" name="${name}" value="${v}">${l} `).join("");
  const times = (s = ["", ""], e = ["", ""]) =>
    `시작 <input name="start_time_1" size="2" value="${s[0]}" onchange="chk_time()">:<input name="start_time_2" size="2" value="${s[1]}" onchange="chk_time()"> ~ ` +
    `<input name="end_time_1" size="2" value="${e[0]}" onchange="chk_time()">:<input name="end_time_2" size="2" value="${e[1]}" onchange="chk_time()">`;

  // 통역·상담: 시간대(새벽 0-7, 오전 7-12, 오후 12-18, 저녁 18-24)를 화면이 계산
  const transChk = `function chk_time(){var F=document.transForm;var s=(+F.start_time_1.value)*60+(+F.start_time_2.value),e=(+F.end_time_1.value)*60+(+F.end_time_2.value);
var cuts=[0,420,720,1080,1440];function seg(a,b){return [0,1,2,3].map(function(i){return Math.max(0,Math.min(b,cuts[i+1])-Math.max(a,cuts[i]));});}
var b=e<s?seg(s,1440).map(function(v,i){return v+seg(0,e)[i];}):seg(s,e);for(var i=0;i<4;i++)F['trans_duration_'+(i+1)].value=b[i];}`;
  const eduChk = `function chk_time(){var F=document.transForm;var s=(+F.start_time_1.value)*60+(+F.start_time_2.value),e=(+F.end_time_1.value)*60+(+F.end_time_2.value);F.edu_duration.value=e>s?e-s:0;}`;

  function transForm(docType) {
    const counsel = docType === "C";
    const method = counsel ? [[1, "수어"], [2, "음성"], [3, "필기"], [4, "중계"], [5, "기타"]] : [[1, "수어,음성통역"], [2, "중계통역"], [3, "기타"]];
    const area = counsel
      ? [[1, "행사상담"], [2, "방송상담"], [3, "법률상담"], [4, "관공서상담"], [5, "교육상담"], [6, "일상생활상담"], [7, "의료상담"], [9, "기타"]]
      : [[1, "행사통역"], [3, "법률통역"], [5, "교육통역"], [7, "의료통역"], [2, "방송통역"], [4, "관공서통역"], [6, "일상생활통역"], [9, "취업알선통역"], [8, "기타"]];
    return page(counsel ? "상담관리 신규등록" : "통역관리 신규등록", `<form name="transForm" method="post" action="trans_save.php">
<input type="hidden" name="doc_type" value="${counsel ? "C" : "R"}"><input type="hidden" name="trans_seq" value="">
<p>${counsel ? "상담사" : "수어통역사"} <input name="translater_nm" value=""></p>
<p>일자 <input name="trans_dt" value=""></p>
<p>${times()} 새벽<input name="trans_duration_1" size="3"> 오전<input name="trans_duration_2" size="3"> 오후<input name="trans_duration_3" size="3"> 저녁<input name="trans_duration_4" size="3"></p>
<p>장소 <input name="trans_place" maxlength="40"></p>
<p>프로그램명 <input name="program_nm"></p>
<p>분류 ${radios("trans_support_type", [[1, "출장"], [2, "내방"], [3, "전화"]])}</p>
<p>의뢰방법 ${radios("req_type", [[1, "인터넷"], [2, "문자"], [3, "영상전화"], [4, "전화"], [5, "내방"], [6, "기타"]])}</p>
${counsel ? `<p>상담구분 ${radios("job_yn", [["J", "취업"], ["A", "사후관리"], ["C", "상담관리"]])}</p>` : ""}
<p>대상 <input type="checkbox" name="person_type[]" value="1">농인 <input type="checkbox" name="person_type[]" value="2">문맹농인 <input type="checkbox" name="person_type[]" value="3">청인 <input type="checkbox" name="person_type[]" value="4">기타 </p>
<p>방법 ${radios("trans_type", method)}</p>
<p>영역 ${radios("content_type", area)}</p>
<p>의뢰인 <input name="req_name" readonly value=""></p>
<p>내용 <textarea name="trans_content"></textarea></p>
<p>결과 <textarea name="trans_result"></textarea></p>
<div id="req-people"><input name="reqPersonNm[]"></div><div id="visit-people"><input name="visitPersonNm[]"></div>
<p><button type="button" id="btn-save" onclick="fn_save()">등록</button></p></form>`, transChk);
  }

  function eduForm(kind, rec) {
    const program = kind === "program";
    const r = rec || { s: ["", ""], e: ["", ""], students: [] };
    return page(program ? "기타프로그램관리" : "수어교육관리", `<form name="transForm" method="post" action="${program ? "edu2_save.php" : "edu_save.php"}">
<input type="hidden" name="doc_type" value="R"><input type="hidden" name="edu_seq" value="${esc(r.seq || "")}">
<p>강사명 <input name="teacher_nm" value="${esc(r.teacher || "")}"></p>
<p>보조강사명 <input name="aid_teacher_nm" value="${esc(r.aid || "")}"></p>
<p>${program ? "프로그램명" : "강좌명"} <input name="lecture_nm" value="${esc(r.program || "")}"></p>
<p>단체명 <input name="location_grp_nm" value="${esc(r.group || "")}"></p>
<p>일자 <input name="edu_dt" value="${esc(r.date || "")}"></p>
<p>${times(r.s, r.e)} 총 <input name="edu_duration" size="4"></p>
<p>장소 <input name="edu_place" value="${esc(r.place || "")}"></p>
${program ? `<p>구분 <input type="radio" name="etc_type" value="A"${r.etc === "A" ? " checked" : ""}>장애인식개선교육 <input type="radio" name="etc_type" value="B"${r.etc === "B" ? " checked" : ""}>문화여가프로그램 </p>` : ""}
<div id="visit-people">${(r.students.length ? r.students : [""]).map(n => `<input name="visitPersonNm[]" value="${esc(n)}">`).join("")}</div>
<p>내용 <textarea name="edu_content">${esc(r.content || "")}</textarea></p>
<p>평가 <textarea name="evaluation">${esc(r.eval || "")}</textarea></p>
<p><button type="submit" id="btn-save">등록</button></p></form>`, eduChk);
  }

  function weekForm(reportDt, rec) {
    const days = rec ? rec.days : ["", "", "", "", "", "", ""];
    // 통역및상담 칸은 협회 시스템이 등록된 통역·상담 건으로 미리 채워 둡니다
    const auto = ["통역 09:00~10:00 병원", "", "상담 14:00~15:00 센터", "", "", "", ""];
    return page("주간업무관리", `<form name="transForm" method="post" action="week_save.php">
<input type="hidden" name="doc_type" value="C"><input type="hidden" name="modify" value="${rec ? esc(rec.seq) : ""}">
<p>주 <input name="report_dt" value="${esc(rec ? rec.date : reportDt)}"></p>
${[0, 1, 2, 3, 4, 5, 6].map(i => `<p>${"월화수목금토일"[i]} 통역및상담 <textarea name="trans_content_${i + 1}">${esc(auto[i])}</textarea> 기타 <textarea name="etc_content_${i + 1}">${esc(days[i])}</textarea></p>`).join("")}
<p><button type="submit" id="btn-save">등록</button></p></form>`);
  }

  function list(kind, pageNo) {
    const fn = { edu: "edu_detail", program: "edu2_detail", week: "week_detail" }[kind];
    const items = pageNo === "1" ? PAST[kind].concat(kind === "week" ? state.registeredWeeks : []) : [];
    return page("목록", `<table>${items.map(r => `<tr><td><a href="javascript:${fn}('${r.seq}')">${esc(r.date)}</a></td><td>${esc(r.program || "")}</td></tr>`).join("")}</table>`);
  }

  function handle(method, urlText, postData) {
    const url = new URL(urlText);
    const p = url.pathname.replace(/^\/trans_admin\//, "");
    const q = url.searchParams;
    if (method === "POST") {
      state.submits.push({ path: p, data: postData || "" });
      return { status: 200, body: page("저장", "<p>저장되었습니다.</p>") };
    }
    if (p === "trans_form.php") return { status: 200, body: transForm(q.get("doc_type")) };
    if (p === "edu_form.php" || p === "edu2_form.php") {
      const kind = p === "edu2_form.php" ? "program" : "edu";
      const rec = q.get("modify") ? PAST[kind].find(r => r.seq === q.get("modify")) : null;
      return { status: 200, body: eduForm(kind, rec) };
    }
    if (p === "week_form.php") {
      const rec = q.get("modify") ? PAST.week.concat(state.registeredWeeks).find(r => r.seq === q.get("modify")) : null;
      return { status: 200, body: weekForm(q.get("report_dt") || "", rec) };
    }
    if (p === "edu_list.php") return { status: 200, body: list("edu", q.get("page") || "1") };
    if (p === "edu2_list.php") return { status: 200, body: list("program", q.get("page") || "1") };
    if (p === "week_list.php") return { status: 200, body: list("week", q.get("page") || "1") };
    if (p === "trans_list.php") return { status: 200, body: page("통역 목록", "<p>목록</p>") };
    return { status: 404, body: page("없음", "<p>없는 화면</p>") };
  }

  return { state, handle };
}

module.exports = { createKbdeaf, PAST };
