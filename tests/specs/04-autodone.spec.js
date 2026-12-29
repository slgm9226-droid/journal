// 6. 자동 완료: 협회 화면에서 사용자가 직접 ‘등록’을 누르면 앱이 그 기록을 입력 완료로 바꿈
const { test, expect, CODES, join, synced, transRec, openAndFill } = require("../helpers");

test("통역: 등록을 누르면 입력 완료, 다음 기록으로 · 되돌리기", async ({ device, mock, kbdeaf }) => {
  await mock.seed([
    transRec({ id: "r-a-1", client: "첫째씨", date: "2026-03-09" }),
    transRec({ id: "r-a-2", client: "둘째씨", date: "2026-03-10" })
  ]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "첫째씨");
  expect(kbdeaf.state.submits).toHaveLength(0);
  await fp.locator("#btn-save").click();               // 사용자가 직접 누름 (F.submit 경로)
  await fp.waitForURL(/trans_save\.php/);
  expect(kbdeaf.state.submits).toHaveLength(1);
  await expect(pc.locator(".okbox")).toContainText("협회 시스템에 등록되어 입력 완료로 표시했습니다");
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 완료");
  await synced(pc);
  expect((await mock.records()).find(r => r.id === "r-a-1").status).toBe("done");

  await pc.locator("#undo-auto").click();
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 대기");
  await synced(pc);
  expect((await mock.records()).find(r => r.id === "r-a-1").status).toBe("ready");
});

test("다음 입력 대기 기록 단추", async ({ device, mock }) => {
  await mock.seed([
    transRec({ id: "r-n-1", client: "첫째씨", date: "2026-03-09" }),
    transRec({ id: "r-n-2", client: "둘째씨", date: "2026-03-10" })
  ]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "첫째씨");
  await fp.locator("#btn-save").click();
  await expect(pc.locator("#go-next")).toBeVisible();
  await pc.locator("#go-next").click();
  await expect(pc.locator("#detail-h")).toContainText("둘째씨");
});

test("수어교육: submit 단추로 등록해도 입력 완료", async ({ device, mock, kbdeaf }) => {
  await mock.seed([transRec({ id: "r-e-1", kind: "edu", program: "초급 수어반", place: "센터", start: "14:00", end: "16:00", content: "지문자", client: "", division: "", request: "", targets: [], method: "", area: "" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "초급 수어반");
  await fp.locator("#btn-save").click();               // type=submit 경로
  await fp.waitForURL(/edu_save\.php/);
  expect(kbdeaf.state.submits).toHaveLength(1);
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 완료");
  await synced(pc);
  expect((await mock.records())[0].status).toBe("done");
});

test("다른 출처의 메시지는 무시", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-x-1", client: "보안씨" })]);
  const pc = await device("pc");
  await join(pc, CODES.lee);
  await pc.locator("[data-open]").first().click();
  await pc.evaluate(() => window.postMessage({ k: "ksl-registered", id: "r-x-1", kind: "trans" }, "*"));
  await pc.waitForTimeout(300);
  await expect(pc.locator("#detail-h .chip")).toHaveText("입력 대기");
});
