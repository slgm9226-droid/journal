// 16. 처음 화면에서 주간업무일지에 한 줄씩 적기
const { test, expect, mock: _m, CODES, join, synced, transRec, overflowing } = require("../helpers");
const week = o => transRec({ kind: "week", start: "", end: "", place: "", client: "", content: "", result: "", division: "", request: "", targets: [], method: "", area: "", w7: "일요일 휴일", ...o });
const weeks = async mock => (await mock.records()).filter(r => r.kind === "week" && r.status !== "deleted");
const add = async (p, text) => { await p.locator("#line-text").fill(text); await p.locator("#line-add").click(); };

test("오늘 칸에 쌓이고, 일지는 하나만 생김. 같은 말은 두 번 넣지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  await expect(p.locator("#line-day option:checked")).toHaveText("오늘 03/11(수)");
  await p.locator("#line-add").click(); expect(await weeks(mock)).toHaveLength(0);
  await add(p, "직원회의"); await expect(p.locator("#toast")).toContainText("03/11(수) 칸에 적었습니다"); await expect(p.locator("#line-text")).toHaveValue("");
  await add(p, "공문  작성"); await add(p, "직원회의"); await expect(p.locator("#toast")).toHaveText("이미 적혀 있습니다.");
  await expect(p.locator(".week-now")).toContainText("직원회의 / 공문 작성");
  await synced(p); const w = await weeks(mock); expect(w).toHaveLength(1); expect(w[0]).toMatchObject({ date: "2026-03-09", w3: "직원회의\n공문 작성", w7: "일요일 휴일", status: "ready" });
  await p.locator("#line-open").click(); await expect(p.locator("#wd-w3")).toHaveValue("직원회의\n공문 작성"); await expect(p.locator("#wd-w3")).toBeFocused();
  expect(p.errors || []).toEqual([]);
});

test("깜빡한 날: 지난 주 날짜를 골라 적기, ‘일요일 휴일’만 있던 날은 한 일로 바뀜", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee);
  await p.locator("#line-day").selectOption("2026-03-06"); await add(p, "연차"); await expect(p.locator("#line-day")).toHaveValue("2026-03-06");
  await p.locator("#line-day").selectOption("2026-03-08"); await add(p, "행사 지원"); await synced(p);
  expect(await weeks(mock)).toEqual([expect.objectContaining({ date: "2026-03-02", w5: "연차", w7: "행사 지원" })]);
  await p.clock.setFixedTime(new Date("2026-03-12T09:00:00+09:00")); await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(p.locator("#line-day option:checked")).toHaveText("오늘 03/12(목)");      // 날이 바뀌면 오늘로
});

test("자주 쓴 문구 단추, 수어교육·기타프로그램 한꺼번에 넣기", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-old", date: "2026-03-02", w1: "직원회의", status: "done" }),
    transRec({ id: "r-e-1", kind: "edu", date: "2026-03-10", program: "수어 기초반", client: "" }), transRec({ id: "r-e-2", kind: "program", date: "2026-03-11", program: "영화 보기", etcType: "문화여가프로그램", client: "" })]);
  const p = await device("phone"); await join(p, CODES.lee);
  await p.locator("[data-line]", { hasText: "직원회의" }).click(); await expect(p.locator("[data-line]")).toHaveCount(0);
  await expect(p.locator("#line-classes")).toHaveText("이 주 수어교육·기타프로그램 2건 넣기"); await p.locator("#line-classes").click(); await expect(p.locator("#line-classes")).toHaveCount(0);
  await synced(p); expect((await weeks(mock)).find(r => r.date === "2026-03-09")).toMatchObject({ w2: "수어교육 - 수어 기초반", w3: "직원회의\n기타프로그램 - 영화 보기" });
});

test("입력 완료한 일지에 더 적으면 수정 반영 필요", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-done", date: "2026-03-09", w1: "회의", status: "done" })]);
  const p = await device("phone"); await join(p, CODES.lee); await add(p, "공문 작성");
  await expect(p.locator("#toast")).toContainText("협회 시스템에서도 고쳐"); await synced(p);
  expect((await weeks(mock))[0]).toMatchObject({ status: "done", needsCorrection: true, w1: "회의", w3: "공문 작성" });
});

test("두 기기: 따로 만든 일지는 하나로, 같은 칸에 덧붙인 줄은 모두 남김", async ({ device, mock }) => {
  const a = await device("phone"), b = await device("pc"); await join(a, CODES.lee); await join(b, CODES.lee);
  await a.context().setOffline(true); await add(a, "전화로 적음"); await add(b, "사무실에서 적음"); await synced(b);
  await a.context().setOffline(false); const sync = p => p.evaluate(() => syncNow());
  await sync(a); await expect.poll(async () => (await weeks(mock)).length, { timeout: 15000 }).toBe(1); await synced(a);
  const lines = async () => (await weeks(mock))[0].w3.split("\n").sort(); expect(await lines()).toEqual(["사무실에서 적음", "전화로 적음"]);
  await sync(b); await synced(b); await expect(b.locator(".week-now")).toContainText("전화로 적음");
  await a.context().setOffline(true); await add(a, "하나 더"); await add(b, "둘 더"); await synced(b); await a.context().setOffline(false); await sync(a); await synced(a);
  expect(await lines()).toEqual(["둘 더", "사무실에서 적음", "전화로 적음", "하나 더"]); await expect(a.locator("[data-open] .chip.warn")).toHaveCount(0);
});

test("예전에 겹쳐 만든 일지는 자동으로 지우거나 합치지 않음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-d1", date: "2026-03-09", w1: "가" }), week({ id: "r-w-d2", date: "2026-03-09", w1: "나" })]);
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); await add(p, "다"); await synced(p); expect(await weeks(mock)).toHaveLength(2);
});

test("일지를 지우거나 다른 주로 옮긴 뒤 다시 적으면 새 일지로 저장", async ({ device, mock }) => {
  const a = await device("phone"), b = await device("pc"); await join(a, CODES.lee); await join(b, CODES.lee);
  await add(a, "지울 말"); await synced(a); await a.locator("#line-open").click(); await a.locator("#del-edit").click(); await synced(a); expect(await weeks(mock)).toHaveLength(0);
  await add(b, "새로 적음"); await expect.poll(async () => (await weeks(mock)).map(r => r.w3), { timeout: 15000 }).toEqual(["새로 적음"]); await synced(b);
  await b.locator("#line-open").click(); await b.locator('[name="weekpick"]').fill("2026-02-23"); await b.locator("#done-edit").click(); await synced(b); await add(b, "또 새로"); await synced(b);
  expect((await weeks(mock)).map(r => [r.date, r.w3]).sort()).toEqual([["2026-02-23", "새로 적음"], ["2026-03-09", "또 새로"]]);
});

test("줄 합치기: 순서를 지키고, 있던 줄을 고쳤으면 비교하게 함", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); const f = (...x) => p.evaluate(x => addedLines(...x), x);
  expect(await f("기존", "기존\n검토\n보고", "기존\n보고\n발송")).toBe("기존\n검토\n보고\n발송");
  expect(await f("", "가\n나", "다")).toBe("다\n가\n나"); expect(await f("기존", "고침", "기존\n다")).toBe(""); expect(await f("일요일 휴일", "행사", "당직")).toBe("당직\n행사");
});

test("저장됐는데 답이 끊기고 앱을 다시 열어도, 지운 줄이 되살아나지 않음", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); let cut = true;
  await p.route("**/exec", async route => { const body = route.request().postData() || ""; if (cut && body.includes("회의")) { await route.fetch(); return route.abort(); } return cut ? route.abort() : route.continue(); });
  await add(p, "회의"); await expect.poll(async () => (await weeks(mock)).length, { timeout: 15000 }).toBe(1);
  await p.locator("#line-open").click(); await p.locator("#wd-w3").fill("공문"); await p.locator("#done-edit").click(); await p.goto("about:blank"); cut = false; await p.goto("/"); await synced(p);
  expect((await weeks(mock)).map(r => r.w3)).toEqual(["공문"]);
});

test("다른 탭에서 사용자가 바뀌면 적다 만 말을 비움", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); await p.locator("#line-text").fill("앞사람 말");
  const q = await p.context().newPage(); await q.goto("/"); q.on("dialog", d => d.accept().catch(() => {}));
  await q.evaluate(() => { const s = JSON.parse(localStorage.getItem(STORE_KEY)); s.settings.name = "박통역"; s.settings.token = s.settings.token + "x"; s.items = []; localStorage.setItem(STORE_KEY, JSON.stringify(s)); });
  await expect.poll(() => p.evaluate(() => [view.lineText, document.querySelector("#line-text")?.value || ""])).toEqual(["", ""]);
});

test("켜 둔 채 자정을 넘기면 날짜를 다시 확인, 가득 찬 칸이면 적던 말을 남김", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-full", date: "2026-03-09", w4: "회의실 " + "가".repeat(1995) })]);
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); await p.locator("#line-day").focus(); await p.locator("#line-day").selectOption("2026-03-10"); await expect(p.locator("#line-day")).toBeFocused();
  await expect(p.locator(".week-other")).toContainText("03/10(화) 칸에"); await p.clock.setFixedTime(new Date("2026-03-12T00:01:00+09:00"));
  await add(p, "회의"); await expect(p.locator("#toast")).toContainText("날짜가 바뀌었습니다"); await expect(p.locator("#line-day option:checked")).toHaveText("오늘 03/12(목)"); await expect(p.locator("#line-text")).toHaveValue("회의");
  await p.locator("#line-add").click(); await expect(p.locator("#toast")).toContainText("가득 차서"); await expect(p.locator("#line-text")).toHaveValue("회의");
  await p.locator("#line-day").selectOption("2026-03-10"); await p.locator("#line-today").click(); await expect(p.locator(".week-other")).toHaveCount(0);
});

test("이번 주 일지는 금요일 전까지 ‘작성 중’으로 보임", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-g", date: "2026-03-09", w1: "회의" })]); const chip = p => p.locator("[data-open] .chip");
  const a = await device("phone"); await join(a, CODES.lee); await expect(chip(a)).toHaveText("작성 중"); expect((await weeks(mock))[0].status).toBe("ready");
  const b = await device("phone", { now: "2026-03-13T09:00:00+09:00" }); await join(b, CODES.lee); await expect(chip(b)).toHaveText("입력 대기");
});

test("적는 중에 목록이 새로 그려져도 적던 칸과 글이 그대로", async ({ device, mock }) => {
  for (const k of ["phone", "pc"]) {
    await mock.reset(); const p = await device(k); await join(p, CODES.lee); await synced(p);
    await p.locator("#line-text").focus(); await p.keyboard.type("직원"); await p.evaluate(() => { window.__el = document.querySelector("#line-text"); });
    await mock.seed([transRec({ client: "새로온씨" })]); await p.evaluate(() => syncNow());
    await expect(p.locator("[data-open]", { hasText: "새로온씨" })).toHaveCount(1); await p.keyboard.type("회의");
    expect(await p.evaluate(() => window.__el === document.activeElement && window.__el.value)).toBe("직원회의");
    await p.keyboard.press("Enter"); await expect(p.locator(".week-now")).toContainText("직원회의"); await synced(p); expect(await weeks(mock)).toHaveLength(1);
    await p.locator("#line-text").fill("적다 만 말"); await p.locator('[data-filter="done"]').click(); await expect(p.locator("#line-text")).toHaveValue("적다 만 말");
    await p.locator('[data-filter="active"]').click(); await p.locator("[data-open]", { hasText: "새로온씨" }).click(); await expect(p.locator("#detail-h")).toContainText("새로온씨"); expect(p.errors || []).toEqual([]);
  }
});

test("다음 입력 대기: 주간업무일지는 그 주의 통역 다음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-n", date: "2026-03-09", w1: "회의" }), transRec({ id: "r-n-1", date: "2026-03-10", client: "먼저씨" }), transRec({ id: "r-n-2", date: "2026-03-11", client: "나중씨" })]);
  const p = await device("pc"); await join(p, CODES.lee); expect(await p.evaluate(() => [nextReady().rec.id, nextReady("r-n-1").rec.id])).toEqual(["r-n-1", "r-n-2"]);
});

test("좁은 화면에서도 넘치지 않음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-l", date: "2026-03-02", w1: "가나다라마바사아자차카타파하가나다라마바", w2: "긴말".repeat(9), status: "done" })]);
  for (const width of [320, 360, 412]) { const p = await device({ width, height: 800 }); await join(p, CODES.lee); await add(p, "띄어쓰기없는긴말".repeat(12)); expect((await overflowing(p)).bad).toEqual([]); }
});

test("비교가 필요한 일지: 어디서 열든 비교 화면, 적던 말은 남음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-c", date: "2026-03-09", w3: "회의" })]);
  const p = await device("phone"); await join(p, CODES.lee); await synced(p);
  await p.evaluate(() => { const it = findItem("r-w-c"); it.rec.w3 = "가"; it.dirty = true; it.theirs = { ...it.rec, w3: "나" }; it.conflicts = ["w3"]; render(false); });
  await p.locator("#line-open").click(); await expect(p.locator("#detail-h")).toHaveText("두 기기에서 고친 내용 비교"); await p.locator("#home-btn").click();
  await p.locator("#new-week").click(); await expect(p.locator("#detail-h")).toHaveText("두 기기에서 고친 내용 비교"); await p.locator("#home-btn").click();
  await add(p, "더 적음"); await expect(p.locator("#detail-h")).toHaveText("두 기기에서 고친 내용 비교"); await p.locator("#home-btn").click(); await expect(p.locator("#line-text")).toHaveValue("더 적음");
  expect(p.errors || []).toEqual([]);
});

test("삭제와 부딪히면 없어질 내용을 보여 주고, 남기는 쪽이 기본", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-x", date: "2026-03-09", w1: "회의" })]);
  const p = await device("phone"); await join(p, CODES.lee); await synced(p);
  await p.evaluate(() => { const it = findItem("r-w-x"); it.theirs = { ...it.rec, w3: "교육" }; it.rec = { ...it.rec, status: "deleted" }; it.dirty = true; it.conflicts = ["status"]; go("detail", "r-w-x"); });
  await expect(p.locator(".diff .note")).toContainText("수요일 기타 ‘교육’"); await expect(p.locator('[name="status"][value="theirs"]')).toBeChecked();
  await p.locator("#resolve").click(); await synced(p); expect((await weeks(mock))[0]).toMatchObject({ w1: "회의", w3: "교육" });
});

test("날짜를 고르는 중에 목록이 바뀌어도 고르던 칸이 그대로, 처음 화면 단추를 누르면 오늘로", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); await p.locator("#line-day").focus(); await p.evaluate(() => { window.__o = document.querySelector("#line-day option"); });
  await mock.seed([transRec({ client: "새로온씨" })]); await p.evaluate(() => syncNow()); await expect(p.locator("[data-open]", { hasText: "새로온씨" })).toHaveCount(1);
  expect(await p.evaluate(() => window.__o.isConnected && document.activeElement.id)).toBe("line-day");
  await p.locator("#line-day").selectOption("2026-03-06"); await p.locator("#line-text").fill("적는 중"); await p.locator("#home-btn").click(); await expect(p.locator("#line-day")).toHaveValue("2026-03-06");
  await p.locator("#line-text").fill(""); await p.locator("#home-btn").click(); await expect(p.locator("#line-day option:checked")).toHaveText("오늘 03/11(수)");
});

test("한글 조합 중에 Enter: 마지막 글자까지 한 번만 들어가고 칸이 비워짐", async ({ device, mock }) => {
  const p = await device("pc"); await join(p, CODES.lee); await synced(p); await p.locator("#line-text").focus();
  const c = await p.context().newCDPSession(p); await c.send("Input.insertText", { text: "직원회" }); await c.send("Input.imeSetComposition", { text: "의", selectionStart: 1, selectionEnd: 1 });
  await p.evaluate(() => document.querySelector("#week-line").requestSubmit()); await expect(p.locator("#line-text")).toHaveValue(""); await synced(p); expect((await weeks(mock)).map(r => r.w3)).toEqual(["직원회의"]);
});

test("수업 넣기: 이름이 비슷하거나 띄어쓰기가 겹친 수업, 이름 없는 초안", async ({ device, mock }) => {
  const e = (id, program, more = {}) => transRec({ id, kind: "edu", date: "2026-03-10", program, client: "", ...more });
  await mock.seed([week({ id: "r-w-s", date: "2026-03-09", w2: "수어교육 - 초급반" }), e("r-e-a", "초급반"), e("r-e-b", "초급"), e("r-e-c", "중급  수어반 "), e("r-e-d", "", { place: "", status: "draft" })]);
  const p = await device("phone"); await join(p, CODES.lee); await expect(p.locator("#line-classes")).toContainText("2건"); await p.locator("#line-classes").click(); await expect(p.locator("#line-classes")).toHaveCount(0);
  await expect(p.locator(".week-now")).toContainText("이번 주에 1일 적음"); await synced(p);
  const lines = (await weeks(mock))[0].w2.split("\n"); expect(lines[0]).toBe("수어교육 - 초급반"); expect(lines.slice(1).sort()).toEqual(["수어교육 - 중급 수어반", "수어교육 - 초급"]);
});

test("답이 끊긴 사이 지운 줄이 서버에 있고 다른 기기도 적었으면 합치지 않고 비교하게 함", async ({ device, mock }) => {
  const p = await device("phone"); await join(p, CODES.lee); await synced(p); let cut = true;
  await p.route("**/exec", async route => { if (cut && (route.request().postData() || "").includes("회의")) { await route.fetch(); return route.abort(); } return cut ? route.abort() : route.continue(); });
  await add(p, "회의"); await expect.poll(async () => (await weeks(mock)).length, { timeout: 15000 }).toBe(1);
  await p.locator("#line-open").click(); await p.locator("#wd-w3").fill("공문"); await p.locator("#home-btn").click();
  const b = await device("pc"); await join(b, CODES.lee); await synced(b); await add(b, "교육"); await synced(b);
  cut = false; await p.evaluate(() => syncNow()); await expect(p.locator("#sync")).toHaveText("비교 필요 1건", { timeout: 15000 });
  await p.locator("#line-open").click(); await expect(p.locator(".diff")).toHaveCount(1); await p.locator('[name="w3"][value="theirs"]').check(); await p.locator("#resolve").click(); await synced(p);
  expect((await weeks(mock)).map(r => r.w3)).toEqual(["회의\n교육"]);
});

test("다른 탭에 남은 옛 전송 기록으로 서버의 새 내용을 덮어쓰지 않음", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-o", date: "2026-03-09", w1: "Y" })]); const p = await device("phone"); await join(p, CODES.lee); await synced(p);
  const n = await p.evaluate(() => { const it = findItem("r-w-o"); it.sent = [{ ...it.rec, rev: "옛판" }]; it.base = { ...it.base, w1: "Z" }; it.rec = { ...it.rec, w1: "W" }; return [pastOf(it).length, mergeItem(it, { ...it.base, w1: "Y" }).conflicts]; });
  expect(n).toEqual([0, ["w1"]]);
});

test("일지를 지운 뒤 두 기기에서 각각 다시 적어도 하나로 모임", async ({ device, mock }) => {
  const a = await device("phone"), b = await device("pc"); await join(a, CODES.lee); await join(b, CODES.lee);
  await add(a, "지울 말"); await synced(a); await a.locator("#line-open").click(); await a.locator("#del-edit").click(); await synced(a); await b.evaluate(() => syncNow()); await synced(b);
  await a.context().setOffline(true); await b.context().setOffline(true); await add(a, "가"); await add(b, "나");
  await a.context().setOffline(false); await a.evaluate(() => syncNow()); await synced(a); await b.context().setOffline(false); await b.evaluate(() => syncNow()); await synced(b);
  expect((await weeks(mock)).map(r => r.w3.split("\n").sort())).toEqual([["가", "나"]]);
});

test("켜 둔 채 금요일이 되면 입력 대기로 바뀌어 보임", async ({ device, mock }) => {
  await mock.seed([week({ id: "r-w-f", date: "2026-03-09", w1: "회의" })]); const p = await device("pc"); await join(p, CODES.lee); await synced(p); await expect(p.locator("[data-open] .chip")).toHaveText("작성 중");
  await p.clock.setFixedTime(new Date("2026-03-13T00:01:00+09:00")); await p.evaluate(() => syncNow()); await expect(p.locator("[data-open] .chip")).toHaveText("입력 대기");
});
