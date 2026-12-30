// 12. 병원 방문 나누기: 한 번 방문을 접수·검사·진료·수납·약국 기록으로 나눔
const { test, expect, CODES, join, synced, transRec, overflowing, openAndFill } = require("../helpers");

async function start(page, { place = "가나안과의원", from = "09:00", to = "09:40" } = {}) {
  await page.locator("#new").click();
  await page.locator("#t-start").fill(from);
  await page.locator("#t-end").fill(to);
  await page.locator('input[name="place"]').fill(place);
  await page.locator('input[name="client"]').fill("홍길동");
  await page.locator('[data-chip="division"][data-value="출장"]').click();
  await page.locator('[data-chip="request"][data-value="기타"]').click();
}
const step = (page, k) => page.locator(`[data-split="${k}"]`).click();
const show = async (page, k) => { const h = page.locator(`[data-splitopen="${k}"]`); if (await h.getAttribute("aria-expanded") !== "true") await h.click(); };   // 접힌 단계 펼치기
const say = async (page, k, label) => { await show(page, k); await page.locator(`[data-step="${k}"]`, { hasText: label }).click(); };
const mins = async (page, k, by) => { await show(page, k); await page.locator(`[data-splitmin="${k}"][data-by="${by}"]`).click(); };
const byTime = recs => recs.filter(r => r.status !== "deleted").sort((a, b) => a.start.localeCompare(b.start));

test("안과 방문을 네 건으로 나눔: 시각·장소·내용·결과, 약국 이름이 없으면 작성 중", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click();
  for (const k of ["약국", "검사", "진료", "수납·예약"]) await step(p, k);      // 누른 순서와 상관없이 정해진 순서로
  await say(p, "검사", "진료 전 검사"); await say(p, "진료", "약 그대로"); await say(p, "수납·예약", "처방전"); await say(p, "수납·예약", /^수납$/); await say(p, "약국", "약 받음");
  await p.locator("#done-edit").click();
  await expect(p.locator("#toast")).toContainText("4건으로 나눴습니다"); await synced(p);
  const r = byTime(await mock.records());
  expect(r.map(x => x.place)).toEqual(["가나안과의원 검사실", "가나안과의원 진료실", "가나안과의원 접수대", ""]);
  expect(r.map(x => x.content)).toEqual(["진료 전 검사", "안과 진료", "진료비 수납 등", "처방약 수령 및 복약지도"]);
  expect(r.map(x => x.start)).toEqual(["09:00", "09:10", "09:20", "09:30"]); expect(r[3].end).toBe("09:40");
  for (let i = 1; i < r.length; i++) expect(r[i].start).toBe(r[i - 1].end);
  expect(r[2].result).toBe("진료비를 수납함. 처방전을 수령함.");
  expect(r.map(x => x.status)).toEqual(["ready", "ready", "ready", "draft"]);
  for (const x of r) expect(x).toMatchObject({ owner: "이통역", client: "홍길동", division: "출장", request: "기타", area: "의료통역", date: "2026-03-11" });
  expect(p.errors || []).toEqual([]);
});

test("남는 시간은 진료에, 분을 고치면 뒤 시각이 밀리고 차이를 알려 줌", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "다라치과", from: "15:05", to: "16:22" });
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  const heads = p.locator(".split-head");
  await expect(heads.nth(0)).toContainText("15:05~16:12"); await expect(heads.nth(1)).toContainText("16:12~16:22");
  await expect(p.locator('[data-step="진료"]', { hasText: "본뜨기" })).toBeVisible();
  await mins(p, "진료", 5);
  await expect(heads.nth(1)).toContainText("16:17~16:27");
  await expect(p.locator("#split-body")).toContainText("5분 깁니다");
  await mins(p, "진료", -5);
  await expect(p.locator("#split-body .note")).toHaveCount(0);
  await p.locator("#done-edit").click(); await synced(p);
  const r = byTime(await mock.records()); expect(r.map(x => [x.start, x.end, x.content])).toEqual([["15:05", "16:12", "치과 진료"], ["16:12", "16:22", "진료비 수납 등"]]);
  expect(r.map(x => x.status)).toEqual(["draft", "draft"]);           // 결과를 누르지 않으면 지어내지 않고 비워 둠
  expect(r.map(x => x.result)).toEqual(["", ""]);
});

test("짧은 시간에 여러 단계도 겹치지 않고 합이 맞음, 너무 짧으면 나누지 않음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "09:17" });
  await p.locator("#split summary").click();
  for (const k of ["접수", "검사", "채혈", "진료", "처치·치료", "수납·예약", "약국"]) await step(p, k);
  const t = await p.locator(".split-head").allTextContents();
  const spans = t.map(x => x.match(/(\d\d:\d\d)~(\d\d:\d\d)/).slice(1));
  expect(spans[0][0]).toBe("09:00"); expect(spans[6][1]).toBe("09:17");
  spans.forEach(([a, b], i) => { expect(a < b).toBe(true); if (i) expect(a).toBe(spans[i - 1][1]); });
  await p.locator("#t-end").fill("09:03");
  await expect(p.locator("#split-body")).toContainText("너무 짧아"); await expect(p.locator("#done-edit")).toHaveText("저장하고 목록으로");
  await p.locator("#t-end").fill("");
  await expect(p.locator("#split-body")).toContainText("시작·종료 시각을 먼저");
});

test("이미 적은 내용·결과와 참석자는 남고, 지난 기록의 창구 이름을 따라감", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", place: "가나안과의원 수납처", content: "진료비 수납 등", status: "done" }), transRec({ id: "r-old-2", place: "마바약국", content: "처방약 수령", status: "done" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나안과의원 진료실" });
  await p.locator('textarea[name="content"]').fill("백내장 상담"); await p.locator('textarea[name="result"]').fill("직접 적은 결과.");
  await p.locator('[data-person-input="deafNames"]').fill("홍길동");
  await p.locator("#split summary").click(); for (const k of ["진료", "수납·예약", "약국"]) await step(p, k);
  await say(p, "진료", "약 그대로"); await show(p, "약국"); await p.locator("[data-splitpick]", { hasText: "마바약국" }).click();
  await p.locator("#done-edit").click(); await synced(p);
  const r = byTime((await mock.records()).filter(x => !x.id.startsWith("r-old")));
  expect(r.map(x => x.place)).toEqual(["가나안과의원 진료실", "가나안과의원 수납처", "마바약국"]);
  expect(r[0].content).toBe("백내장 상담"); expect(r[0].result).toBe("직접 적은 결과. 상태가 잘 유지되고 있어 약은 그대로 처방하기로 함.");
  expect(r.map(x => x.deafNames)).toEqual(["홍길동", "홍길동", "홍길동"]);
});

test("병원이 아니거나 상담·입력 완료 기록이면 보이지 않음", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-done-1", client: "완료분", status: "done" })]);
  const p = await device("phone"); await join(p, CODES.lee);
  await p.locator("#new").click(); await expect(p.locator("#split")).toBeHidden();
  await p.locator('input[name="place"]').fill("구미시의회"); await expect(p.locator("#split")).toBeHidden();
  await p.locator('input[name="place"]').fill("가나병원"); await expect(p.locator("#split")).toBeVisible();
  await p.locator('[data-chip="area"][data-value="법률통역"]').click(); await expect(p.locator("#split")).toBeHidden();
  const pc = await device("pc"); await join(pc, CODES.lee);
  await pc.locator('.tabs.status button', { hasText: "입력 완료" }).click();
  await pc.locator("[data-open]", { hasText: "완료분" }).click(); await pc.locator("#edit").click();
  await expect(pc.locator("#split")).toBeHidden();
});

test("PC에서 나눈 기록을 협회 화면에 채움, 휴대폰 320px에서 넘치지 않음", async ({ device, kbdeaf }) => {
  const pc = await device("pc"); await join(pc, CODES.lee); await start(pc);
  await pc.locator("#split summary").click(); await step(pc, "진료"); await step(pc, "수납·예약");
  await say(pc, "진료", "약 그대로"); await say(pc, "수납·예약", /^수납$/);
  await pc.locator("#done-edit").click(); await synced(pc);
  const { fp, copied } = await openAndFill(pc, "가나안과의원 접수대");
  expect(copied).toMatchObject({ place: "가나안과의원 접수대", content: "진료비 수납 등", result: "진료비를 수납함." });
  await expect(fp.locator('[name="trans_place"]')).toHaveValue("가나안과의원 접수대"); expect(kbdeaf.state.submits).toHaveLength(0);
  const s = await device({ width: 320, height: 700 }); await join(s, CODES.lee); await start(s, { place: "가나다라마바사아자차카타파하대학교부속병원" });
  await s.locator("#split summary").click(); for (const k of ["접수", "검사", "채혈", "진료", "처치·치료", "수납·예약", "약국"]) await step(s, k);
  const o = await overflowing(s); expect(o.bad).toEqual([]); expect(o.scroll).toBeLessThanOrEqual(o.vw);
});

test("고르고 나서 ‘저장하고 목록으로’를 누르면 나눌지 물어봄", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await p.locator("#done-edit").click();                          // 시험 도구는 물음에 ‘확인’을 누름
  await expect(p.locator("#toast")).toContainText("2건으로 나눴습니다");
  expect(p.dialogs.join()).toContain("2건으로 나누고 저장할까요"); await synced(p);
  expect(await mock.records()).toHaveLength(2);
});
test("물음에 취소하면 고른 것을 둔 채 화면에 남고, 끄고 저장하면 한 건", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약"); await say(p, "진료", "약 그대로");
  await p.evaluate(() => { window.confirm = () => false; });
  for (const id of ["#done-edit"]) {
    await p.locator(id).click(); await expect(p.locator("#done-edit")).toHaveText("2건으로 나누고 저장");
    await expect(p.locator('[data-step="진료"]', { hasText: "약 그대로" })).toHaveAttribute("aria-pressed", "true");
  }
  await step(p, "수납·예약"); await step(p, "진료");
  await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); await synced(p);
  expect(await mock.records()).toHaveLength(1);
});

/* ---------- 검토에서 나온 문제 ---------- */
test("PC 목록·상세의 두 칸 틀에는 나누기 칸 모양이 묻지 않음", async ({ device }) => {
  const pc = await device("pc"); await join(pc, CODES.lee);
  const st = await pc.locator(".layout.split").evaluate(e => { const c = getComputedStyle(e); return [c.marginTop, c.paddingLeft, c.borderTopWidth, c.backgroundColor]; });
  expect(st).toEqual(["0px", "0px", "0px", "rgba(0, 0, 0, 0)"]);
});
test("다른 과의 창구를 가져오지 않고, 직접 적은 창구는 남김", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", place: "가나병원 정형외과 진료실", content: "정형외과 진료", status: "done" }), transRec({ id: "r-old-2", place: "가나병원 진료실", content: "검사 결과 확인 및 진료", status: "done" }), transRec({ id: "r-old-3", place: "가나병원 정형외과", content: "정형외과 진료", status: "done" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나병원" });
  await p.locator("#split summary").click(); await step(p, "검사"); await step(p, "진료");
  await expect(p.locator(".split-place")).toHaveText(["가나병원 검사실", "가나병원 진료실"]);
  await p.locator('input[name="place"]').fill("가나병원 안과 2번 진료실");
  await expect(p.locator(".split-place")).toHaveText(["가나병원 안과 검사실", "가나병원 안과 2번 진료실"]);
  await p.locator('input[name="place"]').fill("가나병원 응급실");
  await expect(p.locator(".split-place")).toHaveText(["가나병원 검사실", "가나병원 응급실"]);
});
test("병원 이름이 없으면 나누지 않고 이름을 적으라고 함", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "" });
  await p.locator('[data-chip="area"][data-value="의료통역"]').click();
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await expect(p.locator("#split-body")).toContainText("병원 이름을 먼저"); await expect(p.locator("#done-edit")).toHaveText("저장하고 목록으로");
  await p.locator("#done-edit").click(); await synced(p);
  const r = await mock.records(); expect(r).toHaveLength(1); expect(r[0].place).toBe(""); expect(r[0].status).toBe("draft");
});
test("자정을 넘긴 방문은 다음 날 기록까지 날짜가 맞음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나병원 응급실", from: "23:30", to: "00:40" });
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await expect(p.locator("#split-body")).toContainText("00:30~00:40 (다음 날)");
  await p.locator("#done-edit").click(); await synced(p);
  const r = (await mock.records()).sort((a, b) => a.date.localeCompare(b.date));
  expect(r.map(x => [x.date, x.start, x.end, x.place])).toEqual([["2026-03-11", "23:30", "00:30", "가나병원 응급실"], ["2026-03-12", "00:30", "00:40", "가나병원 접수대"]]);
});
test("뒤로 가기와 홈 단추로 떠나도 고른 것을 잃지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  for (const leave of [() => p.goBack(), () => p.locator("#home-btn").click()]) {
    await start(p); await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약"); await say(p, "진료", "약 그대로");
    await leave(); await expect(p.locator("#toast")).toContainText("2건으로 나눴습니다"); await expect(p.locator("#list-h")).toBeVisible();
  }
  await synced(p); const r = await mock.records(); expect(r).toHaveLength(4);
  expect(r.filter(x => x.result.includes("그대로 처방"))).toHaveLength(2); expect(p.dialogs).toHaveLength(2);
});
test("한 단계만 고르면 묻지 않고 그 기록에 내용과 결과를 넣음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await say(p, "진료", "약 그대로");
  await p.locator("#done-edit").click(); await synced(p);
  const r = await mock.records(); expect(r).toHaveLength(1); expect(p.dialogs).toHaveLength(0);
  expect(r[0]).toMatchObject({ status: "ready", start: "09:00", end: "09:40", place: "가나안과의원 진료실", content: "안과 진료", result: "상태가 잘 유지되고 있어 약은 그대로 처방하기로 함." });
});

/* ---------- 두 번째 검토에서 나온 문제 ---------- */
const HOSP = over => transRec({ id: "r-visit-1", place: "가나안과의원", start: "09:00", end: "09:40", client: "홍길동", content: "", result: "", status: "draft", date: "2026-03-11", ...over });
async function openVisit(p) { await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); if (await p.locator("#edit").isVisible()) await p.locator("#edit").click(); await p.locator("#split summary").click(); }
test("인터넷 없이 두 기기에서 같은 방문을 나눠도 두 벌이 되지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP()]);
  const a = await device("phone"), b = await device("phone"); await join(a, CODES.lee); await join(b, CODES.lee); await synced(a); await synced(b);
  await mock.offline(true);
  for (const p of [a, b]) { await openVisit(p); await step(p, "진료"); await step(p, "수납·예약"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); }
  await mock.offline(false);
  for (const p of [a, b]) { await p.reload(); await synced(p); }
  expect(byTime(await mock.records()).map(x => x.place)).toEqual(["가나안과의원 진료실", "가나안과의원 접수대"]);
});
test("다른 탭에서 먼저 나누면 이 탭의 선택은 지워져 다시 나누지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP()]);
  const a = await device("pc"); await join(a, CODES.lee); await synced(a);
  const b = await a.context().newPage(); b.on("dialog", d => d.accept()); await b.goto("/");
  await openVisit(b); await step(b, "진료"); await step(b, "수납·예약");
  await a.locator("[data-open]", { hasText: "홍길동" }).first().click(); await a.locator("#edit").click();
  await expect(a.locator("#done-edit")).toHaveText("2건으로 나누고 저장");          // 다른 탭에서 고르던 내용이 그대로 보임
  await a.locator("#done-edit").click(); await synced(a);
  await expect(b.locator("#done-edit")).toHaveText("저장하고 목록으로");
  await b.locator("#done-edit").click(); await synced(b);
  expect((await mock.records()).filter(r => r.status !== "deleted")).toHaveLength(2);
});
test("고르던 내용은 새로고침해도 남음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "약국"); await say(p, "진료", "약 그대로");
  await mins(p, "약국", 5); await show(p, "약국"); await p.locator("[data-splitpharm]").fill("마바약국");
  await p.reload(); await p.locator("[data-open]", { hasText: "홍길동" }).first().click();
  await expect(p.locator("[data-splitpharm]")).toHaveValue("마바약국"); await expect(p.locator("#split-body")).toContainText("15분");
  await expect(p.locator('[data-step="진료"]', { hasText: "약 그대로" })).toHaveAttribute("aria-pressed", "true");
});
test("약국만 고르고 이름이 없으면 병원 이름을 약국으로 쓰지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "약국"); await say(p, "약국", "약 받음");
  await p.locator("#done-edit").click(); await synced(p);
  const [r] = await mock.records(); expect([r.place, r.status]).toEqual(["", "draft"]);
});
test("창구 앞의 번호와 검사 종류를 병원 이름으로 보지 않음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  const f = await p.evaluate(() => ["한빛병원 2진료실", "한빛병원 혈액검사실", "한빛병원 301호 병실", "301호 병실", "한빛병원 안과진료실", "가나안과진료실", "한빛병원 물리 치료실", "한빛병원 정형외과", "한빛병원 정형외과 2번 진료실", "진료실"].map(x => [splitBase(x), deskOf(x)]));
  expect(f).toEqual([["한빛병원", "2진료실"], ["한빛병원", "혈액검사실"], ["한빛병원", "301호 병실"], ["", "301호 병실"], ["한빛병원 안과", "진료실"], ["가나안과", "진료실"], ["한빛병원", "물리 치료실"], ["한빛병원 정형외과", ""], ["한빛병원 정형외과", "2번 진료실"], ["", "진료실"]]);
});
test("짧은 시간에서 더했다 빼면 원래 분으로 돌아옴", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "09:04" });
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await expect(p.locator(".mins").nth(1)).toContainText("2분");
  await mins(p, "수납·예약", 5); await expect(p.locator(".mins").nth(1)).toContainText("7분");
  await mins(p, "수납·예약", -5); await expect(p.locator(".mins").nth(1)).toContainText("2분");
});
test("다른 기기와 비교가 필요한 기록은 나누지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP()]);
  const p = await device("phone"); await join(p, CODES.lee); await openVisit(p); await step(p, "진료"); await step(p, "수납·예약");
  await p.evaluate(() => { const it = findItem("r-visit-1"); it.theirs = { ...it.rec, end: "09:50" }; it.conflicts = ["end"]; editSync(); });
  await expect(p.locator("#split")).toBeHidden();
  expect(await p.evaluate(() => finishSplit(findItem("r-visit-1"), true))).toBe(0);
});

/* ---------- 세 번째 검토(화면)에서 나온 문제 ---------- */
test("시각이 짐작이라는 말과 빈 항목을 나누기 전에 알려 줌", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "약국");
  await expect(p.locator("#split-body")).toContainText("시각은 짐작입니다");
  await expect(p.locator('[data-splitmiss="진료"]')).toHaveText("비어 있음: 결과"); await expect(p.locator('[data-splitmiss="약국"]')).toHaveText("비어 있음: 약국 이름, 결과");
  await expect(p.locator("#split-sum")).toContainText("2건 모두 ‘작성 중’"); await expect(p.locator("#state")).toContainText("남은 항목 2개: 진료(결과), 약국(약국 이름, 결과)");
  await say(p, "진료", "약 그대로"); await expect(p.locator("#split-body")).toContainText("약은 그대로 처방하기로 함."); await say(p, "약국", "약 받음");
  await p.locator("[data-splitpharm]").pressSequentially("마바약국"); await expect(p.locator('[data-splitmiss="약국"]')).toHaveText("모두 적음");
  await expect(p.locator("#split-sum")).not.toContainText("작성 중");
  await p.locator('input[name="client"]').fill(""); await expect(p.locator("#state")).toContainText("남은 항목 1개: 의뢰인");
  await p.locator('input[name="client"]').fill("홍길동"); await p.locator("#done-edit").click(); await synced(p);
  expect(p.dialogs.join()).not.toContain("작성 중"); expect((await mock.records()).map(r => r.status)).toEqual(["ready", "ready"]);
});
test("맞춰 둔 분은 다른 단계를 더하거나 빼도 남음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "검사"); await step(p, "진료");
  const row = k => p.locator(".split-rows > li", { has: p.locator(`[data-splitmin="${k}"]`) });
  await mins(p, "검사", 5); await expect(row("검사").locator(".mins")).toContainText("25분");
  await expect(row("검사").locator(".split-over")).toContainText("5분 깁니다");
  await step(p, "접수"); await expect(row("검사").locator(".mins")).toContainText("25분");
  await step(p, "접수"); await expect(row("검사").locator(".mins")).toContainText("25분");
  await mins(p, "검사", -5); await expect(p.locator(".split-over")).toHaveCount(0);
});
test("창구 이름을 나누기 화면에서 고침", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await show(p, "수납·예약"); await p.locator('[data-splitedit="수납·예약"]').click(); const box = p.locator('[data-splitplace="수납·예약"]');
  await expect(box).toBeFocused(); await expect(box).toHaveValue("가나안과의원 접수대"); await box.fill("가나안과의원 원무과");
  await say(p, "수납·예약", /^수납$/); await expect(box).toHaveValue("가나안과의원 원무과");
  await p.locator("#done-edit").click(); await synced(p);
  expect(byTime(await mock.records()).map(x => x.place)).toEqual(["가나안과의원 진료실", "가나안과의원 원무과"]);
});
test("피부과·이비인후과·클리닉도 병원으로 보고, 자정을 걸친 단계를 표시", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "23:50", to: "00:20" });
  for (const x of ["가나피부과", "가나이비인후과", "가나정신과", "가나클리닉"]) { await p.locator('input[name="place"]').fill(x); await expect(p.locator("#split")).toBeVisible(); }
  await p.locator('input[name="place"]').fill("가나교육관"); await expect(p.locator("#split")).toBeHidden();
  await p.locator('input[name="place"]').fill("가나피부과"); await p.locator("#split summary").click(); await step(p, "진료"); await step(p, "수납·예약");
  await expect(p.locator(".split-head").nth(0)).toContainText("23:50~00:10 (다음 날 종료)"); await expect(p.locator(".split-head").nth(1)).toContainText("00:10~00:20 (다음 날)");
});

test("단계는 하나만 펼쳐지고, 다음 단추와 남은 항목으로 옮겨 감. 저장 단추는 하나", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p);
  await expect(p.locator("#done-edit")).toHaveText("저장하고 목록으로");
  await p.locator("#split summary").click(); for (const k of ["검사", "진료", "약국"]) await step(p, k);
  const open = p.locator('[data-splitopen][aria-expanded="true"]');
  await expect(open).toHaveAttribute("data-splitopen", "검사"); await expect(p.locator(".split-edit:visible")).toHaveCount(1);
  await expect(p.locator("#ed .primary, .bottom .primary").filter({ hasText: "나누고 저장" })).toHaveCount(1); await expect(p.locator("#done-edit")).toHaveText("3건으로 나누고 저장");
  await say(p, "검사", "진료 전 검사"); await expect(open).toHaveAttribute("data-splitopen", "검사");        // 골라도 저절로 접히지 않음
  await p.locator("[data-splitnext]:visible").click(); await expect(open).toHaveAttribute("data-splitopen", "진료"); await expect(open).toBeInViewport();
  await say(p, "진료", "약 그대로"); await open.click(); await expect(open).toHaveCount(0);
  await p.locator("#jump").click(); await expect(open).toHaveAttribute("data-splitopen", "약국"); await expect(p.locator("[data-splitpharm]")).toBeInViewport();
});
