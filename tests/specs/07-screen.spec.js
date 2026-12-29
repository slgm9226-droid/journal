// 14·15·17·18. 도움말, 홈 단추, 휴대폰 폭(320~412px) 가로 넘침 없음, sticky 막대
const { test, expect, CODES, join, transRec, overflowing } = require("../helpers");

test("도움말: 열고 돌아가기 (연결 전·후)", async ({ device }) => {
  const phone = await device("phone");
  await phone.goto("/");
  await phone.locator("#join-help").click();
  await expect(phone.locator("h2")).toHaveText("사용방법");
  await expect(phone.locator("details.help[open] summary")).toHaveText("처음 시작하기");
  await phone.locator("#help-back").click();
  await expect(phone.locator("h2")).toHaveText("수어센터 업무일지 연결");

  await join(phone, CODES.lee);
  await phone.locator("#help-btn").click();
  await expect(phone.locator("details.help[open] summary")).toHaveText("현장에서 기록하기");
  await expect(phone.locator("details.help summary", { hasText: "관리자" })).toHaveCount(0);
  await phone.locator("details.help summary", { hasText: "주간업무일지" }).click();
  await expect(phone.locator('details.help:has(> summary:text-is("주간업무일지"))')).toHaveAttribute("open", "");
  await phone.locator("#help-back").click();
  await expect(phone.locator("#list-h")).toBeVisible();

  const pc = await device("pc");
  await join(pc, CODES.admin);
  await pc.locator("#help-btn").click();
  await expect(pc.locator("details.help[open] summary")).toContainText("사무실 PC");
  await expect(pc.locator("details.help summary", { hasText: "관리자" })).toHaveCount(1);
});

test("홈 단추: 어느 화면에서든 기록 목록으로, 빈 새 기록은 버림", async ({ device, mock }) => {
  await mock.seed([transRec({ id: "r-home-1", client: "홈씨" })]);
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  await phone.locator("#home-btn").click();
  await expect(phone.locator("#list-h")).toBeVisible();
  await expect(phone.locator("[data-open]")).toHaveCount(1);

  await phone.locator("#new-edu").click();
  await phone.locator('input[name="program"]').fill("남길강좌");
  await phone.locator("#home-btn").click();
  await expect(phone.locator("[data-open]", { hasText: "남길강좌" })).toContainText("작성 중");

  await phone.locator("[data-open]", { hasText: "홈씨" }).click();
  await expect(phone.locator("#detail-h")).toContainText("홈씨");
  await phone.locator("#home-btn").click();
  await expect(phone.locator("#list-h")).toBeVisible();

  await phone.locator("#settings-btn").click();
  await expect(phone.locator("h2").first()).toHaveText("설정");
  await phone.locator("#home-btn").click();
  await expect(phone.locator("#list-h")).toBeVisible();

  await phone.locator('[data-filter="done"]').click();
  await phone.locator("#home-btn").click();
  await expect(phone.locator('[data-filter="active"]')).toHaveAttribute("aria-pressed", "true");
});

const LONG = "가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사아자";
for (const width of [320, 360, 390, 412]) {
  test(`가로 넘침 없음 (${width}px)`, async ({ device, mock }) => {
    await mock.seed([
      transRec({ id: "r-w-1", client: LONG, place: LONG + LONG, content: LONG.repeat(5), deafNames: "김농인, 이농인, 박농인" }),
      transRec({ id: "r-w-2", kind: "edu", program: LONG, group: LONG, status: "done", client: "", students: "가나다, 라마바" }),
      transRec({ id: "r-w-3", kind: "week", date: "2026-03-02", w1: LONG.repeat(3), status: "done", client: "" }),
      transRec({ id: "r-w-4", kind: "counsel", client: "상담씨" }),
      transRec({ id: "r-w-5", kind: "program", program: "프로그램씨", etcType: "문화여가프로그램", client: "" }),
      transRec({ id: "r-w-6", owner: "김관리", interpreter: "김관리", status: "done", client: "관리자기록" })
    ]);
    const phone = await device({ width, height: 760 });
    const check = async name => {
      const o = await overflowing(phone);
      expect(o.bad, `${width}px ${name} 화면에서 넘친 요소`).toEqual([]);
      expect(o.scroll, `${width}px ${name} 가로 스크롤`).toBeLessThanOrEqual(o.vw);
    };
    await phone.goto("/");
    // 검사기 자체 확인: 일부러 넘치게 한 칸은 잡아내야 함
    await phone.evaluate(() => { const d = document.createElement("div"); d.id = "probe"; d.style.width = "2000px"; d.textContent = "x"; document.querySelector("main").appendChild(d); });
    expect((await overflowing(phone)).bad.join()).toContain("div#probe");
    await phone.evaluate(() => document.getElementById("probe").remove());
    await check("연결");
    await join(phone, CODES.admin);
    await phone.locator('[data-owner="all"]').click();
    await check("목록");
    for (const id of ["#new", "#new-counsel", "#new-edu", "#new-program", "#new-week"]) {
      await phone.locator(id).click();
      await expect(phone.locator("#ed")).toBeVisible();
      await check("작성 " + id);
      await phone.locator("#home-btn").click();
    }
    await phone.locator('[data-owner="all"]').click();
    await phone.locator("[data-open]", { hasText: "가나다" }).first().click();
    await check("상세");
    await phone.locator("#edit").click();
    await check("긴 기록 작성");
    await phone.locator("#home-btn").click();
    await phone.locator('[data-filter="done"]').click();
    await phone.locator("#bulk-start").click();
    await check("선택 삭제");
    await phone.locator("#help-btn").click();
    for (const s of await phone.locator("details.help summary").all()) await s.click();
    await check("도움말");
    await phone.locator("#settings-btn").click();
    await check("설정");
    await phone.locator("#admin-btn").click();
    await expect(phone.locator("ul.list > li")).toHaveCount(3);
    await phone.locator('[data-qr="이통역"]').click();
    await check("관리");
  });
}

async function stickyBoxes(device) {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  await phone.locator("#new").click();
  await phone.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await phone.waitForTimeout(100);
  return { phone, vh: phone.viewportSize().height, header: await phone.locator("header").boundingBox(), state: await phone.locator("#state").boundingBox() };
}

test("sticky 막대: 남은 항목 띠가 머리줄에 가리지 않음", async ({ device }) => {
  // 2026-12-29에 고친 문제: 띠의 위치(top)가 머리줄 높이보다 작아 몇 px 가려졌음
  const { header, state } = await stickyBoxes(device);
  expect(state.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
});

test("안내 문구(토스트)가 아래 저장 단추를 덮지 않음", async ({ device }) => {
  // 2026-12-29에 고친 문제: 토스트가 뜬 약 4.5초 동안 ‘저장하고 목록으로’ 단추를 덮어 눌리지 않았음
  const phone = await device("phone");
  await join(phone, CODES.lee);                 // ‘…님으로 연결되었습니다’ 토스트가 떠 있는 상태
  await phone.locator("#new").click();
  await expect(phone.locator("#toast")).not.toBeEmpty();
  const hit = await phone.evaluate(() => { const r = document.querySelector("#done-edit").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("#done-edit") ? "button" : "covered"; });
  expect(hit).toBe("button");
  // 눈으로 봐도 겹치지 않음
  const t = await phone.locator("#toast").boundingBox(), b = await phone.locator("#done-edit").boundingBox();
  expect(t.y + t.height).toBeLessThanOrEqual(b.y);
});

test("sticky 막대: 머리줄·남은 항목·아래 단추가 스크롤해도 보임", async ({ device }) => {
  const { phone, vh, header, state } = await stickyBoxes(device);
  const bottom = await phone.locator("#done-edit").boundingBox();
  expect(header.y).toBe(0);
  expect(state.y).toBeGreaterThan(header.height - 12);
  expect(state.y).toBeLessThan(header.height + 20);
  expect(bottom.y + bottom.height).toBeLessThanOrEqual(vh);
  expect(bottom.y).toBeGreaterThan(vh - 120);
  // 남은 항목 단추를 누르면 그 칸으로
  await phone.locator("#jump").click();
  await expect(phone.locator("#t-start")).toBeFocused();
  // 중간쯤에서도 아래 단추가 보임
  await phone.evaluate(() => scrollTo(0, 600));
  const mid = await phone.locator("#done-edit").boundingBox();
  expect(mid.y + mid.height).toBeLessThanOrEqual(vh);
});
