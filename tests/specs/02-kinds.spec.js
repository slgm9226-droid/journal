// 2~4. 상담 · 수어교육 · 기타프로그램 · 주간업무 채우기
const { test, expect, CODES, join, synced, transRec, openAndFill, runBookmarklet, pasteFill } = require("../helpers");

test("상담 기록 채우기 (상담관리 화면)", async ({ device, mock, kbdeaf }) => {
  await mock.seed([transRec({ id: "r-counsel-1", kind: "counsel", client: "최상담", method: "수어", area: "의료상담", consultType: "사후관리", request: "내방", division: "내방", place: "센터" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp, copied } = await openAndFill(pc, "최상담");
  expect(copied.kind).toBe("counsel");
  expect(fp.url()).toContain("doc_type=C");
  await expect(fp.locator('[name="translater_nm"]')).toHaveValue("이통역");
  await expect(fp.locator('[name="job_yn"][value="A"]')).toBeChecked();
  await expect(fp.locator('[name="trans_type"][value="1"]')).toBeChecked();      // 수어
  await expect(fp.locator('[name="content_type"][value="7"]')).toBeChecked();    // 의료상담
  await expect(fp.locator('[name="trans_support_type"][value="2"]')).toBeChecked();
  await expect(fp.locator('[name="req_type"][value="5"]')).toBeChecked();
  await expect(fp.locator("#ksl-fill")).not.toContainText("찾지 못함");
  expect(kbdeaf.state.submits).toHaveLength(0);
});

test("통역 기록을 상담 화면에 붙이면 채우지 않고 안내", async ({ device, mock }) => {
  await mock.seed([transRec({ client: "홍길동" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]").first().click();
  await pc.locator("#copy-open").click();
  const copied = await pc.evaluate(() => window.__copied);
  const fp = await pc.context().newPage();
  await fp.goto("http://www.kbdeaf.or.kr/trans_admin/trans_form.php?doc_type=C");
  await runBookmarklet(fp);
  await pasteFill(fp, copied);
  await expect(fp.locator("#ksl-fill")).toContainText("통역 기록입니다");
  await expect(fp.locator('[name="trans_place"]')).toHaveValue("");
});

test("수어교육 · 기타프로그램 채우기", async ({ device, mock, kbdeaf }) => {
  await mock.seed([
    transRec({ id: "r-edu-1", kind: "edu", program: "초급 수어반", group: "구미시청", place: "센터 교육실", start: "14:00", end: "16:00", content: "지문자", result: "참여 좋음", students: "가나다, 라마바", division: "", request: "", targets: [], method: "", area: "", client: "" }),
    transRec({ id: "r-prog-1", kind: "program", program: "인식개선 교육", group: "OO중학교", place: "강당", start: "10:00", end: "11:00", etcType: "문화여가프로그램", content: "농문화 소개", result: "", division: "", request: "", targets: [], method: "", area: "", client: "" })
  ]);
  const pc = await device("pc");
  await join(pc, CODES.lee);

  let { fp, copied } = await openAndFill(pc, "초급 수어반");
  expect(copied).toMatchObject({ kind: "edu", total: 120 });
  expect(fp.url()).toContain("edu_form.php");
  await expect(fp.locator('[name="teacher_nm"]')).toHaveValue("이통역");
  await expect(fp.locator('[name="lecture_nm"]')).toHaveValue("초급 수어반");
  await expect(fp.locator('[name="location_grp_nm"]')).toHaveValue("구미시청");
  await expect(fp.locator('[name="edu_dt"]')).toHaveValue("2026-03-10");
  await expect(fp.locator('[name="edu_duration"]')).toHaveValue("120");
  await expect(fp.locator('[name="edu_place"]')).toHaveValue("센터 교육실");
  await expect(fp.locator('[name="edu_content"]')).toHaveValue("지문자");
  await expect(fp.locator('[name="evaluation"]')).toHaveValue("참여 좋음");
  await expect(fp.locator("#ksl-fill")).toContainText("수강인원 선택");
  await expect(fp.locator("#ksl-fill .ksl-person")).toHaveText(["가나다", "라마바"]);
  await fp.close();

  await pc.bringToFront();
  await pc.locator("#back").click();
  ({ fp, copied } = await openAndFill(pc, "인식개선 교육"));
  expect(fp.url()).toContain("edu2_form.php");
  await expect(fp.locator('[name="etc_type"][value="B"]')).toBeChecked();
  await expect(fp.locator('[name="lecture_nm"]')).toHaveValue("인식개선 교육");
  expect(kbdeaf.state.submits).toHaveLength(0);
});

// 주간업무: 월요일·수요일·일요일 어느 날 열어도 같은 주(03/09~03/15)
for (const [day, now] of [["월요일", "2026-03-09T08:00:00+09:00"], ["수요일", "2026-03-11T10:00:00+09:00"], ["일요일", "2026-03-15T22:30:00+09:00"]]) {
  test(`주간업무일지 작성과 채우기 (${day}에 열기)`, async ({ device, mock, kbdeaf }) => {
    const phone = await device("phone", { now });
    await join(phone, CODES.lee);
    await phone.locator("#new-week").click();
    await expect(phone.locator("#calc")).toHaveText("03/09(월) ~ 03/15(일)");
    await expect(phone.locator("#wd-w7")).toHaveValue("일요일 휴일");
    await phone.locator("#wd-w1").fill("직원회의");
    await phone.locator('[data-append="w6"][data-value="토요일 휴무"]').click();
    await expect(phone.locator("#wd-w6")).toHaveValue("토요일 휴무");
    await phone.locator("#done-edit").click();
    await synced(phone);
    // 같은 주를 다시 누르면 새로 만들지 않고 그 일지를 연다
    await phone.locator("#new-week").click();
    await expect(phone.locator("#wd-w1")).toHaveValue("직원회의");
    await phone.locator("#done-edit").click();
    const recs = await mock.records();
    expect(recs.filter(r => r.kind === "week")).toHaveLength(1);
    expect(recs[0]).toMatchObject({ kind: "week", date: "2026-03-09", w1: "직원회의", w6: "토요일 휴무", status: "ready" });

    const pc = await device("pc", { now });
    await join(pc, CODES.lee);
    const { fp } = await openAndFill(pc, "주간업무일지");
    expect(fp.url()).toContain("week_form.php?doc_type=C&report_dt=2026-03-09");
    await expect(fp.locator('[name="etc_content_1"]')).toHaveValue("직원회의");
    await expect(fp.locator('[name="etc_content_6"]')).toHaveValue("토요일 휴무");
    await expect(fp.locator('[name="etc_content_7"]')).toHaveValue("일요일 휴일");
    // 통역및상담 칸은 협회 시스템이 채운 그대로
    await expect(fp.locator('[name="trans_content_1"]')).toHaveValue("통역 09:00~10:00 병원");
    await expect(fp.locator("#ksl-fill")).toContainText("통역및상담 칸은 협회 시스템이 채운 그대로");
    expect(kbdeaf.state.submits).toHaveLength(0);
  });
}

test("주간업무: 다른 주 화면·이미 등록된 주 안내", async ({ device, mock, kbdeaf }) => {
  await mock.seed([transRec({ id: "r-week-1", kind: "week", date: "2026-03-09", w1: "직원회의", w7: "일요일 휴일", start: "", end: "", place: "", client: "", content: "", result: "", division: "", request: "", targets: [], method: "", area: "" })]);
  kbdeaf.state.registeredWeeks.push({ seq: "299", date: "2026-03-09", days: ["", "", "", "", "", "", ""] });
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]").first().click();
  await pc.locator("#copy-open").click();
  const copied = await pc.evaluate(() => window.__copied);
  const fp = await pc.context().newPage();
  await fp.goto("http://www.kbdeaf.or.kr/trans_admin/week_form.php?doc_type=C&report_dt=2026-03-02");
  await runBookmarklet(fp);
  await pasteFill(fp, copied);
  await expect(fp.locator("#ksl-fill")).toContainText("다른 주의 화면입니다");
  await expect(fp.locator('[name="etc_content_1"]')).toHaveValue(""); // 다른 주에는 채우지 않음
  await fp.locator(".ksl-goweek").click();
  await fp.waitForURL(/report_dt=2026-03-09/);
  await runBookmarklet(fp);
  await pasteFill(fp, copied);
  await expect(fp.locator("#ksl-fill")).toContainText("이 주의 주간업무일지가 이미 등록되어 있습니다");
  expect(kbdeaf.state.submits).toHaveLength(0);
});
