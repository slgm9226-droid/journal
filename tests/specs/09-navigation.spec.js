// 뒤로 가기, 도움말에서 돌아오기, 추가하지 않은 참석자, 설정 바로 저장, 빈 항목 모으기
const { test, expect, CODES, join, synced, transRec } = require("../helpers");

test("뒤로 가기: 작성·상세에서 목록으로, 기록은 그대로", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-nav-1", status: "ready", client: "뒤로씨" })]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await synced(phone);
  for (let i = 0; i < 2; i++) {                                  // 되풀이해도 앱을 벗어나지 않음
    await phone.locator("[data-open]", { hasText: "뒤로씨" }).click();
    await expect(phone.locator("#detail-h")).toBeVisible();
    await phone.goBack();
    await expect(phone.locator("#list-h")).toBeVisible();
  }
  await phone.locator("#new").click();
  await phone.locator('input[name="client"]').fill("작성씨");
  await phone.goBack();
  await expect(phone.locator("[data-open]", { hasText: "작성씨" })).toBeVisible();
  // 아무것도 적지 않은 새 기록은 남지 않음
  await phone.locator("#new").click();
  await phone.goBack();
  await expect(phone.locator("ul.list > li")).toHaveCount(2);
  // 단추로 목록에 간 뒤 바로 다른 기록을 열어도 뒤로 가기가 맞음
  await phone.locator("[data-open]", { hasText: "뒤로씨" }).click();
  await phone.locator("#back").click();
  await phone.locator("[data-open]", { hasText: "뒤로씨" }).click();
  await expect(phone.locator("#detail-h")).toBeVisible();
  await phone.goBack();
  await expect(phone.locator("#list-h")).toBeVisible();
});

test("도움말을 보고 돌아오면 쓰던 기록 (단추·뒤로 가기)", async ({ device }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await synced(phone);
  await phone.locator("#new").click();
  await phone.locator('input[name="client"]').fill("도움씨");
  await phone.locator("#help-btn").click();
  await phone.locator("#help-back").click();
  await expect(phone.locator('input[name="client"]')).toHaveValue("도움씨");
  await phone.locator("#help-btn").click();
  await expect(phone.locator("#help-back")).toBeVisible();
  await phone.goBack();
  await expect(phone.locator('input[name="client"]')).toHaveValue("도움씨");
  await phone.goBack();
  await expect(phone.locator("#list-h")).toBeVisible();
});

test("‘추가’를 누르지 않은 참석자 이름도 저장됨, 삭제한 기록은 되살아나지 않음", async ({ device, mock }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await synced(phone);
  await phone.locator("#new").click();
  await phone.locator('input[name="client"]').fill("이름씨");
  await phone.locator('[data-person-input="deafNames"]').fill("김농인");
  await phone.locator('[data-person-input="hearingNames"]').fill("박청인");
  await phone.locator("#done-edit").click();
  await synced(phone);
  await expect.poll(async () => (await mock.records()).find(r => r.client === "이름씨")).toMatchObject({ deafNames: "김농인", hearingNames: "박청인" });
  await phone.locator("[data-open]", { hasText: "이름씨" }).click();
  await phone.locator('[data-person-input="deafNames"]').fill("또다른분");
  await phone.locator("#del-edit").click();
  await synced(phone);
  await expect(phone.locator("[data-open]")).toHaveCount(0);
  expect((await mock.records()).filter(r => r.client === "이름씨" && r.status !== "deleted")).toHaveLength(0);
});

test("설정은 누르는 즉시 저장", async ({ device }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#settings-btn").click();
  await phone.locator('input[name="defaultTargets"]').uncheck();
  await phone.locator("#st-back").click();
  await phone.locator("#settings-btn").click();
  await expect(phone.locator('input[name="defaultTargets"]')).not.toBeChecked();
});

test("상세 화면: 빈 항목은 한 줄로, 남은 시각은 빈 칸으로 이동", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-blank", status: "ready", client: "빈칸씨", program: "", deafNames: "", hearingNames: "" })]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await synced(phone);
  await phone.locator("[data-open]", { hasText: "빈칸씨" }).click();
  await expect(phone.locator(".blank-rows")).toContainText("프로그램명, 참석 농인, 참석 청인");
  await expect(phone.locator("dl.copy")).not.toContainText("—");
  await phone.goBack();
  await phone.locator("#new").click();
  await phone.locator('input[name="start"]').fill("09:00");
  await phone.locator("#jump").click();
  await expect(phone.locator('input[name="end"]')).toBeFocused();
});
