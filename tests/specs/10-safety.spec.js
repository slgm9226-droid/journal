// 기록 지키기: 두 탭, 작성 중 원격 변경, 연결 해제 뒤 늦은 응답, 저장 실패, 등록 통지, 긴 내용, 다시 채우기, 서비스 워커
const fs = require("fs");
const path = require("path");
const { test, expect, CODES, BASE, join, synced, transRec, openAndFill, pasteFill } = require("../helpers");
const ROOT = path.resolve(__dirname, "..", "..");

const syncNow = p => p.evaluate(() => dispatchEvent(new Event("online")));
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem("ksl-journal-v3")));

test("두 탭에서 오프라인으로 적어도 서로 지우지 않음", async ({ device, mock }) => {
  const a = await device("phone");
  await join(a, CODES.lee);
  await synced(a);
  const b = await a.context().newPage();
  await b.goto("/");
  await synced(b);
  await mock.offline(true);
  await a.locator("#new").click();
  await b.locator("#new-counsel").click();
  await a.locator('input[name="client"]').fill("가탭씨");
  await b.locator('input[name="client"]').fill("나탭씨");
  await a.locator('input[name="place"]').fill("가장소");
  await a.locator("#done-edit").click();
  await b.locator("#done-edit").click();
  expect((await stored(a)).items.map(i => i.rec.client).sort()).toEqual(["가탭씨", "나탭씨"]);
  await expect(a.locator("[data-open]")).toHaveCount(2);
  await expect(b.locator("[data-open]")).toHaveCount(2);
  await mock.offline(false);
  await syncNow(a); await syncNow(b);
  await synced(a); await synced(b);
  expect((await mock.records()).map(r => r.client + r.place).sort()).toEqual(["가탭씨가장소", "나탭씨"]);
  // 한 탭에서 지우면 다른 탭에서도 사라지고 되살아나지 않음
  a.on("dialog", () => {});
  await a.locator("[data-open]", { hasText: "나탭씨" }).click();
  await a.locator("#del-edit").click();
  await synced(a);
  await expect(b.locator("[data-open]")).toHaveCount(1);
  await syncNow(b); await synced(b);
  expect((await stored(b)).items).toHaveLength(1);
});

// 서버에는 저장됐는데 답이 오다가 끊긴 상황. 되돌리는 함수를 돌려줍니다.
async function loseReply(p) {
  let lost = 0;
  await p.route("**/exec", async route => { await route.fetch(); lost++; await route.abort(); });
  return { lost: () => lost, stop: () => p.unrouteAll({ behavior: "wait" }) };     // 처리 중인 요청이 끝난 뒤에 뗌
}

for (const [name, button] of [["통역", "#new"], ["상담", "#new-counsel"], ["수어교육", "#new-edu"]])
  test("저장됐는데 답만 끊겨도 비교하라고 하지 않음: " + name, async ({ device, mock }) => {
    const p = await device("phone");
    await join(p, CODES.lee);
    await synced(p);
    const net = await loseReply(p);
    await p.locator(button).click();
    await p.locator('input[name="place"]').fill("가장소");
    await p.locator("#done-edit").click();
    await expect.poll(async () => (await mock.records()).length).toBe(1);
    await expect.poll(net.lost).toBeGreaterThan(0);
    await net.stop();
    await syncNow(p);
    await synced(p);
    expect((await mock.records()).map(r => r.place)).toEqual(["가장소"]);
  });

test("답이 끊긴 뒤 이어서 더 적어도 비교하라고 하지 않고 나중 내용이 남음", async ({ device, mock }) => {
  const p = await device("phone");
  await join(p, CODES.lee);
  await synced(p);
  const net = await loseReply(p);
  await p.locator("#new").click();
  await p.locator('input[name="place"]').fill("처음장소");
  await expect.poll(async () => (await mock.records()).map(r => r.place)).toEqual(["처음장소"]);
  await expect.poll(net.lost).toBeGreaterThan(0);
  await p.locator('input[name="place"]').fill("고친장소");
  await p.locator('input[name="client"]').fill("가의뢰");
  await net.stop();
  await syncNow(p);
  await synced(p);
  expect((await mock.records()).map(r => r.client + r.place)).toEqual(["가의뢰고친장소"]);
});

test("답이 끊긴 사이 다른 기기가 고친 칸은 그대로 비교하게 함", async ({ device, mock }) => {
  const p = await device("phone");
  await join(p, CODES.lee);
  await synced(p);
  const net = await loseReply(p);
  await p.locator("#new").click();
  await p.locator('input[name="place"]').fill("처음장소");
  await p.locator("#done-edit").click();
  await expect.poll(async () => (await mock.records()).length).toBe(1);
  await expect.poll(net.lost).toBeGreaterThan(0);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]").click();
  await pc.locator("#edit").click();
  await pc.locator('input[name="place"]').fill("피시장소");
  await pc.locator("#done-edit").click();
  await synced(pc);
  await p.locator("[data-open]").click();
  await p.locator('input[name="place"]').fill("폰장소");
  await p.locator("#done-edit").click();
  await net.stop();
  await syncNow(p);
  await expect(p.locator("#sync")).toHaveText("비교 필요 1건", { timeout: 15000 });
  expect((await mock.records()).map(r => r.place)).toEqual(["피시장소"]);
});

test("한 탭에서 연결을 해제하면 다른 탭도 기록을 비움", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-out-1", client: "비밀씨" })]);
  const a = await device("phone");
  await join(a, CODES.lee);
  const b = await a.context().newPage();
  await b.goto("/");
  await expect(b.locator("[data-open]")).toHaveCount(1);
  await a.locator("#settings-btn").click();
  await a.locator("#logout").click();
  await expect(b.locator("[data-open]")).toHaveCount(0);
  await expect(b.locator("#settings-btn")).toBeHidden();
  await syncNow(b);
  await b.waitForTimeout(300);
  expect((await stored(b)).items).toEqual([]);
});

test("연결 해제 뒤 늦게 도착한 응답은 버림", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-late-1", client: "늦은씨" })]);
  const p = await device("phone");
  await join(p, CODES.lee);
  await synced(p);
  let release; const gate = new Promise(r => { release = r; });
  let held = 0;
  await p.route(u => u.origin === BASE, async route => {
    if (route.request().method() !== "POST") return route.fallback();
    const res = await route.fetch(); held++; await gate; await route.fulfill({ response: res }).catch(() => {});
  });
  await syncNow(p);
  await expect.poll(() => held).toBe(1);
  await p.locator("#settings-btn").click();
  await p.locator("#logout").click();
  release();
  await p.waitForTimeout(500);
  const st = await stored(p);
  expect(st.items).toEqual([]);
  expect(st.settings).toMatchObject({ token: "", name: "" });
});

test("작성 중에 다른 기기에서 고치면 화면에 반영되고, 이어 적은 내용도 남음", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-live-1", client: "함께씨", place: "처음장소", content: "처음내용" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]").click();
  await pc.locator("#edit").click();
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("[data-open]").click();
  await phone.locator("#edit").click();
  await phone.locator('input[name="place"]').fill("새장소");
  await phone.locator("#done-edit").click();
  await synced(phone);
  await syncNow(pc);
  await expect(pc.locator('input[name="place"]')).toHaveValue("새장소");
  await pc.locator('textarea[name="content"]').fill("이어 적음");
  await pc.locator("#done-edit").click();
  await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ place: "새장소", content: "이어 적음" });
});

test("작성 중에 다른 기기에서 삭제: 고친 것이 없으면 알리고 목록으로, 고쳤으면 비교", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-del-1", client: "지움씨" }), transRec({ id: "r-del-2", client: "고침씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  const remove = async name => {
    await phone.locator("[data-open]", { hasText: name }).click();
    await phone.locator("#delete").click();
    await synced(phone);
  };
  await pc.locator("[data-open]", { hasText: "지움씨" }).click();
  await pc.locator("#edit").click();
  await remove("지움씨");
  await syncNow(pc);
  await expect(pc.locator("#toast")).toHaveText("다른 기기에서 삭제한 기록입니다.");
  await expect(pc.locator("#list-h")).toBeVisible();
  await pc.locator("[data-open]", { hasText: "고침씨" }).click();
  await pc.locator("#edit").click();
  await remove("고침씨");
  await pc.locator('input[name="place"]').fill("살려야함");
  await pc.locator("#done-edit").click();
  await expect(pc.locator("#sync")).toHaveText("비교 필요 1건", { timeout: 15000 });
  await pc.locator("[data-open]", { hasText: "고침씨" }).click();
  await pc.locator("#resolve").click();
  await synced(pc);
  expect((await mock.records()).find(r => r.id === "r-del-2")).toMatchObject({ status: "ready", place: "살려야함" });
});

test("삭제한 기기에서도 비교 필요 기록이 목록에 보이고 해결됨", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-dc-1", client: "양쪽씨" })]);
  const a = await device("phone");
  await join(a, CODES.lee);
  const b = await device("pc");
  await join(b, CODES.lee);
  await b.locator("[data-open]").click();
  await b.locator("#edit").click();
  await b.locator('input[name="place"]').fill("고친장소");
  await b.locator("#done-edit").click();
  await synced(b);
  await a.locator("[data-open]").click();
  await a.locator("#delete").click();
  await expect(a.locator("#sync")).toHaveText("비교 필요 1건", { timeout: 15000 });
  await a.locator("[data-open]", { hasText: "비교 필요" }).click();
  await expect(a.locator(".diff")).toContainText("삭제됨");
  await expect(a.locator(".diff .note")).toContainText("고친장소");        // 삭제하면 없어질 내용을 알림
  await a.locator('[name="status"][value="mine"]').check(); await a.locator("#resolve").click();     // 이 기기(삭제)를 고름
  await synced(a);
  await expect(a.locator("[data-open]")).toHaveCount(0);
  expect((await mock.records())[0].status).toBe("deleted");
});

test("보관 실패는 작성 화면에서도 계속 알림", async ({ device, mock }) => {
  const p = await device("phone");
  await join(p, CODES.lee);
  await synced(p);
  await mock.offline(true);
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await p.locator("#new").click();
  await p.locator('input[name="client"]').fill("못넣음씨");
  await expect(p.locator("#storage-warn")).toBeVisible();
  await p.locator("#done-edit").click();
  await expect(p.locator("#toast")).toContainText("저장하지 못했습니다");
  await p.locator("#copy-pending").click();
  expect(await p.evaluate(() => window.__copied)).toContain("못넣음씨");
});

test("복사한 뒤 고친 기록을 옛 내용으로 등록하면 ‘수정 반영 필요’", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-sig-1", client: "옛내용씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "옛내용씨");
  await pc.locator("#edit").click();
  await pc.locator('input[name="place"]').fill("바뀐장소");
  await pc.locator("#to-detail").click();
  await fp.locator("#btn-save").click();
  await expect(pc.locator("#detail-h .chip")).toHaveText("수정 반영 필요");
});

test("PC가 입력 완료, 휴대폰이 내용 수정 → 합치면 ‘수정 반영 필요’", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-mix-1", client: "겹침씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("[data-open]").click();
  await phone.locator("#edit").click();
  await phone.locator('input[name="place"]').fill("나중장소");
  await phone.locator("#done-edit").click();
  await synced(phone);
  await pc.locator("[data-open]").click();
  await pc.locator("#mark-done").click();
  await synced(pc);
  expect((await mock.records())[0]).toMatchObject({ status: "done", place: "나중장소", needsCorrection: true });
});

test("제출이 막히면 입력 완료로 바꾸지 않음", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-block-1", client: "막힘씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "막힘씨");
  await fp.route(/trans_save\.php/, route => route.abort("aborted"));      // 응답이 오지 않음
  await fp.locator("#btn-save").click();
  await pc.waitForTimeout(500);
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 대기");
});

test("같은 협회 화면에 다른 기록을 다시 채우면 앞 기록의 값이 남지 않음", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-re-1", client: "앞기록", program: "앞프로그램", result: "앞결과" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp, copied } = await openAndFill(pc, "앞기록");
  await expect(fp.locator('[name="program_nm"]')).toHaveValue("앞프로그램");
  await pasteFill(fp, JSON.stringify({ ...copied, id: "r-re-2", client: "뒷기록", program: "", result: "", area: "" }));
  await expect(fp.locator('[name="program_nm"]')).toHaveValue("");
  await expect(fp.locator('[name="trans_result"]')).toHaveValue("");
  await expect(fp.locator('[name="content_type"]:checked')).toHaveCount(0);
  await expect(fp.locator('[name="trans_place"]')).toHaveValue("구미병원");
  await expect(fp.locator("#ksl-fill")).toContainText("다른 기록을 먼저 채웠습니다");
});

test("4,000자가 넘는 기록도 잘리지 않고, 한도를 넘는 이어 붙이기는 막음", async ({ device, mock }) => {
  const edu = { kind: "edu", program: "긴강좌", client: "", division: "", request: "", targets: [], method: "", area: "" };
  await mock.seed([
    transRec({ id: "r-long-1", ...edu, status: "done", date: "2026-03-03", content: "가".repeat(3000) }),
    transRec({ id: "r-long-2", ...edu, date: "2026-03-10", content: "나".repeat(3000) }),
    transRec({ id: "r-long-3", client: "긴기록", content: "다".repeat(6000) })
  ]);
  const p = await device("phone");
  await join(p, CODES.lee);
  await p.reload();
  expect((await stored(p)).items.find(i => i.rec.id === "r-long-3").rec.content).toHaveLength(6000);
  await p.locator("[data-open]", { hasText: "긴강좌" }).click();
  await p.locator("#edit").click();
  await p.locator(".ref-box summary").click();
  await p.locator('[data-refcopy="content"]').first().click();
  await expect(p.locator("#toast")).toContainText("4000자를 넘어");
  await expect(p.locator('textarea[name="content"]')).toHaveValue("나".repeat(3000));
});

test("단추를 눌러도 초점이 남음 (키보드)", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-f-1" }), transRec({ id: "r-f-2", kind: "counsel", method: "수어", area: "의료상담" })]);
  const p = await device("pc");
  await join(p, CODES.lee);
  await p.locator('[data-kind="counsel"]').focus();
  await p.keyboard.press("Enter");
  await expect(p.locator('[data-kind="counsel"]')).toBeFocused();
  await p.locator("#new").click();
  await p.locator('[data-chip="area"][data-value="법률통역"]').focus();
  await p.keyboard.press("Enter");
  await expect(p.locator('[data-chip="area"][data-value="법률통역"]')).toBeFocused();
  await expect(p.locator('[data-chip="area"][data-value="법률통역"]')).toHaveAttribute("aria-pressed", "true");
});

test("서비스 워커: 서버가 오류를 주면 보관한 화면", async () => {
  const on = {};
  const cachedPage = { ok: true, tag: "보관" };
  const run = (status, cached) => new Promise(resolve => {
    const self = { registration: { scope: "https://x.test/j/" }, addEventListener: (k, f) => { on[k] = f; } };
    const caches = { open: async () => ({ match: async () => cached, put() {} }) };
    const fetch = async () => ({ ok: status < 400, status, tag: "서버", clone() { return this; } });
    new Function("self", "caches", "fetch", "location", fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"))(self, caches, fetch, { origin: "https://x.test" });
    on.fetch({ request: { method: "GET", mode: "navigate", url: "https://x.test/j/" }, respondWith: r => resolve(r) });
  });
  expect((await run(503, cachedPage)).tag).toBe("보관");
  expect((await run(200, cachedPage)).tag).toBe("서버");
  expect((await run(503, undefined)).status).toBe(503);
});
