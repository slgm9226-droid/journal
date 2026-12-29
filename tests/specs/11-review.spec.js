// 안티그래비티 검토 반영: 주 이동, 휴무만 적은 주, 걸린 시간, 의뢰인 넣기, 못 보낸 기록 안내, 채우기 안내
const { test, expect, CODES, join, synced, transRec, openAndFill, runBookmarklet } = require("../helpers");
const week = o => transRec({ kind: "week", start: "", end: "", place: "", client: "", content: "", result: "", division: "", request: "", targets: [], method: "", area: "", w7: "일요일 휴일", ...o });

test("지난 주 단추: 쓰던 일지는 그대로 두고 그 주의 일지로 이동", async ({ device, mock }) => {
  const p = await device("phone");
  await join(p, CODES.lee);
  await p.locator("#new-week").click();
  await p.locator("#wd-w1").fill("이번 주 회의");
  await p.locator('[data-week="-7"]').click();
  await expect(p.locator("#calc")).toHaveText("03/02(월) ~ 03/08(일)");
  await expect(p.locator("#wd-w1")).toHaveValue("");
  await p.locator("#wd-w1").fill("지난 주 회의");
  await p.locator('[data-week="this"]').click();
  await expect(p.locator("#wd-w1")).toHaveValue("이번 주 회의");
  await p.locator('[data-week="7"]').click();                     // 둘러보기만 한 주는 남지 않음
  await expect(p.locator("#calc")).toHaveText("03/16(월) ~ 03/22(일)");
  await p.locator("#done-edit").click();
  await synced(p);
  const recs = (await mock.records()).filter(r => r.kind === "week").map(r => [r.date, r.w1]).sort();
  expect(recs).toEqual([["2026-03-02", "지난 주 회의"], ["2026-03-09", "이번 주 회의"]]);
});

test("날짜로 주 옮기기: 묻고 옮기며, 이미 일지가 있는 주로는 옮기지 않음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-a", date: "2026-03-02", w1: "가" }), week({ id: "r-w-b", date: "2026-03-09", w1: "나" })]);
  const p = await device("phone");
  await join(p, CODES.lee);
  await p.locator("#new-week").click();
  await expect(p.locator("#wd-w1")).toHaveValue("나");
  await p.locator('[name="weekpick"]').fill("2026-03-02");
  await expect(p.locator("#toast")).toContainText("이미 일지가 있어");
  await expect(p.locator('[name="weekpick"]')).toHaveValue("2026-03-09");
  await p.locator('[name="weekpick"]').fill("2026-02-23");
  await expect(p.locator("#calc")).toHaveText("02/23(월) ~ 03/01(일)");
  expect(p.dialogs.at(-1)).toContain("옮길까요");
  await p.locator("#done-edit").click();
  await synced(p);
  expect((await mock.records()).find(r => r.id === "r-w-b").date).toBe("2026-02-23");
});

test("휴무 문구만 있는 주는 작성 중", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-c", date: "2026-03-09", w6: "토요일 휴무", status: "ready" })]);
  const p = await device("phone");
  await join(p, CODES.lee);
  await expect(p.locator("[data-open] .chip")).toHaveText("작성 중");
  await p.locator("[data-open]").click();
  await expect(p.locator('[data-append="w7"][data-value="개인연차 휴가"]')).toHaveCount(0);
  await p.locator('[data-append="w1"][data-value="개인연차 휴가"]').click();
  await expect(p.locator("#state")).toContainText("입력 대기");
});

test("종료 시각에서 걸린 시간으로 시작 넣기 · 참석 농인에 의뢰인 넣기", async ({ device, mock }) => {
  const p = await device("phone");
  await join(p, CODES.lee);
  await p.locator("#new").click();
  await expect(p.locator("[data-took]")).toHaveCount(0);
  await p.locator('[data-now="end"]').click();                    // 10:00
  await p.locator('[data-took="90"]').click();
  await expect(p.locator("#t-start")).toHaveValue("08:30");
  await p.locator('[data-took="60"]').click();                    // 잘못 눌러도 다시 고를 수 있음
  await expect(p.locator("#t-start")).toHaveValue("09:00");
  await p.locator("#t-end").fill("00:40");
  await expect(p.locator("[data-took]")).toHaveCount(1);          // 자정을 넘어가는 시간은 권하지 않음
  await p.locator("#t-end").fill("10:00");
  await p.locator('input[name="client"]').fill("의뢰씨");
  await p.locator('[data-person-pick="deafNames"][data-value="의뢰씨"]').click();
  await expect(p.locator('[data-person-pick="deafNames"][data-value="의뢰씨"]')).toHaveCount(0);
  await p.locator("#done-edit").click();
  await synced(p);
  expect((await mock.records())[0]).toMatchObject({ start: "09:00", end: "10:00", deafNames: "의뢰씨" });
});

test("인터넷이 없을 때: 저장 안내와 목록 위 띠, 지금 보내기", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-off-1", client: "오프씨" })]);
  const p = await device("phone");
  await join(p, CODES.lee);
  await synced(p);
  await mock.offline(true);
  await p.locator("[data-open]").click();
  await p.locator("#edit").click();
  await p.locator('input[name="place"]').fill("지하 진료실");
  await p.locator("#done-edit").click();
  await expect(p.locator("#send-warn")).toBeVisible({ timeout: 15000 });
  await expect(p.locator("#send-text")).toContainText("1건");
  await p.locator("[data-open]").click();
  await p.locator("#edit").click();
  await expect(p.locator("#send-warn")).toBeHidden();
  await p.locator("#done-edit").click();
  await expect(p.locator("#toast")).toContainText("인터넷이 되는 곳에서 앱을 한 번 열어 주세요");
  await mock.offline(false);
  await p.locator("#send-now").click();
  await synced(p);
  await expect(p.locator("#send-warn")).toBeHidden();
  expect((await mock.records())[0].place).toBe("지하 진료실");
});

test("주간업무 상세에서 미등록 통역 기록 바로 열기", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-d", date: "2026-03-09", w1: "회의" }), transRec({ id: "r-t-d", date: "2026-03-10", client: "미등록씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]", { hasText: "주간업무일지" }).click();
  await pc.locator('[data-gorec="r-t-d"]').click();
  await expect(pc.locator("#detail-h")).toContainText("미등록씨");
});

test("채우기 창: 다른 기록 붙여넣기, 참석 농인 빠짐 안내, 목록·그 밖의 화면 안내", async ({ device, mock, kbdeaf }) => {
  await mock.seed([transRec({ id: "r-f-1", client: "채움씨", deafNames: "" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "채움씨");
  await expect(fp.locator("#ksl-fill")).toContainText("참석 농인이 적혀 있지 않습니다");
  await expect(fp.locator("#ksl-fill textarea")).toBeHidden();
  await fp.locator(".ksl-again").click();
  await expect(fp.locator("#ksl-fill textarea")).toBeFocused();
  await fp.goto("http://www.kbdeaf.or.kr/trans_admin/edu_list.php");
  await runBookmarklet(fp);
  await expect(fp.locator("#ksl-fill")).toContainText("여기는 목록 화면입니다");
  await fp.goto("http://www.kbdeaf.or.kr/trans_admin/main.php");
  await fp.addScriptTag({ url: new URL("/fill.js", pc.url()).href });
  await expect.poll(() => fp.dialogs.at(-1) || "").toContain("로그인되어 있는지");
  await expect(fp.locator("#ksl-fill")).toHaveCount(0);
  expect(kbdeaf.state.submits).toHaveLength(0);
});
