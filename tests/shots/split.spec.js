// 병원 방문 나누기 화면 스크린샷 (가짜 기록)
const path = require("path");
const { test, CODES, join } = require("../helpers");
for (const kind of ["phone", "pc"]) test("방문 나누기 " + kind, async ({ device }) => {
  const p = await device(kind); await join(p, CODES.lee); await p.waitForTimeout(4800);
  await p.locator("#new").click(); await p.locator("#t-start").fill("09:00"); await p.locator("#t-end").fill("09:40");
  await p.locator('input[name="place"]').fill("가나안과의원"); await p.locator('input[name="client"]').fill("홍길동");
  await p.locator("#split summary").click(); for (const k of ["검사", "진료", "수납·예약", "약국"]) await p.locator(`[data-split="${k}"]`).click();
  await p.locator('[data-step="검사"]').first().click(); await p.locator("[data-splitnext]:visible").click(); await p.locator('[data-step="진료"]').first().click();
  const shot = (name, opt = {}) => p.screenshot({ path: path.join(__dirname, "..", "screenshots", "split", kind + "-" + name + ".png"), ...opt });
  await p.locator("#split").evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 130)); await shot("보이는화면");
  await p.addStyleTag({ content: "header,.sticky-top,.bottom{position:static!important}#split-sum:empty{display:none}" });
  await p.locator("#split").screenshot({ path: path.join(__dirname, "..", "screenshots", "split", kind + ".png") });
  await shot("작성화면전체", { fullPage: true });
});
