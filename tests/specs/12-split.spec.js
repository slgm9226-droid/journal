// 12. 통역 장면 나누기: 한 번 나가서 통역한 일을 장면마다 장소·시각·내용·결과로 적어 한 건씩 나눔
const { test, expect, CODES, join, synced, transRec, overflowing, openAndFill } = require("../helpers");

async function start(page, { place = "가나안과의원", from = "09:00", to = "09:40" } = {}) {
  await page.locator("#new").click();
  if (from) await page.locator("#t-start").fill(from);
  if (to) await page.locator("#t-end").fill(to);
  await page.locator('input[name="place"]').fill(place);
  await page.locator('input[name="client"]').fill("홍길동");
  await page.locator('[data-chip="division"][data-value="출장"]').click();
  await page.locator('[data-chip="request"][data-value="기타"]').click();
}
const open = page => page.locator("#split summary").click();
const add = async (page, label) => { await page.waitForTimeout(360); await page.locator("[data-splitadd]").getByText(label, { exact: true }).click(); };      // 다음 장면 넣기 (연달아 눌림 막는 시간만큼 쉼)
const now = page => page.locator(".split-rows > li").filter({ has: page.locator('[aria-expanded="true"]') });          // 펼쳐진 장면
const show = async (page, n) => { const h = page.locator(".split-head").nth(n - 1); if (await h.getAttribute("aria-expanded") !== "true") await h.click(); };
const word = (page, text) => now(page).locator("[data-splitword]").getByText("＋ " + text, { exact: true }).click();
const text = page => now(page).locator("[data-splittext]"), res = page => now(page).locator("[data-splitres]"), place = page => now(page).locator("[data-splitplace]");
const heads = page => page.locator(".split-head"), times = page => page.locator("[data-splittime]");
const save = async page => { await page.locator("#done-edit").click(); await synced(page); };
const alive = async (mock, old = "r-old") => (await mock.records()).filter(r => r.status !== "deleted" && !r.id.startsWith(old)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

/* ---------- 사용자가 든 예 ---------- */
test("법률구조공단 → 행정복지센터 → 법률구조공단: 1차·2차 상담", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나법률구조공단", from: "14:00", to: "15:30" }); await open(p);
  await expect(p.locator("#split-body")).toContainText("처음 통역한 곳은 어디였나요?");
  await add(p, "가나법률구조공단"); await word(p, "1차 상담"); await word(p, "서류 안내"); await word(p, "1차 상담을 받음."); await word(p, "필요한 서류를 안내받음.");
  await add(p, "다른 기관"); await expect(place(p)).toBeFocused(); await place(p).pressSequentially("다라동 행정복지센터"); await expect(place(p)).toHaveValue("다라동 행정복지센터");
  await word(p, "서류 발급"); await expect(res(p)).toHaveValue("");                                          // 내용을 골랐다고 결과까지 지어내지 않음
  await word(p, "서류를 발급받음.");
  await add(p, "가나법률구조공단"); await word(p, "2차 상담"); await word(p, "소송대리 신청"); await word(p, "2차 상담을 받음."); await word(p, "소송대리를 신청함.");
  await expect(p.locator(".split-place")).toHaveText(["1차 상담, 서류 안내", "서류 발급", "2차 상담, 소송대리 신청"]);
  expect((await overflowing(p)).bad).toEqual([]); await save(p); const r = await alive(mock);
  expect(r.map(x => [x.start, x.end, x.place, x.content, x.area])).toEqual([
    ["14:00", "14:30", "가나법률구조공단", "1차 상담, 서류 안내", "법률통역"],
    ["14:40", "14:50", "다라동 행정복지센터", "서류 발급", "관공서통역"],
    ["15:00", "15:30", "가나법률구조공단", "2차 상담, 소송대리 신청", "법률통역"]]);
  expect(r.map(x => x.result)).toEqual(["1차 상담을 받음. 필요한 서류를 안내받음.", "서류를 발급받음.", "2차 상담을 받음. 소송대리를 신청함."]);
  expect(r.map(x => x.status)).toEqual(["ready", "ready", "ready"]); for (const x of r) expect(x).toMatchObject({ owner: "이통역", client: "홍길동", division: "출장", request: "기타" });
  expect(p.dialogs.join()).toContain("14:00~14:30(짐작)"); expect(p.errors || []).toEqual([]);
});
test("안과: 접수대 → 검사실 → 진료실 → 접수대(예약) → 원무과 → 약국 여섯 건", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "10:10" }); await open(p);
  for (const [at, what, result] of [["접수대", "진료 접수", "진료를 접수하고 대기함."], ["검사실", "진료 전 검사", "진료 전 검사를 진행함."], ["진료실", "안과 진료", "경과를 지켜보기로 함."], ["접수대", "다음 진료일 예약", "다음 진료일을 예약함."], ["원무과", "진료비 수납", "진료비를 수납함."], ["약국", "처방약 수령 및 복약지도", "처방약을 수령하고 복용법을 안내받음."]]) {
    await add(p, at); if (at === "약국") await place(p).fill("마바약국"); await word(p, what); await word(p, result);
  }
  await save(p); const r = await alive(mock);
  expect(r.map(x => [x.place, x.content])).toEqual([["가나안과의원 접수대", "진료 접수"], ["가나안과의원 검사실", "진료 전 검사"], ["가나안과의원 진료실", "안과 진료"], ["가나안과의원 접수대", "다음 진료일 예약"], ["가나안과의원 원무과", "진료비 수납"], ["마바약국", "처방약 수령 및 복약지도"]]);
  for (let i = 1; i < r.length; i++) expect(r[i].start).toBe(r[i - 1].end);
  expect(r[5].end).toBe("10:10"); expect(r.map(x => x.status)).toEqual(Array(6).fill("ready")); expect(new Set(r.map(x => x.id)).size).toBe(6); expect(r.map(x => x.area)).toEqual(Array(6).fill("의료통역"));
});
test("관공서 안에서 민원 창구 → 다른 부서로 옮겨 상담을 이어감", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", place: "가나시청 건축과", content: "상담", status: "done", client: "다른분" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나시청", from: "10:00", to: "10:50" }); await open(p);
  await expect(p.locator('[data-part="건축과"]')).toBeVisible();                                       // 전에 적은 부서 이름도 나옴
  await add(p, "민원 창구"); await word(p, "담당 부서 안내"); await word(p, "담당 부서를 안내받음."); await expect(p.locator("#split-next")).toContainText("가나시청 안에서");
  await add(p, "창구·부서 직접 적기"); await expect(place(p)).toBeFocused(); await expect(place(p)).toHaveValue("가나시청 "); await place(p).pressSequentially("사회복지과"); await word(p, "상담"); await word(p, "상담을 받음.");
  expect((await overflowing(p)).bad).toEqual([]); await save(p);
  expect((await alive(mock)).map(x => [x.start, x.end, x.place, x.content, x.result, x.area, x.status])).toEqual([
    ["10:00", "10:10", "가나시청 민원 창구", "담당 부서 안내", "담당 부서를 안내받음.", "관공서통역", "ready"],
    ["10:10", "10:50", "가나시청 사회복지과", "상담", "상담을 받음.", "관공서통역", "ready"]]);
});

/* ---------- 직접 적기 ---------- */
test("직접 적은 말은 단추를 눌러도 지워지지 않고, 전에 적은 말은 단추로 나옴", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", place: "라마동 행정복지센터", content: "긴급지원 신청 절차 상담", status: "done", client: "다른분" }), transRec({ id: "r-old-2", place: "가나병원 진료실", content: "정형외과 진료", status: "done", client: "다른분" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나시청", from: "10:00", to: "11:00" }); await open(p); await add(p, "가나시청");
  await expect(now(p).locator('[data-splitword="text"]')).not.toContainText(["정형외과 진료"]);
  await text(p).pressSequentially("서류 제출은 하지 않고 안내만 통역"); await word(p, "서류 제출"); await expect(text(p)).toHaveValue("서류 제출은 하지 않고 안내만 통역"); await expect(p.locator("#toast")).toContainText("이미 적혀");
  await word(p, "긴급지원 신청 절차 상담"); await expect(text(p)).toHaveValue("서류 제출은 하지 않고 안내만 통역, 긴급지원 신청 절차 상담");
  await res(p).pressSequentially("다음 주에 다시 방문하기로 함."); await save(p);
  expect((await alive(mock)).map(x => [x.content, x.result, x.status])).toEqual([["서류 제출은 하지 않고 안내만 통역, 긴급지원 신청 절차 상담", "다음 주에 다시 방문하기로 함.", "ready"]]); expect(p.dialogs).toHaveLength(0);
});
test("여러 줄로 한꺼번에 적기: 쌍점 앞은 장소, 뒤는 내용. 장소와 결과를 추측하지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나시청", from: "10:00", to: "11:00" }); await open(p);
  await p.locator('[data-splitmemo-do="open"]').click(); const box = p.locator("[data-splitmemo]"); await expect(box).toBeFocused();
  await box.fill("민원 창구: 담당 부서 안내\n\n사회복지과: 긴급지원 상담\n마바약국: 처방약 수령\n10:30에 다시 만나기로 함"); await p.locator('[data-splitmemo-do="add"]').click();
  await expect(p.locator(".split-rows > li")).toHaveCount(4); await expect(box).toHaveCount(0); await save(p); const r = await alive(mock);
  expect(r.map(x => [x.place, x.content, x.result, x.status])).toEqual([["가나시청 민원 창구", "담당 부서 안내", "", "draft"], ["가나시청 사회복지과", "긴급지원 상담", "", "draft"], ["마바약국", "처방약 수령", "", "draft"], ["가나시청", "10:30에 다시 만나기로 함", "", "draft"]]);
});
test("같은 곳에서 일만 바뀌어도 새 장면을 넣음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나법률구조공단", from: "14:00", to: "15:00" }); await open(p);
  await add(p, "가나법률구조공단"); await text(p).fill("임금 체불 상담"); await add(p, "같은 곳에서 새 장면"); await text(p).fill("개인회생 상담"); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.content])).toEqual([["가나법률구조공단", "임금 체불 상담"], ["가나법률구조공단", "개인회생 상담"]]);
});

/* ---------- 급하게 적어 두고 나중에 나누기 ---------- */
const memo = (page, words) => page.locator('textarea[name="content"]').fill(words), cutUp = page => page.locator("[data-memosplit]").last().click();
test("휴대폰에 ‘접수 진료 예약 수납 약국’만 적어 두고, 나중에 PC에서 열어 나눔", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await p.locator("#new").click(); await p.locator("#memo-write").click(); const box = p.locator('textarea[name="content"]'); await expect(box).toBeFocused();
  await box.pressSequentially("가나안과의원 접수 진료 예약 수납 약국"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); await synced(p);
  expect((await alive(mock)).map(x => [x.content, x.status])).toEqual([["가나안과의원 접수 진료 예약 수납 약국", "draft"]]);
  const pc = await device("pc"); await join(pc, CODES.lee); await synced(pc); await pc.locator("[data-open]").first().click(); if (await pc.locator("#edit").isVisible()) await pc.locator("#edit").click();
  await expect(pc.locator(".memo-split").first()).toContainText("접수 → 진료 → 예약 → 수납 → 약국"); await pc.locator("[data-memosplit]").first().click();
  await expect(pc.locator('input[name="place"]')).toHaveValue("가나안과의원"); await expect(heads(pc)).toHaveCount(5); await expect(pc.locator("#sync")).toHaveText("장면은 이 기기에만"); await expect(pc.locator("#state")).toContainText("장면 5개 중 5개");
  await pc.locator("#t-start").fill("09:00"); await pc.locator("#t-end").fill("10:00"); await show(pc, 1); await word(pc, "진료 접수"); await expect(text(pc)).toHaveValue("진료 접수"); await save(pc);          // 자세한 말은 눌러야 들어감
  const r = await alive(mock); expect(r.map(x => [x.place, x.content, x.result, x.status])).toEqual([["가나안과의원 접수대", "진료 접수", "", "draft"], ["가나안과의원 진료실", "진료", "", "draft"], ["가나안과의원 접수대", "예약", "", "draft"], ["가나안과의원 원무과", "수납", "", "draft"], ["", "약국", "", "draft"]]);
  expect(r[0].memo).toBe("접수 (전체: 가나안과의원 접수 진료 예약 수납 약국)");
});
test("관공서에서 ‘민원 복지창구 택시호출’: 장소를 비워도 적은 말이 기록에 남음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "", from: "10:00", to: "11:00" }); await memo(p, "민원 복지창구 택시호출");
  await cutUp(p); expect((await overflowing(p)).bad).toEqual([]); await expect(p.locator("[data-splittitle]")).toHaveText(["민원 창구", "복지창구", "택시호출"]);
  await p.locator("#split-clear").click(); expect(p.dialogs.join()).toContain("나누기를 취소할까요"); await expect(p.locator('textarea[name="content"]')).toHaveValue("민원 복지창구 택시호출"); await p.locator('input[name="place"]').fill("가나시청"); await cutUp(p); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.content, x.memo.split(" (")[0]])).toEqual([["가나시청 민원 창구", "", "민원"], ["가나시청 복지창구", "", "복지창구"], ["가나시청", "택시호출", "택시호출"]]);
  await p.locator("[data-open]", { hasText: "복지창구" }).first().click(); await expect(p.locator("#kept-memo")).toHaveText("급하게 적은 말: 복지창구 (전체: 민원 복지창구 택시호출)");
});
test("교통사고: ‘보험사대물 대인 상대차주 경찰서’", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "", from: "14:00", to: "16:00" }); await memo(p, "보험사대물 대인 상대차주 경찰서");
  await expect(p.locator(".memo-split").first()).toContainText("보험사대물 → 대인 → 상대차주 → 경찰서"); await cutUp(p);
  await expect(p.locator("[data-splittitle]")).toHaveText(["보험사대물", "대인", "상대차주", "경찰서"]); expect((await overflowing(p)).bad).toEqual([]); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.content, x.result, x.status])).toEqual([["", "보험사대물", "", "draft"], ["", "대인", "", "draft"], ["", "상대차주", "", "draft"], ["경찰서", "", "", "draft"]]);
});
test("앱이 모르는 말도 적은 대로 나눌 수 있음. 문장에는 권하지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나전자", from: "14:00", to: "15:00" }); const b = p.locator("[data-memosplit]");
  for (const t of ["제품 고장 증상을 설명하고 수리를 접수함", "안과 진료", "처방약 수령 및 복약지도", "간호사1 의사 설명 들음", "보험사와 상대차주 통화함", "검사 결과 설명", "급여 문의", "증상을 의사에게 전달함.\n다음 주 일정을 안내받음."]) { await memo(p, t); await expect(b).toHaveCount(0); }
  await memo(p, "하나 둘 셋 넷 다섯 여섯 일곱 여덟 아홉 열 열하나 열둘 열셋"); await expect(b).toHaveCount(0); await expect(p.locator(".memo-split").last()).toContainText("적은 말이 13개입니다");
  await memo(p, "개통 요금제 명의변경"); await expect(b).toHaveText(["3개 장면으로 나눠 보기", "3개 장면으로 나눠 보기"]); await b.last().click(); await expect(p.locator("[data-splittitle]")).toHaveText(["개통", "요금제", "명의변경"]); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.content])).toEqual([["가나전자", "개통"], ["가나전자", "요금제"], ["가나전자", "명의변경"]]);
});
test("만난 사람으로 적어도 나눔. 사람을 장소나 한 일로 바꾸지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "10:00" }); await memo(p, "간호사1 간호사2 의사 원무과직원2 약사2"); await cutUp(p);
  await expect(p.locator("[data-splittitle]")).toHaveText(["간호사1", "간호사2", "의사", "원무과", "약국"]); await expect(now(p)).toContainText("급하게 적은 말: 간호사1"); await expect(place(p)).toHaveValue("가나안과의원");
  await p.reload(); await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); await show(p, 2); await expect(now(p)).toContainText("급하게 적은 말: 간호사2"); await save(p);      // 다시 열어도 남아 있음
  expect((await alive(mock)).map(x => [x.place, x.content, x.status])).toEqual([["가나안과의원", "간호사1", "draft"], ["가나안과의원", "간호사2", "draft"], ["가나안과의원", "의사", "draft"], ["가나안과의원 원무과", "원무과직원2", "draft"], ["", "약사2", "draft"]]);
});
test("PC 보기 화면에서 바로 나누고, 취소했다가 다시 나눠도 장면이 늘지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP({ place: "", content: "가나안과의원 접수 진료 수납" })]); const p = await device("pc"); await join(p, CODES.lee); await synced(p); await p.locator("[data-open]").first().click();
  await expect(p.locator("#memo-go")).toHaveText("3개 장면으로 나눠 보기"); await p.locator("#memo-go").click(); await expect(heads(p)).toHaveCount(3); await expect(p.locator('input[name="place"]')).toHaveValue("가나안과의원");
  const [bar, head] = [await p.locator("#state").boundingBox(), await p.locator("#split summary").boundingBox()]; expect(head.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);      // 제목이 위쪽 띠에 가리지 않음
  await p.locator("#split-clear").click(); await expect(p.locator("[data-memosplit]").last()).toHaveText("3개 장면으로 나눠 보기"); await cutUp(p); await expect(p.locator("[data-splittitle]")).toHaveText(["접수대", "진료실", "원무과"]);
  await p.locator('input[name="place"]').fill(""); await expect(p.locator(".split-local")).toContainText("위 ‘장소’에 한 번만");
});
test("장소를 메모에만 적은 방문을 인터넷 없는 기기와 따로 나눠도 두 벌이 되지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP({ place: "", content: "가나안과의원 접수 진료 수납" })]); const a = await device("phone"), b = await device("phone"); await join(a, CODES.lee); await join(b, CODES.lee); await synced(a); await synced(b);
  await b.context().setOffline(true); for (const p of [a, b]) { await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); await cutUp(p); await expect(heads(p)).toHaveCount(3); }
  await expect.poll(async () => (await alive(mock))[0].place).toBe("가나안과의원");                       // 나누는 동안 장소가 먼저 올라가 판번호가 바뀜
  await save(a); await b.locator("#done-edit").click(); await expect(b.locator("#list-h")).toBeVisible(); await b.context().setOffline(false); await b.evaluate(() => syncNow()); await expect(b.locator("#sync")).not.toContainText("보낼"); await a.evaluate(() => syncNow());
  expect((await alive(mock)).map(x => x.place).sort()).toEqual(["가나안과의원 원무과", "가나안과의원 접수대", "가나안과의원 진료실"]);
});
test("잘못 나뉜 장면은 앞 장면과 합침", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나법률구조공단", from: "14:00", to: "15:00" }); await memo(p, "변호사 상담 서류 제출"); await cutUp(p);
  await expect(p.locator("[data-splittitle]")).toHaveText(["변호사", "상담", "서류 제출"]); await show(p, 2); await now(p).locator("[data-splitjoin]").click(); await expect(heads(p)).toHaveCount(2); await expect(text(p)).toHaveValue("변호사 상담"); expect(p.dialogs).toHaveLength(0);
  await res(p).fill("상담을 받음."); await add(p, "다른 기관"); await place(p).fill("다라은행"); await text(p).fill("계좌 개설"); await now(p).locator("[data-splitjoin]").click(); expect(p.dialogs.join()).toContain("다라은행"); await expect(heads(p)).toHaveCount(2); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.content, x.result])).toEqual([["가나법률구조공단", "변호사 상담", "상담을 받음."], ["가나법률구조공단", "서류 제출, 계좌 개설", ""]]);
});
test("적은 말을 가르는 규칙", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  const f = (place, text) => p.evaluate(([place, text]) => { const m = parseMemo({ ...blankRecord("trans"), place }, text); return [m.sure, m.place, m.scenes.map(x => [x.part || x.place || "", x.text])]; }, [place, text]);
  const kept = (place, text) => p.evaluate(([place, text]) => { const r = { ...blankRecord("trans"), place }, m = parseMemo(r, text), all = m.sure ? m : looseMemo(r, text) || m; return all.scenes.map(x => x.memo); }, [place, text]);
  for (const [place, text] of [["가나안과", "안과 진료"], ["가나안과", "진료 접수"], ["가나안과", "검사 결과 설명을 듣고 다음 진료일 예약함"], ["가나법률구조공단", "1차 상담, 서류 안내"], ["가나시청", "긴급지원 신청 절차 상담"], ["가나시청", "3/4분기 지원금 안내"], ["가나교육관", "회의 진행\n참석자 소개"]]) expect([text, (await f(place, text))[0]]).toEqual([text, false]);
  expect(await f("가나법률구조공단", "1차상담, 서류안내/ 서류발급/ 2차상담, 소송대리신청")).toEqual([true, "", [["", "1차상담, 서류안내"], ["", "서류발급"], ["", "2차상담, 소송대리신청"]]]);
  expect(await f("가나병원", "안과 접수, 검사, 진료, 마바약국")).toEqual([true, "", [["안과 접수대", "안과 접수"], ["안과 검사실", "검사"], ["안과 진료실", "진료"], ["마바약국", ""]]]);
  expect(await f("가나병원", "안과 접수 진료 수납")).toEqual([true, "", [["안과 접수대", "접수"], ["안과 진료실", "진료"], ["원무과", "수납"]]]);
  expect(await f("가나안과", "안과 접수, 진료")).toEqual([true, "", [["접수대", "안과 접수"], ["진료실", "진료"]]]);
  expect(await f("가나병원", "접수 안과진료 수납")).toEqual([true, "", [["접수대", "접수"], ["안과 진료실", "안과진료"], ["원무과", "수납"]]]);          // 적은 과가 앞 장면이나 함께 쓰는 원무과에 붙지 않음
  expect(await f("가나병원", "접수 내과 약국")).toEqual([true, "", [["접수대", "접수"], ["내과", ""], ["", "약국"]]]);
  expect(await f("가나병원", "안과 초음파 수납 약국")).toEqual([true, "", [["안과", "초음파"], ["원무과", "수납"], ["", "약국"]]]);
  expect(await f("", "가나안과의원 접수 검사 예약 약국")).toEqual([true, "가나안과의원", [["접수대", "접수"], ["검사실", "검사"], ["접수대", "예약"], ["", "약국"]]]);
  expect(await f("가나안과의원", "가나안과의원 접수 진료")).toEqual([true, "", [["접수대", "접수"], ["진료실", "진료"]]]);                     // 위 장소를 한 번 더 적은 것은 장면이 아님
  expect(await f("가나병원", "2진료실: 안과 진료\n1층 접수대: 예약\n2층 안과: 검사")).toEqual([true, "", [["2진료실", "안과 진료"], ["1층 접수대", "예약"], ["2층 안과", "검사"]]]);
  expect((await f("가나법률구조공단", "1차 상담: 서류 안내\n2차 상담: 소송대리"))[2]).toEqual([["", "1차 상담: 서류 안내"], ["", "2차 상담: 소송대리"]]);
  expect((await f("가나병원", "09:30: 접수\n10:00: 진료"))[2]).toEqual([["", "09:30: 접수"], ["", "10:00: 진료"]]);
  expect(await f("가나은행", "예금창구 카드분실 대출창구")).toEqual([true, "", [["예금창구", ""], ["", "카드분실"], ["대출창구", ""]]]);
  expect(await f("가나구청", "세무과 부과 민원실")).toEqual([true, "", [["세무과", ""], ["", "부과"], ["민원실", ""]]]);
  expect(await f("가나경찰서", "수사과 과실 조사실 사실")).toEqual([true, "", [["수사과", ""], ["", "과실"], ["조사실", ""], ["", "사실"]]]);
  expect(await f("가나시청", "시의원 복지과")).toEqual([true, "", [["", "시의원"], ["복지과", ""]]]);
  expect(await f("가나교육청", "강사 약사")).toEqual([true, "", [["", "강사"], ["", "약사"]]]);                                              // 병원이 아니면 약사를 약국으로 보지 않음
  expect(await f("", "가나경찰서 교통조사계 보험사 상대차주")).toEqual([true, "가나경찰서", [["교통조사계", ""], ["", "보험사"], ["", "상대차주"]]]);
  expect(await p.evaluate(() => parseMemo(blankRecord("trans"), "가나경찰서 교통조사계 보험사").scenes[1].place)).toBe("");                   // 메모에 적은 경찰서에서 만났다고 정하지 않음
  expect((await f("가나은행", "접수 수납"))[0]).toBe(false);
  expect(await f("가나병원", "안과 / 간호사1 / 약사")).toEqual([true, "", [["안과", ""], ["", "간호사1"], ["", "약사"]]]);
  expect(await f("가나병원", "의사: 수술 설명 / 간호사1: 입원 안내")).toEqual([true, "", [["", "수술 설명"], ["", "입원 안내"]]]);
  expect(await f("", "가나병원 진료 다라병원 접수")).toEqual([true, "가나병원", [["진료실", "진료"], ["다라병원 접수대", "접수"]]]);                         // 옮겨 간 기관의 창구
  expect(await f("가나경찰서", "상대차주 경찰서 보험사")).toEqual([true, "", [["", "상대차주"], ["", ""], ["", "보험사"]]]);
  expect(await f("", "접수\n진료\n수납")).toEqual([true, "", [["접수대", "접수"], ["진료실", "진료"], ["원무과", "수납"]]]);
  expect(await f("", "가나시청 민원 복지 다라동행정복지센터")).toEqual([true, "가나시청", [["민원 창구", ""], ["복지 창구", ""], ["다라동행정복지센터", ""]]]);
  for (const [place, text, want] of [["가나시청", "민원 창구 복지 창구 택시 호출", ["민원 창구", "복지 창구", "택시 호출"]], ["", "보험사 대물 담당자 상대 차주 경찰서", ["보험사 대물 담당자", "상대 차주", "경찰서"]], ["가나은행", "계좌 개설 카드 재발급", ["계좌 개설", "카드 재발급"]],
    ["가나병원", "접수 취소 수납 환불 약국", ["접수 취소", "수납 환불", "약국"]], ["", "보험사 대물 대인", ["보험사 대물", "대인"]], ["", "법률상담 서류발급 소송접수", ["법률상담", "서류발급", "소송접수"]], ["가나학교", "담임 선생님 교감 선생님 보건실", ["담임 선생님", "교감 선생님", "보건실"]], ["가나병원", "원무과 직원 의사 선생님 간호사1", ["원무과 직원", "의사 선생님", "간호사1"]],
    ["가나주민센터", "등본발급 전입신고", ["등본발급", "전입신고"]], ["가나회사", "녹음 면담 계약", ["녹음", "면담", "계약"]], ["가나시청", "복지사1 민원담당2", ["복지사1", "민원담당2"]], ["가나학교", "담임 보건실 상담실", ["담임", "보건실", "상담실"]], ["가나병원", "원무과직원1 원무과직원2 약사2", ["원무과직원1", "원무과직원2", "약사2"]], ["가나회사", "노무상담\n급여확인", ["노무상담", "급여확인"]]]) expect([text, await kept(place, text)]).toEqual([text, want]);
});

/* ---------- 시각 ---------- */
test("직접 적은 시각은 그대로 두고 나머지만 짐작함. 기다린 시간은 비울 수 있음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "11:00" }); await open(p);
  await add(p, "채혈실"); await add(p, "진료실"); await expect(times(p)).toHaveText(["09:00~09:10 짐작", "09:10~11:00 짐작"]); await expect(now(p)).toContainText("기다리거나 이동한 시간은 빼고");
  await show(p, 1); await now(p).locator("[data-splitstart]").fill("09:03"); await now(p).locator("[data-splitend]").fill("09:12"); await expect(now(p)).toContainText("09:03~09:12"); await expect(times(p).first()).not.toContainText("짐작");
  await show(p, 2); await now(p).locator("[data-splitstart]").fill("10:25"); await expect(times(p)).toHaveText(["09:03~09:12", "10:25~11:00 짐작"]);       // 채혈 뒤 기다린 시간은 어느 장면에도 들어가지 않음
  await save(p); expect((await alive(mock)).map(x => [x.start, x.end])).toEqual([["09:03", "09:12"], ["10:25", "11:00"]]);
});
test("장면끼리 겹치거나 끝나는 시각을 넘기거나 다른 기록과 겹치면 화면과 저장 전에 알림", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", date: "2026-03-11", start: "09:50", end: "10:20", client: "다른분", status: "ready" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p); await open(p); await add(p, "접수대"); await add(p, "진료실"); const warn = p.locator("[data-splitwarn]");
  await now(p).locator("[data-splitstart]").fill("09:20"); await now(p).locator("[data-splitend]").fill("09:55"); await expect(warn.nth(1)).toContainText("종료 시각(09:40)보다 늦게"); await expect(warn.nth(1)).toContainText("다른 기록과 시각이 겹칩니다");
  await show(p, 1); await now(p).locator("[data-splitend]").fill("09:30"); await expect(warn.nth(1)).toContainText("앞 장면과 시각이 겹칩니다");
  await p.locator("#done-edit").click(); expect(p.dialogs.join()).toContain("앞 장면과 시각이 겹칩니다");
});
test("장면이 많고 시간이 짧으면 시각을 지어내지 않고 비워 둠", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "09:17" }); await open(p);
  for (const k of ["접수대", "검사실", "채혈실", "진료실", "처치실", "원무과", "약국"]) await add(p, k);
  const spans = (await times(p).allTextContents()).map(x => x.match(/(\d\d:\d\d)~(\d\d:\d\d)/).slice(1));
  expect(spans[0][0]).toBe("09:00"); expect(spans[6][1]).toBe("09:17"); spans.forEach(([a, b], i) => { expect(a < b).toBe(true); if (i) expect(a).toBe(spans[i - 1][1]); });
  await p.locator("#t-end").fill("09:03"); await expect(times(p)).toHaveText(Array(7).fill("")); await expect(p.locator("[data-splitmiss]").first()).toContainText("시각");
});
test("현장에서 바로: 전체 시각을 몰라도 장면을 넣고 ‘지금’으로 시각을 남김", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "", to: "" }); await p.locator("#t-start").fill(""); await p.locator("#t-end").fill(""); await open(p); await add(p, "접수대");
  await now(p).locator('[data-splitnow="start"]').click(); await now(p).locator('[data-splitnow="end"]').click(); const a = await now(p).locator("[data-splitstart]").inputValue(); expect(a).toMatch(/^\d\d:\d\d$/);
  await expect(p.locator('[data-splitmiss]').first()).toContainText("시각");                       // 시작과 종료가 같으면 아직 빈 것으로 봄
  await now(p).locator("[data-splitend]").fill("23:59"); await text(p).fill("진료 접수"); await p.locator('input[name="place"]').fill("가나안과"); await p.locator("#home-btn").click(); await synced(p);
  expect((await alive(mock)).map(x => [x.place, x.start, x.end, x.content])).toEqual([["가나안과 접수대", a, "23:59", "진료 접수"]]);
});
test("자정을 넘긴 방문은 다음 날 기록까지 날짜가 맞음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나병원 응급실", from: "23:30", to: "00:40" }); await open(p);
  await add(p, "응급실"); await add(p, "원무과"); await now(p).locator("[data-splitstart]").fill("00:30"); await expect(times(p)).toHaveText(["23:30~00:30 (다음 날 종료) 짐작", "00:30~00:40 (다음 날) 짐작"]);
  await save(p); expect((await alive(mock)).map(x => [x.date, x.start, x.end, x.place])).toEqual([["2026-03-11", "23:30", "00:30", "가나병원 응급실"], ["2026-03-12", "00:30", "00:40", "가나병원 원무과"]]);
});

/* ---------- 장소 ---------- */
test("지난번 창구는 자동으로 넣지 않고 단추로 권하기만 함", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await p.evaluate(rec => { S.items.push({ rec: normalize(rec), base: null, dirty: false, theirs: null, conflicts: [] }); }, transRec({ id: "r-old-1", place: "가나안과의원 내시경실", status: "done" }));
  await start(p); await open(p); await add(p, "검사실"); await expect(place(p)).toHaveValue("가나안과의원 검사실"); await add(p, "내시경실"); await expect(place(p)).toHaveValue("가나안과의원 내시경실");
});
test("두 번째 병원의 창구는 두 번째 병원 이름으로 들어가고, 첫 병원으로 돌아갈 수 있음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { from: "09:00", to: "12:00" }); await open(p); await add(p, "진료실"); await add(p, "다른 기관"); await place(p).fill("다라종합병원");
  await expect(p.locator("#split-next")).toContainText("다라종합병원 안에서"); await add(p, "검사실"); await expect(place(p)).toHaveValue("다라종합병원 검사실"); await expect(now(p).locator("[data-splitarea]")).toHaveValue("의료통역");
  await add(p, "가나안과의원"); await add(p, "접수대"); await save(p);
  expect((await alive(mock)).map(x => x.place)).toEqual(["가나안과의원 진료실", "다라종합병원", "다라종합병원 검사실", "가나안과의원", "가나안과의원 접수대"]);
});
test("기관 종류와 부서 이름을 바로 가림", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  expect(await p.evaluate(() => ["가나교육관", "가나동 행정복지센터", "가나법률구조공단", "마바약국", "마바약국(1층)", "가나시청각교실", "가나시청 민원실", "가나시청 보건소", "가나피부과", "가나이비인후과", "가나정신과", "가나클리닉"].map(placeKind))).toEqual(["other", "office", "law", "pharm", "pharm", "other", "office", "hosp", "hosp", "hosp", "hosp", "hosp"]);
  expect(await p.evaluate(() => ["가나시청 사회복지과", "가나건강보험공단 다라지사 민원실", "가나건강보험공단 민원실", "가나병원 안과 2번 진료실", "가나은행"].map(orgOf))).toEqual(["가나시청", "가나건강보험공단 다라지사", "가나건강보험공단", "가나병원 안과", "가나은행"]);
  expect(await p.evaluate(() => ["한빛병원 2진료실", "한빛병원 혈액검사실", "한빛병원 301호 병실", "301호 병실", "한빛병원 안과진료실", "가나안과진료실", "한빛병원 물리 치료실", "진료실"].map(x => [splitBase(x), deskOf(x)]))).toEqual([["한빛병원", "2진료실"], ["한빛병원", "혈액검사실"], ["한빛병원", "301호 병실"], ["", "301호 병실"], ["한빛병원 안과", "진료실"], ["가나안과", "진료실"], ["한빛병원", "물리 치료실"], ["", "진료실"]]);
});
test("장소 이름에 부서까지 적었어도 겹쳐 붙지 않고, 40자를 넘으면 알림", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나시청 민원실" }); await open(p); await add(p, "민원실"); await expect(place(p)).toHaveValue("가나시청 민원실");
  await add(p, "창구·부서 직접 적기"); await place(p).pressSequentially("복지과"); await expect(place(p)).toHaveValue("가나시청 복지과");
  await place(p).fill("가나시청 " + "가".repeat(40)); await expect(now(p)).toContainText("장소가 40자를 넘습니다");
});
test("장소를 적지 않았으면 먼저 적으라고 함. 상담·입력 완료 기록에는 보이지 않음", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-done-1", client: "완료분", status: "done" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "" }); await open(p); await expect(p.locator("[data-splitadd]")).toHaveCount(0); await expect(p.locator("#split-body")).toContainText("장소를 먼저");
  const pc = await device("pc"); await join(pc, CODES.lee); await pc.locator('.tabs.status button', { hasText: "입력 완료" }).click();
  await pc.locator("[data-open]", { hasText: "완료분" }).click(); await pc.locator("#edit").click(); await expect(pc.locator("#split")).toBeHidden();
});

/* ---------- 결과·영역·공통 항목 ---------- */
test("장면마다 결과 미확정과 통역영역을 따로 정하고, 모르는 기관에는 앞의 영역을 옮겨 쓰지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나법률구조공단", from: "14:00", to: "15:30" }); await p.locator('[data-chip="area"][data-value="법률통역"]').click(); await open(p);
  await add(p, "가나법률구조공단"); await word(p, "소송대리 신청"); await now(p).locator("[data-splitpend]").check();
  await add(p, "다른 기관"); await place(p).fill("다라은행"); await text(p).fill("계좌 개설"); await res(p).fill("진행하지 못함."); await expect(now(p).locator("[data-splitmiss]")).toHaveText("비어 있음: 통역영역");
  await now(p).locator("[data-splitarea]").selectOption("일상생활통역"); await expect(now(p).locator("[data-splitmiss]")).toHaveText("다 적음"); await save(p);
  expect((await alive(mock)).map(x => [x.place, x.area, x.result, x.pendingResult, x.status])).toEqual([["가나법률구조공단", "법률통역", "", true, "ready"], ["다라은행", "일상생활통역", "진행하지 못함.", false, "ready"]]);
});
test("이미 적은 내용·결과는 첫 장면으로 옮기고, 아래의 같은 칸은 숨김. 장면을 다 지우면 다시 나옴", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p); const out = p.locator('textarea[name="content"]');
  await out.fill("백내장 상담"); await p.locator('textarea[name="result"]').fill("직접 적은 결과."); await p.locator('[data-person-input="deafNames"]').fill("홍길동"); await open(p);
  await add(p, "진료실"); await expect(text(p)).toHaveValue("백내장 상담"); await expect(res(p)).toHaveValue("직접 적은 결과."); await expect(out).toBeHidden(); await expect(p.locator("#area-chips")).toBeHidden(); await expect(p.locator("#solo-note")).toBeVisible();
  await now(p).locator("[data-splitdrop]").click(); expect(p.dialogs.join()).toContain("이 장면을 삭제할까요"); await expect(out).toBeVisible(); await expect(out).toHaveValue("백내장 상담");
  await add(p, "진료실"); await add(p, "원무과"); await word(p, "진료비 수납"); await word(p, "진료비를 수납함."); await save(p);
  expect((await alive(mock)).map(x => [x.content, x.result, x.deafNames])).toEqual([["백내장 상담", "직접 적은 결과.", "홍길동"], ["진료비 수납", "진료비를 수납함.", "홍길동"]]);
});
test("장면은 다 적었는데 공통 항목만 비었으면 그 이름을 알려 줌", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p); await p.locator('[data-chip="division"][data-value="출장"]').click(); await open(p);
  for (const k of ["접수대", "원무과"]) { await add(p, k); await text(p).fill("수납"); await res(p).fill("수납함."); }
  await expect(p.locator("#split-sum")).toHaveText("분류만 채우면 2건 모두 다 적은 것입니다."); await expect(p.locator("#state")).toContainText("남은 항목 1개: 분류");
  await res(p).fill(""); await expect(p.locator("#split-sum")).toContainText("2건 모두 ‘작성 중’"); await expect(p.locator("#state")).toContainText("2. 원무과(결과)");
});

/* ---------- 화면 ---------- */
test("장면은 하나만 펼쳐지고, 누른 단추가 밀리지 않으며, 연달아 두 번 눌러도 한 장면", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p); await expect(p.locator("#done-edit")).toHaveText("저장하고 목록으로"); await open(p); await add(p, "검사실");
  const next = p.locator('[data-part="진료실"]'); await next.evaluate(e => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(360); const at = await next.boundingBox(); await next.dblclick(); const then = await next.boundingBox();
  expect(Math.abs(at.y - then.y)).toBeLessThan(3); await expect(heads(p)).toHaveCount(2); await expect(p.locator(".split-edit:visible")).toHaveCount(1); await expect(now(p)).toContainText("2. 진료실");
  await add(p, "약국"); await expect(place(p)).toBeInViewport(); await expect(p.locator("#done-edit")).toHaveText("3건으로 나누고 저장"); await now(p).locator(".split-head").click(); await expect(now(p)).toHaveCount(0);
  await p.locator("#jump").click(); await expect(now(p)).toContainText("1. 검사실");
});
test("순서를 위로 옮기고, 전에 간 기관을 단추로 고름", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-1", place: "다라은행", content: "계좌 개설", status: "done", client: "다른분" })]);
  const p = await device("phone"); await join(p, CODES.lee); await start(p, { place: "가나법률구조공단" }); await open(p); await add(p, "가나법률구조공단"); await add(p, "다른 기관");
  await now(p).locator("[data-splitpick]", { hasText: "다라은행" }).click(); await expect(place(p)).toHaveValue("다라은행"); await now(p).locator("[data-splitup]").click(); await expect(p.locator("[data-splittitle]")).toHaveText(["다라은행", "가나법률구조공단"]);
});
test("PC에서 나눈 기록을 협회 화면에 채움, 휴대폰 320px에서 넘치지 않음", async ({ device, kbdeaf }) => {
  const pc = await device("pc"); await join(pc, CODES.lee);
  const st = await pc.locator(".layout.split").evaluate(e => { const c = getComputedStyle(e); return [c.marginTop, c.paddingLeft, c.borderTopWidth, c.backgroundColor]; }); expect(st).toEqual(["0px", "0px", "0px", "rgba(0, 0, 0, 0)"]);
  await start(pc); await open(pc); await add(pc, "진료실"); await word(pc, "안과 진료"); await word(pc, "경과를 지켜보기로 함."); await add(pc, "원무과"); await word(pc, "진료비 수납"); await word(pc, "진료비를 수납함."); await save(pc);
  const { fp, copied } = await openAndFill(pc, "가나안과의원 원무과"); expect(copied).toMatchObject({ place: "가나안과의원 원무과", content: "진료비 수납", result: "진료비를 수납함." });
  await expect(fp.locator('[name="trans_place"]')).toHaveValue("가나안과의원 원무과"); expect(kbdeaf.state.submits).toHaveLength(0);
  const s = await device({ width: 320, height: 700 }); await join(s, CODES.lee); await start(s, { place: "가나다라마바사아자차카타파하대학교부속병원" }); await open(s);
  for (const k of ["접수대", "진료실", "약국"]) { await add(s, k); const o = await overflowing(s); expect(o.bad).toEqual([]); expect(o.scroll).toBeLessThanOrEqual(o.vw); }
});

/* ---------- 떠나기·두 기기 ---------- */
test("물음에 취소하면 적은 것을 둔 채 남고, 뒤로 가기·홈·설정으로 떠나도 잃지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p); await open(p); await add(p, "진료실"); await text(p).fill("안과 진료"); await add(p, "원무과");
  await p.evaluate(() => { window.ok = window.confirm; window.confirm = () => false; }); await p.locator("#done-edit").click(); await expect(p.locator("#done-edit")).toHaveText("2건으로 나누고 저장");
  await p.locator("#home-btn").click(); await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); await show(p, 1); await expect(text(p)).toHaveValue("안과 진료");
  await p.evaluate(() => { window.confirm = window.ok; }); await p.locator("#settings-btn").click(); await synced(p); expect(await alive(mock)).toHaveLength(2);
  await p.locator("#home-btn").click(); await start(p, { from: "13:00", to: "14:00" }); await open(p); await add(p, "진료실"); await add(p, "원무과"); await p.goBack(); await expect(p.locator("#toast")).toContainText("2건으로 나눴습니다"); await synced(p); expect(await alive(mock)).toHaveLength(4);
});
test("적던 장면은 새로고침해도 남음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await start(p); await open(p); await add(p, "진료실"); await text(p).fill("안과 진료"); await now(p).locator("[data-splitend]").fill("09:25"); await add(p, "약국"); await place(p).fill("마바약국");
  await p.reload(); await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); await expect(p.locator("[data-splittitle]")).toHaveText(["진료실", "마바약국"]); await expect(times(p).first()).toContainText("09:00~09:25"); await expect(p.locator(".split-place").first()).toHaveText("가나안과의원 진료실 · 안과 진료");
});
const HOSP = over => transRec({ id: "r-visit-1", place: "가나안과의원", start: "09:00", end: "09:40", client: "홍길동", content: "", result: "", status: "draft", date: "2026-03-11", ...over });
async function openVisit(p) { await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); if (await p.locator("#edit").isVisible()) await p.locator("#edit").click(); if (await p.locator("#split").getAttribute("open") === null) await open(p); }
test("장면을 적는 동안 다른 기기에서 같은 기록을 고쳐도 적던 장면이 남고 알려 줌", async ({ device, mock }) => {
  await mock.seed([HOSP()]); const a = await device("phone"), b = await device("phone"); await join(a, CODES.lee); await join(b, CODES.lee); await synced(a); await synced(b);
  await openVisit(a); await add(a, "진료실"); await text(a).pressSequentially("백내장 수술 상담");
  await b.locator("[data-open]", { hasText: "홍길동" }).first().click(); await b.locator("#t-end").fill("10:00"); await b.locator("#home-btn").click(); await synced(b);
  await a.evaluate(() => syncNow()); await expect(a.locator("#t-end")).toHaveValue("10:00"); await expect(text(a)).toHaveValue("백내장 수술 상담"); await expect(a.locator("#split-body")).toContainText("다른 기기에서 이 기록이 바뀌었습니다");
});
test("인터넷 없이 두 기기에서 같은 방문을 나눠도 두 벌이 되지 않고, 장소를 다르게 적었으면 비교하게 함", async ({ device, mock }) => {
  await mock.seed([HOSP()]); const a = await device("phone"), b = await device("phone"); await join(a, CODES.lee); await join(b, CODES.lee); await synced(a); await synced(b); await mock.offline(true);
  for (const [p, desk] of [[a, "원무과"], [b, "접수대"]]) { await openVisit(p); await add(p, "진료실"); await add(p, desk); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); }
  await mock.offline(false); await a.reload(); await synced(a); await b.reload(); await expect(b.locator("#sync")).toContainText("비교 필요 1건"); expect((await alive(mock)).map(x => x.place)).toEqual(["가나안과의원 진료실", "가나안과의원 원무과"]);
});
test("인터넷 없이 나눈 기록을 다시 나눠도 새 장면이 버려지지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP()]); const p = await device("phone"); await join(p, CODES.lee); await synced(p); await mock.offline(true);
  await openVisit(p); await add(p, "진료실"); await add(p, "원무과"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible();
  await p.locator("[data-open]", { hasText: "진료실" }).first().click(); if (await p.locator("#split").getAttribute("open") === null) await open(p); await add(p, "진료실"); await add(p, "창구·부서 직접 적기"); await place(p).fill("가나안과의원 상담실"); await text(p).fill("수술 일정 상담"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible();
  await mock.offline(false); await p.reload(); await synced(p); expect((await alive(mock)).map(x => x.place).sort()).toEqual(["가나안과의원 상담실", "가나안과의원 원무과", "가나안과의원 진료실"]);
});
test("다른 기기에서 먼저 나눈 방문을 또 저장하려 하면 막고 알려 줌", async ({ device, mock }) => {
  await mock.seed([HOSP({ content: "접수 진료" })]); const a = await device("phone"), b = await device("phone"); await join(a, CODES.lee); await join(b, CODES.lee); await synced(a); await synced(b);
  for (const p of [a, b]) { await p.locator("[data-open]", { hasText: "홍길동" }).first().click(); await cutUp(p); await expect(heads(p)).toHaveCount(2); }
  await save(a); await b.evaluate(() => syncNow()); await expect(b.locator("#split-body")).toContainText("이 방문을 이미 2건으로 나눴습니다");
  await b.evaluate(() => { window.asked = []; window.confirm = t => { window.asked.push(t); return /취소할까요/.test(t); }; }); await b.locator("#done-edit").click(); expect((await b.evaluate(() => window.asked)).join()).toContain("같은 통역이 두 번 남습니다"); await expect(b.locator("#split")).toBeVisible();
  await b.locator("#split-clear").click(); await b.locator("#done-edit").click(); await synced(b); expect(await alive(mock)).toHaveLength(2);
});
test("다른 탭에서 먼저 나누면 이 탭에서 다시 나누지 않음", async ({ device, mock }) => {
  await mock.seed([HOSP()]); const a = await device("pc"); await join(a, CODES.lee); await synced(a); const b = await a.context().newPage(); b.on("dialog", d => d.accept()); await b.goto("/");
  await openVisit(b); await add(b, "진료실"); await add(b, "원무과"); await a.locator("[data-open]", { hasText: "홍길동" }).first().click(); await a.locator("#edit").click();
  await expect(a.locator("#done-edit")).toHaveText("2건으로 나누고 저장"); await save(a); await expect(b.locator("#done-edit")).toHaveText("저장하고 목록으로"); await save(b); expect(await alive(mock)).toHaveLength(2);
});
test("비교가 필요한 기록은 나누지 않고, 종류를 바꾸면 적던 장면이 지워진다고 알림", async ({ device, mock }) => {
  await mock.seed([HOSP()]); const p = await device("phone"); await join(p, CODES.lee); await openVisit(p); await add(p, "진료실"); await add(p, "원무과");
  expect(await p.evaluate(() => { const it = findItem("r-visit-1"); it.theirs = { ...it.rec, end: "09:50" }; it.conflicts = ["end"]; editSync(); const n = finishSplit(it, true), hidden = document.querySelector("#split").hidden; it.theirs = null; it.conflicts = []; editSync(); return [n, hidden]; })).toEqual([0, true]);
  await p.locator("#kind-change").click(); await p.locator('[data-kindto="counsel"]').click(); expect(p.dialogs.join()).toContain("적던 통역 장면 2개는 지워집니다"); expect(await p.evaluate(() => findItem("r-visit-1").split)).toBeNull();
});
test("예전 판에서 고르던 단계는 장면으로 옮겨짐", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  const v = await p.evaluate(() => readSplit({ on: ["진료", "수납·예약", "약국"], mins: { "진료": 25 }, say: { "수납·예약": ["진료비를 수납함."] }, place: { "진료": "가나안과의원 2번 진료실" }, pharm: "마바약국" }));
  expect(v.list.map(x => [x.part, x.place, x.pharm, x.res])).toEqual([[undefined, "가나안과의원 2번 진료실", false, ""], ["원무과", undefined, false, "진료비를 수납함."], [undefined, "마바약국", true, ""]]);
  expect(await p.evaluate(() => [readSplit(null), readSplit({ on: [] }), readSplit({ list: "x" }), readSplit({ list: [null] })])).toEqual([null, null, null, null]);
});
