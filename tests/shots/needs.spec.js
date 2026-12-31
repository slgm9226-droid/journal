// 비어 있는 필수 칸 표시
const { test, CODES, join, transRec } = require("../helpers");
test("필수 칸 표시", async ({ device, mock }) => {
  await mock.seed([transRec({ client: "장면씨", division: "", content: "", result: "", status: "draft" })]);
  for (const k of ["phone", "pc"]) {
    const p = await device(k); await join(p, CODES.lee); await p.waitForTimeout(4800);
    await p.locator("#new").click(); await p.locator('input[name="client"]').fill("홍길동"); await p.locator('input[name="client"]').blur();
    await p.screenshot({ path: `screenshots/needs-${k}.png`, fullPage: true });
    if (k === "phone") {
      await p.locator("#home-btn").click(); await p.locator("[data-open]", { hasText: "장면씨" }).click(); await p.locator("#split summary").click();
      await p.locator("[data-splitadd]").getByText("진료실", { exact: true }).click(); await p.locator("#split").screenshot({ path: "screenshots/needs-split.png" });
    }
  }
});
