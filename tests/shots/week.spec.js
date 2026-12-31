// 처음 화면의 주간업무일지 한 줄 적기
const { test, CODES, join, transRec } = require("../helpers");
const blank = { start: "", end: "", place: "", client: "", content: "", result: "", division: "", request: "", targets: [], method: "", area: "" };
test("주간 한 줄", async ({ device, mock }) => {
  await mock.seed([transRec({ client: "홍길동" }), transRec({ kind: "edu", date: "2026-03-10", program: "수어 기초반", client: "" }),
    transRec({ kind: "week", date: "2026-03-02", w1: "직원회의", w2: "공문 작성", w3: "자원봉사자 실적 등록", status: "done", ...blank })]);
  for (const k of ["phone", "pc"]) {
    const p = await device(k); await join(p, CODES.lee); await p.waitForTimeout(4800); await p.screenshot({ path: `screenshots/week-${k}-0.png`, fullPage: true });
    await p.locator("#line-text").fill(k === "pc" ? "공문 접수" : "직원회의"); await p.locator("#line-add").click(); await p.screenshot({ path: `screenshots/week-${k}-1.png`, fullPage: true });
  }
});
