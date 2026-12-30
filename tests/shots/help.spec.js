// 도움말 화면만 찍기
const { test, CODES, join } = require("../helpers");
for (const [name, who, code] of [["phone", "lee", CODES.lee], ["pc", "admin", CODES.admin]]) test("도움말 " + name, async ({ device }) => {
  const p = await device(name);
  await join(p, code);
  await p.waitForTimeout(4800);
  await p.locator("#help-btn").click();
  const dir = "screenshots/help/";
  await p.screenshot({ path: dir + name + "-1.png", fullPage: true });
  await p.evaluate(() => document.querySelectorAll("details.help").forEach(d => { d.open = true; }));
  await p.screenshot({ path: dir + name + "-2-모두.png", fullPage: true });
});
