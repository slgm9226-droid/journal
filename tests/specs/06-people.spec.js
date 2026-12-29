// 12·16. 관리자의 통역사 추가·사용 중지·삭제, 아이폰 홈 화면 앱의 코드 입력
const { test, expect, CODES, join, transRec } = require("../helpers");

test("관리자: 통역사 추가 · 사용 중지 · 삭제 (기록은 남음)", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-park-1", owner: "박수어", interpreter: "박수어", client: "박씨기록" })]);
  const pc = await device("pc");
  await join(pc, CODES.admin);
  await expect(pc.locator("#admin-btn")).toBeVisible();
  await pc.locator("#admin-btn").click();
  await expect(pc.locator("ul.list > li")).toHaveCount(3);
  // 자기 자신은 사용 중지·삭제 단추가 없음
  const me = pc.locator("ul.list > li", { hasText: "김관리" });
  await expect(me.locator("[data-delete]")).toHaveCount(0);

  await pc.locator('#uf input[name="name"]').fill("최새로");
  await pc.locator('#uf button[type="submit"]').click();
  await expect(pc.locator("ul.list > li")).toHaveCount(4);
  const added = (await mock.state()).users.find(u => u.name === "최새로");
  expect(added).toMatchObject({ role: "interpreter", active: "Y" });
  expect(added.code).toMatch(/^\d{8}$/);

  await pc.locator('[data-active="이통역"][data-on="0"]').click();
  await expect(pc.locator("ul.list > li", { hasText: "이통역" })).toContainText("사용 중지");
  expect((await mock.state()).users.find(u => u.name === "이통역").active).toBe("N");

  await pc.locator('[data-delete="박수어"]').click();
  expect(pc.dialogs.at(-1)).toContain("작성한 통역 기록은 지워지지 않고 그대로 남습니다");
  await expect(pc.locator("ul.list > li")).toHaveCount(3);
  const st = await mock.state();
  expect(st.users.map(u => u.name)).not.toContain("박수어");
  expect(st.records.find(r => r.id === "r-park-1")).toBeTruthy();

  // 사용 중지된 통역사는 연결할 수 없음
  const phone = await device("phone");
  await phone.goto("/#c=" + CODES.lee);
  await expect(phone.locator(".note")).toContainText("연결 코드가 맞지 않습니다");
});

test("통역사 화면에는 관리 단추가 없음", async ({ device }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await expect(phone.locator("#admin-btn")).toBeHidden();
  await expect(phone.locator("#settings-btn")).toBeVisible();
});

const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

test("아이폰 홈 화면 앱: 8자리 코드를 한 번 입력", async ({ device, mock }) => {
  const phone = await device("phone", { userAgent: IPHONE_UA });
  await phone.goto("/");
  await expect(phone.locator("h2")).toHaveText("수어센터 업무일지 연결");
  const code = phone.locator('#jf input[name="code"]');
  await code.fill("1234");
  await phone.locator('#jf button[type="submit"]').click();
  await expect(phone.locator("#jmsg")).toHaveText("8자리 숫자를 입력하세요.");
  await code.fill("99999999");
  await phone.locator('#jf button[type="submit"]').click();
  await expect(phone.locator("#jmsg")).toContainText("연결 코드가 맞지 않습니다");
  await code.fill(CODES.lee);
  await phone.locator('#jf button[type="submit"]').click();
  // 홈 화면에 추가 안내 (아이폰 방법 + 받은 코드)
  await expect(phone.locator("h2")).toHaveText("홈 화면에 추가");
  await expect(phone.locator(".steps")).toContainText("공유 단추");
  await expect(phone.locator(".steps .code")).toHaveText(CODES.lee);
  await phone.locator("#skip").click();
  await expect(phone.locator("#list-h")).toHaveText("이통역님 기록");
  // 다시 열어도 연결 유지
  await phone.reload();
  await expect(phone.locator("#list-h")).toHaveText("이통역님 기록");
});

test("연결 링크(#c=)는 주소창에서 코드를 지움", async ({ device }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  expect(phone.url()).not.toContain("#c=");
});
