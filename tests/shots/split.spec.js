// 통역 장면 나누기 화면 스크린샷 (가짜 기록)
const path = require("path");
const { test, CODES, join } = require("../helpers");
const VISITS = {
  안과: { place: "가나안과의원", to: "10:10", scenes: [["접수대", "진료 접수", "진료를 접수하고 대기함."], ["검사실", "진료 전 검사", "진료 전 검사를 진행함."], ["진료실", "안과 진료", "경과를 지켜보기로 함."], ["접수대", "다음 진료일 예약", "다음 진료일을 예약함."], ["원무과", "진료비 수납"]] },
  법률공단: { place: "가나법률구조공단", to: "10:30", scenes: [["가나법률구조공단", "1차 상담", "서류 안내", "1차 상담을 받음."], ["다른 기관", "서류 발급", "서류를 발급받음."], ["가나법률구조공단", "2차 상담", "소송대리 신청", "소송대리를 신청함."]] },
  관공서: { place: "가나시청", to: "09:50", scenes: [["민원 창구", "담당 부서 안내", "담당 부서를 안내받음."], ["창구·부서 직접 적기", "상담"]] }
};
for (const kind of ["phone", "pc"]) for (const [name, v] of Object.entries(VISITS)) test("장면 나누기 " + kind + " " + name, async ({ device }) => {
  const p = await device(kind); await join(p, CODES.lee); await p.waitForTimeout(4800);
  await p.locator("#new").click(); await p.locator("#t-start").fill("09:00"); await p.locator("#t-end").fill(v.to);
  await p.locator('input[name="place"]').fill(v.place); await p.locator('input[name="client"]').fill("홍길동");
  const shot = (what, opt = {}) => p.screenshot({ path: path.join(__dirname, "..", "screenshots", "split", [kind, name, what].join("-") + ".png"), ...opt });
  await p.locator("#split summary").click(); await p.locator("#split").evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 130)); await shot("처음");
  for (const [at, ...words] of v.scenes) {
    await p.waitForTimeout(360); await p.locator("[data-splitadd]").getByText(at, { exact: true }).click();
    if (at === "다른 기관") await p.locator("[data-splitplace]:visible").fill("다라동 행정복지센터");
    if (at === "창구·부서 직접 적기") await p.locator("[data-splitplace]:visible").pressSequentially("사회복지과");
    for (const w of words) await p.locator("[data-splitword]:visible").getByText("＋ " + w, { exact: true }).click();
  }
  await shot("보이는화면");
  await p.addStyleTag({ content: "header,.sticky-top,.bottom{position:static!important}#split-sum:empty{display:none}" });
  await p.locator("#split").screenshot({ path: path.join(__dirname, "..", "screenshots", "split", kind + "-" + name + ".png") });
});
for (const kind of ["phone", "pc"]) test("급하게 적은 말 " + kind, async ({ device }) => {
  const p = await device(kind); await join(p, CODES.lee); await p.waitForTimeout(4800); const shot = what => p.screenshot({ path: path.join(__dirname, "..", "screenshots", "split", kind + "-메모-" + what + ".png") });
  await p.locator("#new").click(); await shot("새기록"); await p.locator("#t-start").fill("14:00"); await p.locator("#t-end").fill("16:00"); await p.locator('textarea[name="content"]').fill("보험사대물 대인 상대차주 경찰서"); await p.locator("#home-btn").click();
  await p.locator("[data-open]").first().click(); if (await p.locator("#edit").isVisible()) await p.locator("#edit").click(); await shot("열었을때"); await p.locator("[data-memosplit]").first().click(); await shot("나눈뒤");
});
