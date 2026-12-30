// 14·15·17·18. 도움말, 홈 단추, 휴대폰 폭(320~412px) 가로 넘침 없음, sticky 막대
const { test, expect, CODES, join, transRec, overflowing } = require("../helpers");

test("도움말: 열고 돌아가기 (연결 전·후)", async ({ device }) => {
  const phone = await device("phone");
  await phone.goto("/");
  await phone.locator("#join-help").click();
  await expect(phone.locator("h2")).toHaveText("사용방법");
  await expect(phone.locator("details.help[open] summary")).toHaveText("휴대폰에 처음 설치하기");
  await phone.locator("#help-back").click();
  await expect(phone.locator("h2")).toHaveText("수어센터 업무일지 연결");

  await join(phone, CODES.lee);
  await phone.locator("#help-btn").click();
  await expect(phone.locator("details.help[open] summary")).toHaveText("통역·상담 기록하기");
  await expect(phone.locator("details.help summary", { hasText: "관리자" })).toHaveCount(0);
  await phone.locator("details.help summary", { hasText: "주간업무일지 쓰기" }).click();
  await expect(phone.locator('details.help:has(> summary:text-is("주간업무일지 쓰기"))')).toHaveAttribute("open", "");
  await phone.locator("#help-back").click();
  await expect(phone.locator("#list-h")).toBeVisible();

  const pc = await device("pc");
  await join(pc, CODES.admin);
  await pc.locator("#help-btn").click();
  await expect(pc.locator("details.help[open] summary")).toHaveText("협회 시스템에 등록하기");
  await expect(pc.locator("details.help summary", { hasText: "관리자" })).toHaveCount(1);
});

test("도움말: 보던 화면에 맞는 설명이 먼저 펼쳐지고 화면 안에 보임", async ({ device }) => {
  const phone = await device("phone");
  await join(phone, CODES.lee);
  const open = phone.locator("details.help[open] > summary");
  for (const [id, title] of [["#new", "통역·상담 기록하기"], ["#new-counsel", "통역·상담 기록하기"], ["#new-edu", "수어교육·기타프로그램 기록하기"], ["#new-program", "수어교육·기타프로그램 기록하기"], ["#new-week", "주간업무일지 쓰기"], ["#settings-btn", "휴대폰에 처음 설치하기"]]) {
    await phone.locator(id).click();
    await phone.locator("#help-btn").click();
    await expect(open).toHaveText([title]);
    await expect(open).toBeInViewport();
    await phone.locator("#home-btn").click();
  }
  const pc = await device("pc");
  await join(pc, CODES.admin);
  for (const [id, title] of [["#settings-btn", "PC를 처음 쓸 때 (한 번만)"], ["#admin-btn", "관리자: 통역사 추가와 연결 관리"]]) {
    await pc.locator(id).click();
    await pc.locator("#help-btn").click();
    await expect(pc.locator("details.help[open] > summary")).toHaveText([title]);
    await pc.locator("#home-btn").click();
  }
});

/* 앱과 도움말이 어긋나지 않게 양쪽으로 대조합니다. 단추를 새로 만들거나 이름을 바꾸면 여기서 걸립니다. */
const readHelp = () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../../index.html"), "utf8");
  const from = src.indexOf("const HELP = ["), to = src.indexOf("function helpTopic", from);
  expect(from).toBeGreaterThan(0); expect(to).toBeGreaterThan(from);
  return { help: src.slice(from, to), app: src.slice(0, from) + src.slice(to) };
};
const plain = t => t.replace(/<[^>]*>/g, "").trim();

test("도움말의 굵은 말(단추 이름)이 모두 앱에 있음", async () => {
  // 단추 이름이 아니라 설명이라서 앱에 없어도 되는 말
  const NOT_BUTTONS = ["즐겨찾기를 눌렀는데 ‘채울 칸이 없습니다’가 나오면", "Ctrl+V를 눌러도 채워지지 않으면", "기록 복사하고 등록 화면 열기가 눌리지 않으면", "그 단추가 보이지 않으면",
    "등록했는데 입력 완료로 바뀌지 않으면", "등록되지 않았는데 입력 완료로 나오면", "고치기", "지우기", "여러 건 지우기", "갤럭시", "휴대폰을 잃어버렸거나 링크를 잘못 보냈을 때", "잠시 쉴 때", "그만둘 때", "다른 통역사의 기록 보기", "통역일지 기록"];
  const { help, app } = readHelp();
  const words = [...new Set([...help.matchAll(/<b>(.*?)<\/b>/g)].map(m => plain(m[1])))];
  expect(words.length).toBeGreaterThan(40);
  expect(words.filter(w => !app.includes(w) && !NOT_BUTTONS.includes(w)), "앱에 없는 단추 이름이 도움말에 있습니다. index.html의 HELP를 고치세요.").toEqual([]);
});

test("앱의 단추와 상태 표시가 모두 도움말에 있음", async () => {
  // 보면 바로 알 수 있어 도움말에 따로 적지 않는 단추. 새 기능의 단추는 여기에 넣지 말고 도움말에 설명을 적습니다.
  const OBVIOUS = ["앱 설치 (한 번 누르기)", "지금은 이 화면에서 쓰기", "전체 선택 해제", "전체 선택 (", "선택한", "건 삭제", "취소", "(월) ~", "(일)", "내 기록", "전체", "진행 중", "· 입력 대기", ") 주 주간업무일지", "제목 없는 기록",
    "사용방법 보기", "· 추천", "PC 입력 화면", "이 내용 가져오기", "이 평가 가져오기", "그 일지 열기", "접기", "자주 쓴 문구", "개 더", "장면으로 넣기", "닫기", "이 장면 삭제", "(의뢰인)", "개:", "개 장면으로 나눠 보기", "선택한 내용으로 저장", "돌아가기", "홈 화면에 추가하는 방법"];
  const { help, app } = readHelp();
  const labels = new Set();
  for (const m of app.matchAll(/<button\b((?:[^>']|'[^']*?')*?)>([\s\S]*?)<\/button>/g)) {
    for (const part of m[2].split(/'\s*\+[\s\S]*?\+\s*'/)) { const t = plain(part); if (/[가-힣]/.test(t) && !/[+?;{}\n]/.test(t)) labels.add(t); }
    for (const q of m[2].matchAll(/"([^"<>]*[가-힣][^"<>]*)"/g)) labels.add(q[1].trim());
  }
  expect(labels.size).toBeGreaterThan(60);
  const text = plain(help);
  expect([...labels].filter(t => !text.includes(t) && !OBVIOUS.includes(t)), "도움말에 없는 단추가 있습니다. index.html의 HELP에 설명을 넣으세요.").toEqual([]);

  const status = [...app.match(/const STATUS\s*=\s*\{([^}]*)\}/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  expect(status.length).toBeGreaterThan(2);
  for (const n of [...status, "수정 반영 필요", "비교 필요", "시간 겹침", "모두 저장됨", "장면은 이 기기에만"]) {
    expect(app, "앱: " + n).toContain(n);
    expect(help, "‘이 표시는 무슨 뜻인가요?’: " + n).toContain("<dt>" + n + "</dt>");
  }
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
