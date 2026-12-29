// 데이터 지키기: 선택 삭제(10), 오프라인 저장, 두 기기 충돌, 옛 기록 받아 주기, fill.js와 FILLER 일치
const fs = require("fs");
const path = require("path");
const { test, expect, CODES, join, synced, transRec } = require("../helpers");
const { tokenFor } = require("../gas-mock/gas");

const ROOT = path.resolve(__dirname, "..", "..");

test("입력 완료 기록 선택 삭제 (내 기록만, 앱에서만)", async ({ device, mock }) => {
  await mock.seed([
    transRec({ id: "r-b-1", status: "done", client: "하나씨" }),
    transRec({ id: "r-b-2", status: "done", client: "둘씨", kind: "edu", program: "둘강좌" }),
    transRec({ id: "r-b-3", status: "done", client: "셋씨" }),
    transRec({ id: "r-b-4", status: "ready", client: "대기씨" })
  ]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator('[data-filter="done"]').click();
  await expect(phone.locator("[data-open]")).toHaveCount(3);
  await phone.locator("#bulk-start").click();
  await expect(phone.locator("#bulk-del")).toBeDisabled();
  await phone.locator('[data-pick="r-b-1"]').check();
  await phone.locator("[data-open]", { hasText: "둘강좌" }).click();      // 기록을 눌러도 선택됨
  await expect(phone.locator("#bulk-del")).toHaveText("선택한 2건 삭제");
  await phone.locator("#bulk-del").click();
  expect(phone.dialogs.at(-1)).toContain("기록 2건을 앱에서 삭제할까요?");
  expect(phone.dialogs.at(-1)).toContain("지난 기록 참고");
  await expect(phone.locator("[data-open]")).toHaveCount(1);
  await synced(phone);
  const st = Object.fromEntries((await mock.records()).map(r => [r.id, r.status]));
  expect(st).toEqual({ "r-b-1": "deleted", "r-b-2": "deleted", "r-b-3": "done", "r-b-4": "ready" });
});

test("오프라인에서 기록 → 연결되면 자동 저장", async ({ device, mock }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await mock.offline(true);
  await phone.locator("#new-counsel").click();
  await phone.locator('input[name="client"]').fill("산속씨");
  await phone.locator("#done-edit").click();
  await expect(phone.locator("#sync")).toContainText("보낼 기록 1건", { timeout: 15000 });
  expect(await mock.records()).toHaveLength(0);
  await phone.reload();                                 // 앱을 껐다 켜도 남아 있음
  await expect(phone.locator("[data-open]", { hasText: "산속씨" })).toBeVisible();
  await mock.offline(false);
  await phone.evaluate(() => dispatchEvent(new Event("online")));
  await synced(phone);
  expect((await mock.records())[0]).toMatchObject({ client: "산속씨", kind: "counsel", status: "draft" });
});

test("두 기기에서 다른 칸을 고치면 자동으로 합침", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-m-1", client: "합침씨", place: "처음장소", content: "처음내용" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("[data-open]").click();
  await phone.locator("#edit").click();
  await phone.locator('input[name="place"]').fill("휴대폰장소");
  await phone.locator("#done-edit").click();
  await synced(phone);
  await pc.locator("[data-open]").click();
  await pc.locator("#edit").click();
  await pc.locator('textarea[name="content"]').fill("PC내용");
  await pc.locator("#done-edit").click();
  await synced(pc);
  await expect(pc.locator(".chip.warn")).toHaveCount(0);
  const rec = (await mock.records())[0];
  expect(rec).toMatchObject({ place: "휴대폰장소", content: "PC내용" });
});

test("두 기기에서 같은 칸을 다르게 고치면 비교 화면", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-c-1", client: "충돌씨", place: "처음장소" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("[data-open]").click();
  await phone.locator("#edit").click();
  await phone.locator('input[name="place"]').fill("휴대폰장소");
  await phone.locator("#done-edit").click();
  await synced(phone);
  await pc.locator("[data-open]").click();
  await pc.locator("#edit").click();
  await pc.locator('input[name="place"]').fill("PC장소");
  await pc.locator("#done-edit").click();
  await expect(pc.locator("#sync")).toHaveText("비교 필요 1건", { timeout: 15000 });
  await expect(pc.locator("[data-open]")).toContainText("비교 필요");
  await pc.locator("[data-open]").click();
  await expect(pc.locator("#detail-h")).toHaveText("두 기기에서 고친 내용 비교");
  await expect(pc.locator(".diff")).toHaveCount(1);
  await expect(pc.locator(".diff")).toContainText("휴대폰장소");
  await pc.locator('.diff input[value="theirs"]').check();
  await pc.locator("#resolve").click();
  await synced(pc);
  expect((await mock.records())[0].place).toBe("휴대폰장소");
});

test("옛 형식으로 저장된 기록도 열림 (normalize)", async ({ device }) => {
  const phone = await device("phone");
  await phone.goto("/");
  await phone.evaluate(token => {
    // 종류(kind)·요일 칸 등이 생기기 전의 기록 모양
    const old = { id: "r-old-format-1", owner: "이통역", status: "ready", interpreter: "이통역", date: "2025-12-01", start: "09:00", end: "10:00", place: "옛장소",
      division: "출장", request: "문자", targets: ["농인", "없는값"], method: "수어,음성통역", area: "사라진영역", client: "옛기록씨", content: "옛 내용", result: "끝",
      pendingResult: false, deafNames: "", hearingNames: "", needsCorrection: false, created: "2025-12-01T00:00:00Z", updated: "2025-12-01T00:00:00Z", rev: "" };
    localStorage.setItem("ksl-journal-v3", JSON.stringify({ settings: { token, name: "이통역", role: "interpreter" }, items: [{ rec: old, base: null, dirty: true }], lastSync: "" }));
  }, tokenFor(CODES.lee));
  await phone.reload();
  const item = phone.locator("[data-open]", { hasText: "옛기록씨" });
  await expect(item).toContainText("통역");
  await expect(item.locator(".chip")).toHaveText("작성 중 1");     // 입력 대기였지만 영역이 비어 작성 중으로
  await item.click();                                    // 작성 중이라 휴대폰에서는 바로 작성 화면
  await expect(phone.locator(".kind-tag")).toHaveText("통역 기록");
  await expect(phone.locator('input[name="client"]')).toHaveValue("옛기록씨");
  await expect(phone.locator('[data-chip="targets"][aria-pressed="true"]')).toHaveText(["농인"]);
  await expect(phone.locator("#state")).toContainText("통역영역");
  expect(phone.errors || []).toEqual([]);
});

test("상태 다시 판단: 입력 완료는 그대로, 바뀐 것 없는 기록은 서버로 다시 보내지 않음", async ({ device, mock }) => {
  await mock.seed([
    transRec({ id: "r-st-1", status: "ready", area: "사라진영역", client: "영역빠짐" }),     // 입력 대기로 저장됐지만 영역이 빔
    transRec({ id: "r-st-2", status: "draft", client: "다채움" }),                          // 작성 중으로 저장됐지만 다 채워짐
    transRec({ id: "r-st-3", status: "done", area: "사라진영역", client: "완료건" })        // 입력 완료는 건드리지 않음
  ]);
  const before = await mock.state();
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await synced(phone);
  await expect(phone.locator("[data-open]", { hasText: "영역빠짐" }).locator(".chip")).toHaveText("작성 중 1");
  await expect(phone.locator("[data-open]", { hasText: "다채움" }).locator(".chip")).toHaveText("입력 대기");
  await phone.locator('[data-filter="done"]').click();
  await expect(phone.locator("[data-open]", { hasText: "완료건" }).locator(".chip")).toHaveText("입력 완료");
  expect(await phone.evaluate(() => JSON.parse(localStorage.getItem("ksl-journal-v3")).items.filter(i => i.dirty).length)).toBe(0);
  await phone.reload();
  await synced(phone);
  const after = await mock.state();
  expect(after.history).toBe(before.history);                                    // 서버에 새로 쓴 것 없음
  expect(after.records.map(r => [r.id, r.status, r.rev])).toEqual(before.records.map(r => [r.id, r.status, r.rev]));
});

test("채우기 스크립트는 fill.js 한 곳에만 있음", async ({ device }) => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const fill = fs.readFileSync(path.join(ROOT, "fill.js"), "utf8");
  expect(html).not.toContain("function FILLER");
  expect(() => new Function(fill)).not.toThrow();          // 문법 오류 없음
  // 설정의 즐겨찾기가 fill.js를 불러옴
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("#settings-btn").click();
  const href = await pc.locator("#bm").getAttribute("href");
  expect(href).toMatch(/^javascript:/);
  expect(href).toContain("http://localhost:4173/fill.js?v=");
});

test("sw.js 캐시 이름과 아이콘 번호", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const man = fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8");
  expect(sw).toMatch(/const CACHE = "ksl-journal-v\d+-\d+"/);
  const v = new Set([...(sw + html + man).matchAll(/icon-(?:192|512)\.png\?v=(\d+)/g)].map(x => x[1]));
  expect([...v], "아이콘 ?v= 번호가 파일마다 같아야 함").toHaveLength(1);
});
