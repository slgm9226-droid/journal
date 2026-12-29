// 화면 비교용 스크린샷 찍기 (일반 테스트와 따로). 실행: npx playwright test --config shots.config.js
// 결과는 tests/screenshots/<SHOTS 이름>/ 에 저장됩니다. 예: $env:SHOTS="before"
const base = require("./playwright.config.js");
module.exports = { ...base, testDir: "./shots", reporter: [["list"]] };
