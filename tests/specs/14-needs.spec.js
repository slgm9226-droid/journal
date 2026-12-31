// 14. 비어 있는 필수 칸에 색과 ‘필수’ 표시
const { test, expect, CODES, join, transRec } = require("../helpers");
const tags = p => p.locator(".need-tag").evaluateAll(a => a.map(t => (t.closest(".f,legend")).childNodes[0].textContent.trim()));
const AMBER = "rgb(255, 243, 214)";

test("통역: 빈 필수 칸만 표시하고, 채우면 사라지고 지우면 다시 나옴", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await p.locator("#new").click();
  expect(await tags(p)).toEqual(["시작", "종료", "장소", "의뢰인", "분류", "의뢰방법", "통역내용", "통역영역", "결과"].map(x => expect.stringContaining(x)));
  await expect(p.locator('input[name="place"]')).toHaveCSS("background-color", AMBER);
  await p.locator('[data-now="end"]').click(); expect((await tags(p))[0]).toContain("시작"); expect(await tags(p)).toHaveLength(8);
  await p.locator("#t-start").fill("10:00"); expect(await tags(p)).toHaveLength(9);                     // 시작과 종료가 같으면 둘 다
  await p.locator("#t-start").fill("09:00"); expect(await tags(p)).toHaveLength(7);
  await p.locator('input[name="place"]').fill("구미병원"); await p.locator('input[name="client"]').fill("홍길동"); await expect(p.locator('input[name="place"]')).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await p.locator('[data-chip="division"][data-value="출장"]').click(); await p.locator('[data-chip="request"][data-value="문자"]').click();
  await p.locator('textarea[name="content"]').fill("진료 통역"); await p.locator('[data-chip="area"][data-value="의료통역"]').click();
  expect(await tags(p)).toEqual(["결과"]);
  await p.locator('input[name="pendingResult"]').check(); await expect(p.locator(".need, .need-tag")).toHaveCount(0); await expect(p.locator("#state")).toContainText("입력 대기");
  await p.locator('input[name="place"]').fill(""); expect(await tags(p)).toEqual(["장소"]);
  expect(p.errors || []).toEqual([]);
});

test("기타프로그램: 선택 칸에는 붙지 않음. 주간업무일지에는 칸마다 붙이지 않음", async ({ device }) => {
  const p = await device("phone"); await join(p, CODES.lee); await p.locator("#new-program").click();
  expect(await tags(p)).toEqual(["시작", "종료", "장소", "프로그램명", "구분", "내용"].map(x => expect.stringContaining(x)));
  await p.locator("#home-btn").click(); await p.locator("#new-week").click(); await expect(p.locator("#jump")).toBeVisible(); await expect(p.locator(".need-tag")).toHaveCount(0);
});

test("장면 나누기: 빈 장면 칸에 색, 위쪽 공통 칸에는 공통 항목만", async ({ device, mock }) => {
  await mock.seed([transRec({ client: "장면씨", division: "", content: "", result: "", status: "draft" })]);
  const p = await device("phone"); await join(p, CODES.lee); await p.locator("[data-open]").click(); await p.locator("#split summary").click();
  await p.locator("[data-splitadd]").getByText("진료실", { exact: true }).click();
  const text = p.locator("[data-splittext]:visible"), res = p.locator("[data-splitres]:visible");
  await expect(text).toHaveClass(/need-in/); await expect(res).toHaveClass(/need-in/); expect(await tags(p)).toEqual(["분류"]);
  await text.fill("진료"); await expect(text).not.toHaveClass(/need-in/); await expect(res).toHaveClass(/need-in/);
});
