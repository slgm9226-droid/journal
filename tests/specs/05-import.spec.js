// 7·8. 협회 지난 기록 가져오기(읽기 전용) · 새 기록에서 참고하기
const { test, expect, CODES, join, synced, runBookmarklet, transRec } = require("../helpers");

test("지난 기록 가져오기: 한 번만 들어오고 협회에는 아무것도 보내지 않음", async ({ device, mock, kbdeaf }) => {
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const [lp] = await Promise.all([pc.waitForEvent("popup"), pc.locator("#import-open").click()]);
  await lp.waitForLoadState();
  expect(lp.url()).toContain("edu_list.php");
  await runBookmarklet(lp);
  await expect(lp.locator("#ksl-fill")).toContainText("지난 기록 가져오기");
  await lp.locator(".ksl-go").click();
  await expect(lp.locator("#ksl-fill")).toContainText("앱에 6건을 넣었습니다");
  await pc.bringToFront();
  await expect(pc.locator("#toast")).toContainText("협회 지난 기록 6건을 가져왔습니다");
  await synced(pc);
  const recs = await mock.records();
  expect(recs).toHaveLength(6);
  expect(recs.every(r => r.status === "done" && r.owner === "이통역")).toBe(true);
  expect(recs.map(r => r.sysId).sort()).toEqual(["edu:101", "edu:102", "edu:103", "program:301", "week:201", "week:202"]);
  const e101 = recs.find(r => r.sysId === "edu:101");
  expect(e101).toMatchObject({ kind: "edu", program: "초급 수어반", start: "14:00", end: "16:00", students: "가나다, 라마바", content: "지문자 익히기" });
  expect(recs.find(r => r.sysId === "program:301").etcType).toBe("장애인식개선교육");
  expect(recs.find(r => r.sysId === "week:201")).toMatchObject({ date: "2026-03-02", w1: "직원회의", w3: "자원봉사자 실적 등록" });

  // 다시 가져와도 같은 기록은 들어오지 않음
  await runBookmarklet(lp);
  await lp.locator(".ksl-go").click();
  await expect(lp.locator("#ksl-fill")).toContainText("앱에 0건을 넣었습니다");
  await expect(lp.locator("#ksl-fill")).toContainText("이미 있던 6건 제외");
  await synced(pc);
  expect(await mock.records()).toHaveLength(6);
  expect(kbdeaf.state.submits).toHaveLength(0);
});

test("앱에서 열지 않은 협회 목록에서는 가져오기 단추 대신 안내", async ({ device }) => {
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const lp = await pc.context().newPage();
  await lp.goto("http://www.kbdeaf.or.kr/trans_admin/edu_list.php");
  await runBookmarklet(lp);
  await expect(lp.locator(".ksl-go")).toHaveCount(0);
  await expect(lp.locator("#ksl-fill")).toContainText("협회 목록 열기");
});

const edu = (over) => transRec({ kind: "edu", status: "done", client: "", division: "", request: "", targets: [], method: "", area: "", start: "14:00", end: "16:00", place: "센터 교육실", ...over });

test("수어교육 새 기록: 지난 기록에서 불러오기와 지난 회차 보기", async ({ device, mock }) => {
  await mock.seed([
    edu({ id: "r-h-1", program: "초급 수어반", group: "구미시청", date: "2026-03-03", content: "지문자 익히기", result: "참여도 높음", students: "가나다, 라마바" }),
    edu({ id: "r-h-2", program: "초급 수어반", group: "구미시청", date: "2026-02-24", content: "인사 표현", result: "" }),
    edu({ id: "r-h-3", program: "중급 수어반", group: "", date: "2026-02-26", start: "10:00", end: "12:00", content: "가족 표현" }),
    edu({ id: "r-h-4", kind: "program", program: "다른종류", date: "2026-02-26", etcType: "문화여가프로그램", content: "x" })
  ]);
  const phone = await device("phone");
  await join(phone, CODES.lee); await synced(phone);
  await phone.locator("#new-edu").click();
  const cards = phone.locator(".ref-card");
  await expect(cards).toHaveCount(2);                        // 강좌마다 하나, 기타프로그램은 빠짐
  await expect(cards.first()).toContainText("초급 수어반");
  await cards.first().click();
  await expect(phone.locator('input[name="program"]')).toHaveValue("초급 수어반");
  await expect(phone.locator('input[name="group"]')).toHaveValue("구미시청");
  await expect(phone.locator('input[name="place"]')).toHaveValue("센터 교육실");
  await expect(phone.locator("#t-start")).toHaveValue("14:00");
  await expect(phone.locator('input[name="date"]')).toHaveValue("2026-03-11");   // 날짜는 오늘
  await expect(phone.locator('[data-person-rm="students"]')).toHaveCount(2);
  await expect(phone.locator('textarea[name="content"]')).toHaveValue("");

  const ref = phone.locator(".ref-box");
  await expect(ref).toContainText("2회");
  await expect(ref).toContainText("지문자 익히기");
  await phone.locator('[data-refidx="1"]').click();
  await expect(phone.locator(".ref-box")).toContainText("인사 표현");
  await phone.locator('[data-refcopy="content"]').click();
  await expect(phone.locator('textarea[name="content"]')).toHaveValue("인사 표현");
  await expect(phone.locator("#state")).toContainText("모든 필수 항목 입력");
});
