// 15. 통역·상담의 종료가 시작보다 빠르거나 5시간이 넘으면 한 번 묻기 (막지는 않음)
const { test, expect, CODES, join, synced, transRec, openAndFill } = require("../helpers");
const asks = p => p.dialogs.filter(t => t.startsWith("시각이 맞나요?"));
const edit = async (device, mock, over, kind = "phone") => { await mock.seed([transRec({ client: "시각씨", ...over })]); const p = await device(kind); await join(p, CODES.lee); await p.locator("[data-open]").first().click(); await p.locator("#edit").click(); return p; };
/* 다음 창에서 ‘취소’를 누른 것으로 */
const cancelNext = p => p.evaluate(() => { const old = window.confirm; window.confirm = t => { window.__no = t; window.confirm = old; return false; }; });

test("종료가 더 빠르면 묻고, 확인하면 저장. 같은 시각은 다시 묻지 않음", async ({ device, mock }) => {
  const p = await edit(device, mock, {});
  await p.locator("#t-start").fill("17:00"); await p.locator("#t-end").fill("08:00"); await p.locator("#done-edit").click();
  await expect(p.locator("#list-h")).toBeVisible(); expect(asks(p)).toHaveLength(1); expect(asks(p)[0]).toContain("17:00 ~ 다음 날 08:00 · 총 15시간 (900분)");
  await synced(p); expect((await mock.records())[0]).toMatchObject({ start: "17:00", end: "08:00", status: "ready" });
  await p.reload(); await p.locator("[data-open]").first().click(); await p.locator("#edit").click(); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); expect(asks(p)).toHaveLength(1);
  await p.locator("[data-open]").first().click(); await p.locator("#edit").click(); await p.locator("#t-end").fill("07:00"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); expect(asks(p)).toHaveLength(2);
});

test("취소하면 종료 칸으로 돌아가 고칠 수 있음. 딱 5시간은 묻지 않음", async ({ device, mock }) => {
  const p = await edit(device, mock, { kind: "counsel", method: "수어", area: "의료상담", consultType: "취업", start: "09:00", end: "14:01" });
  await cancelNext(p); await p.locator("#done-edit").click();
  expect(await p.evaluate(() => window.__no)).toContain("총 5시간 1분 (301분)\n5시간이 넘습니다."); await expect(p.locator("#t-end")).toBeFocused();
  await p.locator("#t-end").fill("14:00"); await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); expect(asks(p)).toHaveLength(0);
});

test("수어교육은 5시간이 넘어도 묻지 않음", async ({ device, mock }) => {
  const p = await edit(device, mock, { kind: "edu", program: "종일반", client: "", start: "09:00", end: "17:00" });
  await p.locator("#done-edit").click(); await expect(p.locator("#list-h")).toBeVisible(); expect(p.dialogs).toHaveLength(0);
});

test("PC: 복사하기 전에 묻고, 취소하면 복사하지 않고 고치는 화면으로", async ({ device, mock }) => {
  await mock.seed([transRec({ client: "시각씨", start: "17:00", end: "08:00" })]); const p = await device("pc"); await join(p, CODES.lee); await p.locator("[data-open]").first().click();
  await cancelNext(p); await p.locator("#copy-open").click(); await expect(p.locator("#t-end")).toBeFocused();
  expect(await p.evaluate(() => window.__copied)).toBeFalsy(); expect(p.context().pages()).toHaveLength(1);
});

test("협회 화면의 채우기 창: 채운 시각과 그 화면에서 고친 시각을 물음", async ({ device, mock, kbdeaf }) => {
  await mock.seed([transRec({ client: "시각씨", start: "17:00", end: "08:00" })]); const p = await device("pc"); await join(p, CODES.lee);
  const { fp } = await openAndFill(p, "시각씨"), ask = fp.locator(".ksl-time"), F = n => fp.locator(`[name="${n}"]`); expect(asks(p)).toHaveLength(1);
  await expect(ask).toContainText("시각이 맞나요? 17:00 ~ 다음 날 08:00, 총 900분입니다.");
  await F("end_time_1").fill("18"); await expect(ask).toHaveText("");
  await F("end_time_1").fill("23"); await expect(ask).toContainText("총 360분입니다. 5시간이 넘습니다.");
  await F("end_time_1").fill("22"); await expect(ask).toHaveText("");                                     // 딱 5시간
  await F("end_time_1").fill("03"); await fp.locator("#btn-save").click(); await expect(p.locator("#detail-h .chip")).toHaveText("입력 완료"); expect(kbdeaf.state.submits).toHaveLength(1);      // 막지는 않음
  await synced(p); expect((await mock.records())[0]).toMatchObject({ start: "17:00", end: "03:00", status: "done" });
});
