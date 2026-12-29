// 5·9·11·13. 종류 바꾸기, 시간 겹침, 작성 중 삭제, 참석자 이름
const { test, expect, CODES, join, synced, transRec, openAndFill } = require("../helpers");

test("종류 바꾸기: 통역 → 상담 (적은 내용은 옮겨지고 맞지 않는 선택은 비움)", async ({ device, mock }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  await phone.locator('input[name="place"]').fill("구미병원");
  await phone.locator('textarea[name="content"]').fill("취업 면접 준비");
  await phone.locator('[data-chip="area"][data-value="취업알선통역"]').click();
  await phone.locator('[data-chip="division"][data-value="전화"]').click();
  await phone.locator("#kind-change").click();
  await phone.locator('[data-kindto="counsel"]').click();
  expect(phone.dialogs.at(-1)).toContain("통역 기록을 상담 기록으로 바꿀까요?");
  await expect(phone.locator(".kind-tag")).toHaveText("상담 기록");
  await expect(phone.locator('input[name="place"]')).toHaveValue("구미병원");
  await expect(phone.locator('textarea[name="content"]')).toHaveValue("취업 면접 준비");
  await expect(phone.locator('[data-chip="division"][data-value="전화"]')).toHaveAttribute("aria-pressed", "true");
  await expect(phone.locator('[data-chip="method"][data-value="수어"]')).toHaveAttribute("aria-pressed", "true");  // 상담 기본 방법
  await expect(phone.locator('[data-chip="area"][aria-pressed="true"]')).toHaveCount(0);                            // 취업알선통역은 상담에 없음
  await expect(phone.locator('[data-chip="consultType"]')).toHaveCount(3);
  await phone.locator("#done-edit").click();
  await synced(phone);
  expect((await mock.records())[0]).toMatchObject({ kind: "counsel", method: "수어", area: "", place: "구미병원" });
});

test("종류 바꾸기: 입력 완료 기록은 협회에서 지우라는 안내 후 입력 대기로", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-done-1", status: "done", client: "완료씨" })]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator('[data-filter="done"]').click();
  await phone.locator("[data-open]", { hasText: "완료씨" }).click();
  await phone.locator("#edit").click();
  await phone.locator("#kind-change").click();
  await phone.locator('[data-kindto="counsel"]').click();
  expect(phone.dialogs.at(-1)).toContain("이미 협회 시스템에 '입력 완료'로 표시되어 있습니다");
  await phone.locator("#done-edit").click();
  await synced(phone);
  const rec = (await mock.records())[0];
  expect(rec.kind).toBe("counsel");
  expect(rec.status).not.toBe("done");
  expect(rec.needsCorrection).toBe(false);
});

test("시간 겹침 경고 (저장은 막지 않음)", async ({ device, mock }) => {
  await mock.seed([
    transRec({ id: "r-ov-1", date: "2026-03-11", start: "10:00", end: "11:00", client: "먼저씨" }),
    transRec({ id: "r-ov-2", date: "2026-03-11", start: "10:00", end: "11:00", client: "남의기록", owner: "박수어", interpreter: "박수어" }),
    transRec({ id: "r-ov-3", date: "2026-03-10", start: "23:00", end: "01:00", client: "밤샘씨" })   // 전날 밤 → 오늘 새벽
  ]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  await phone.locator("#t-start").fill("10:30");
  await phone.locator("#t-end").fill("12:00");
  await expect(phone.locator("#overlap")).toBeVisible();
  await expect(phone.locator("#overlap")).toContainText("시간이 겹칩니다");
  await expect(phone.locator("#overlap")).toContainText("먼저씨");
  await expect(phone.locator("#overlap")).not.toContainText("남의기록");
  await phone.locator("#t-start").fill("00:30");
  await phone.locator("#t-end").fill("02:00");
  await expect(phone.locator("#overlap")).toContainText("밤샘씨");
  await phone.locator("#t-start").fill("13:00");
  await phone.locator("#t-end").fill("14:00");
  await expect(phone.locator("#overlap")).toBeHidden();
  await phone.locator("#t-start").fill("10:30");
  await phone.locator('input[name="client"]').fill("겹침씨");
  await phone.locator("#done-edit").click();
  await expect(phone.locator("[data-open]", { hasText: "겹침씨" })).toContainText("시간 겹침");
  await synced(phone);
  expect((await mock.records()).some(r => r.client === "겹침씨")).toBe(true);
});

test("작성 중 기록 삭제 · 빈 기록은 묻지 않고 버림", async ({ device, mock }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  // 아무것도 안 적고 삭제 → 묻지 않음
  await phone.locator("#new").click();
  await phone.locator("#del-edit").click();
  expect(phone.dialogs).toHaveLength(0);
  await expect(phone.locator(".empty")).toContainText("아직 기록이 없습니다");
  // 적다가 삭제
  await phone.locator("#new-counsel").click();
  await phone.locator('input[name="client"]').fill("지울사람");
  await phone.waitForTimeout(2000);     // 자동 저장(1.5초)까지 기다림
  await synced(phone);
  expect((await mock.records())[0].status).toBe("draft");
  await phone.locator("#del-edit").click();
  expect(phone.dialogs.at(-1)).toContain("지울사람 기록을 삭제할까요?");
  await expect(phone.locator("#toast")).toHaveText("삭제했습니다.");
  await expect(phone.locator("[data-open]")).toHaveCount(0);
  await synced(phone);
  expect((await mock.records())[0].status).toBe("deleted");
});

test("참석자 이름 추가·빼기와 PC 화면의 선택 단추", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-old-p", deafNames: "전에온분", client: "옛날씨", updated: "2026-03-01T00:00:00.000Z" })]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  const deafInput = phone.locator('[data-person-input="deafNames"]');
  await deafInput.fill("김농인");
  await phone.locator('[data-person-add="deafNames"]').click();
  await deafInput.fill("이농인");
  await deafInput.press("Enter");
  await phone.locator('[data-person-pick="deafNames"][data-value="전에온분"]').click();
  await expect(phone.locator('[data-person-rm="deafNames"]')).toHaveCount(3);
  await phone.locator('[data-person-rm="deafNames"][data-value="이농인"]').click();
  await expect(phone.locator('[data-person-rm="deafNames"]')).toHaveText(["김농인 ×", "전에온분 ×"]);
  await phone.locator('[data-person-input="hearingNames"]').fill("박청인");
  await phone.locator('[data-person-add="hearingNames"]').click();
  // 나머지 필수 항목
  await phone.locator("#t-start").fill("13:00"); await phone.locator("#t-end").fill("14:00");
  await phone.locator('input[name="place"]').fill("센터");
  await expect(phone.locator("#edit-form, form").first()).toContainText("협회 실적의 농인·청인 수는");
  await phone.locator('input[name="client"]').fill("참석씨");
  await phone.locator('[data-chip="division"][data-value="내방"]').click();
  await phone.locator('[data-chip="request"][data-value="전화"]').click();
  await phone.locator('textarea[name="content"]').fill("민원 상담 통역");
  await phone.locator('[data-chip="area"][data-value="일상생활통역"]').click();
  await phone.locator('textarea[name="result"]').fill("완료");
  await phone.locator("#done-edit").click();
  await synced(phone);
  expect((await mock.records()).find(r => r.client === "참석씨")).toMatchObject({ deafNames: "김농인, 전에온분", hearingNames: "박청인" });

  const pc = await device("pc");
  await join(pc, CODES.lee);
  const { fp } = await openAndFill(pc, "참석씨");
  await expect(fp.locator("#ksl-fill")).toContainText("참석인원(농인) 선택");
  await expect(fp.locator('.ksl-person[data-kind="deaf"]')).toHaveText(["김농인", "전에온분"]);
  await fp.locator('.ksl-person[data-kind="deaf"]', { hasText: "김농인" }).click();
  await fp.locator('.ksl-person[data-kind="hearing"]', { hasText: "박청인" }).click();
  const pops = await fp.evaluate(() => window.__popups);
  expect(pops[0]).toContain("pop_deaf_list.php?mode=sel_name&idx=0");
  expect(decodeURIComponent(pops[0])).toContain("search=김농인");
  expect(pops[1]).toContain("pop_target_list.php");
});
