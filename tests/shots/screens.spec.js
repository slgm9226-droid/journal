// 휴대폰(390px)·PC(1280px) 주요 화면 스크린샷. 가짜 기록만 사용합니다.
const path = require("path");
const { test, expect, CODES, join, transRec } = require("../helpers");

const OUT = path.join(__dirname, "..", "screenshots", process.env.SHOTS || "now");
const SEED = [
  transRec({ id: "r-s-1", client: "홍길동", place: "구미병원", date: "2026-03-11", start: "09:30", end: "11:00" }),
  transRec({ id: "r-s-2", kind: "counsel", client: "최상담", place: "센터", method: "수어", area: "의료상담", date: "2026-03-10", status: "draft", result: "" }),
  transRec({ id: "r-s-3", kind: "edu", program: "초급 수어반", group: "구미시청", place: "센터 교육실", client: "", division: "", request: "", targets: [], method: "", area: "", students: "가나다, 라마바", start: "14:00", end: "16:00", date: "2026-03-09", status: "done" }),
  transRec({ id: "r-s-4", kind: "week", date: "2026-03-09", w1: "직원회의", w7: "일요일 휴일", start: "", end: "", place: "", client: "", content: "", result: "", division: "", request: "", targets: [], method: "", area: "" })
];

async function shoot(page, name, full = true) {
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full });
}

test("휴대폰 화면", async ({ device, mock }) => {
  await mock.seed(SEED);
  const p = await device("phone");
  await p.goto("/");
  await shoot(p, "phone-01-연결");
  await join(p, CODES.lee);
  await p.waitForTimeout(4800);                  // 안내 문구가 사라진 뒤
  await shoot(p, "phone-02-목록");
  await p.locator("#new").click();
  await shoot(p, "phone-03-통역작성");
  await p.evaluate(() => scrollTo(0, 700));
  await shoot(p, "phone-04-통역작성-스크롤", false);
  await p.locator("#home-btn").click();
  await p.locator("#new-edu").click();
  await shoot(p, "phone-05-수어교육작성");
  await p.locator("#home-btn").click();
  await p.locator("#new-week").click();
  await shoot(p, "phone-06-주간업무");
  await p.locator("#home-btn").click();
  await p.locator("[data-open]", { hasText: "홍길동" }).click();
  await shoot(p, "phone-07-상세");
  await p.locator("#help-btn").click();
  await shoot(p, "phone-08-도움말");
  await p.locator("#settings-btn").click();
  await shoot(p, "phone-09-설정");
});

test("PC 화면", async ({ device, mock }) => {
  await mock.seed(SEED.map(r => ({ ...r, owner: "김관리", interpreter: "김관리" })));
  const p = await device("pc");
  await join(p, CODES.admin);
  await p.waitForTimeout(4800);
  await shoot(p, "pc-01-목록");
  await p.locator("[data-open]", { hasText: "홍길동" }).click();
  await shoot(p, "pc-02-상세");
  await p.locator("#edit").click();
  await shoot(p, "pc-03-작성");
  await p.locator("#home-btn").click();
  await p.locator("[data-open]", { hasText: "주간업무일지" }).click();
  await shoot(p, "pc-04-주간업무상세");
  await p.locator("#settings-btn").click();
  await shoot(p, "pc-05-설정");
  await p.locator("#admin-btn").click();
  await expect(p.locator("ul.list > li")).toHaveCount(3);
  await shoot(p, "pc-06-관리");
});
