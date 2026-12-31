// 13. 채운 뒤 협회 화면에서 고친 값이 ‘등록’할 때 앱 기록에도 저장됨
const { test, expect, CODES, join, synced, transRec, openAndFill } = require("../helpers");
const start = async (device, mock, rec, title) => { await mock.seed([rec]); const pc = await device("pc"); await join(pc, CODES.lee); const { fp } = await openAndFill(pc, title); return { pc, fp, F: n => fp.locator(`[name="${n}"]`) }; };

test("통역: 협회 화면에서 고친 시각·내용·선택이 앱에도 저장됨", async ({ device, mock, kbdeaf }) => {
  const { pc, fp, F } = await start(device, mock, transRec({ client: "시각씨" }), "시각씨");
  await expect(fp.locator("#ksl-fill")).toContainText("고친 값은 등록할 때 앱 기록에도 저장됩니다");
  await F("start_time_1").fill("9"); await F("start_time_2").fill("10"); await F("end_time_1").fill("12"); await F("end_time_2").fill("20"); await F("end_time_2").blur();
  await F("trans_content").fill("고친 내용\n둘째 줄"); await fp.locator('[name="trans_support_type"][value="2"]').check(); await fp.locator('[name="person_type[]"][value="3"]').uncheck();
  expect(kbdeaf.state.submits).toHaveLength(0); expect((await mock.records())[0].start).toBe("09:30");      // 등록 전에는 그대로
  await fp.locator("#btn-save").click();
  await expect(pc.locator(".okbox")).toContainText("협회 화면에서 고친 값을 앱에도 저장했습니다"); await expect(pc.locator("#detail-h .chip")).toHaveText("입력 완료"); await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ start: "09:10", end: "12:20", content: "고친 내용\n둘째 줄", division: "내방", targets: ["농인"], place: "구미병원", date: "2026-03-10", status: "done", needsCorrection: false });
  expect(pc.errors || []).toEqual([]);
});

test("고치지 않으면 기록은 그대로, 고친 값 안내도 없음", async ({ device, mock }) => {
  const rec = transRec({ client: "그대로씨" }), { pc, fp } = await start(device, mock, rec, "그대로씨");
  await fp.locator("#btn-save").click(); await expect(pc.locator(".okbox")).toBeVisible(); await expect(pc.locator(".okbox")).not.toContainText("고친 값"); await synced(pc);
  const { status, updated, rev, ...same } = rec; expect((await mock.records())[0]).toMatchObject(same);
});

test("수어교육: 시각과 날짜를 고침", async ({ device, mock }) => {
  const { pc, fp, F } = await start(device, mock, transRec({ kind: "edu", program: "기초반", client: "", start: "19:00", end: "21:00", division: "", request: "", targets: [], method: "", area: "" }), "기초반");
  await F("end_time_1").fill("20"); await F("end_time_2").fill("30"); await F("edu_dt").fill("2026-03-09");
  await fp.locator("#btn-save").click(); await expect(pc.locator(".okbox")).toContainText("고친 값"); await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ start: "19:00", end: "20:30", date: "2026-03-09", status: "done" });
});

test("복사한 뒤 앱에서도 같은 칸을 고쳤으면 덮어쓰지 않고 수정 반영 필요로 표시", async ({ device, mock }) => {
  const { pc, fp, F } = await start(device, mock, transRec({ client: "양쪽씨" }), "양쪽씨");
  await pc.locator("#edit").click(); await pc.locator('input[name="place"]').fill("앱장소"); await pc.locator("#done-edit").click(); await synced(pc);
  await F("trans_place").fill("협회장소"); await F("end_time_2").fill("40");
  await fp.locator("#btn-save").click(); await expect(pc.locator("#toast")).toContainText("앱에서 내용이 바뀌었습니다"); await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ place: "앱장소", end: "11:40", status: "done", needsCorrection: true });
});

test("비우거나 말이 안 되는 시각은 앱에 넣지 않음", async ({ device, mock }) => {
  const { pc, fp, F } = await start(device, mock, transRec({ client: "빈칸씨" }), "빈칸씨");
  await F("start_time_1").fill("99"); await F("end_time_1").fill("");
  await fp.locator("#btn-save").click(); await expect(pc.locator(".okbox")).toBeVisible(); await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ start: "09:30", end: "11:00", status: "done" });
});

test("주간업무일지: 협회 화면에서 고친 요일 내용", async ({ device, mock }) => {
  const { pc, fp, F } = await start(device, mock, transRec({ kind: "week", date: "2026-03-09", w1: "월례회의", client: "", start: "", end: "" }), "주간");
  await F("etc_content_1").fill("월례회의 참석"); await F("etc_content_3").fill("외부 교육");
  await fp.locator("#btn-save").click(); await expect(pc.locator(".okbox")).toContainText("고친 값"); await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ w1: "월례회의 참석", w2: "", w3: "외부 교육", status: "done" });
});
