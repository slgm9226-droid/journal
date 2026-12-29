# 테스트

앱을 고친 뒤 기능이 깨지지 않았는지 자동으로 확인합니다. **실제 구글 시트와 실제 협회 시스템(kbdeaf.or.kr)에는 접속하지 않습니다.**

## 실행

```
cd tests
npm install                       # 처음 한 번
npx playwright install chromium   # 처음 한 번
npx playwright test
```

## 구성

| 파일 | 하는 일 |
|---|---|
| `gas-mock/server.js` | 앱 파일을 `http://localhost:4173`에서 보여 주는 가짜 서버. `config.js`의 주소만 이 서버로 바꿔서 내보냅니다(파일은 그대로). |
| `gas-mock/gas.js` | 구글 Apps Script 환경을 메모리로 흉내 내고, 그 위에서 **실제 서버 코드 `_private/Code.gs`를 그대로** 실행합니다. 그래서 `_private/Code.gs`가 있어야 합니다. |
| `fixtures/kbdeaf.js` | 협회 등록·목록 화면을 흉내 낸 가짜 페이지. 테스트 브라우저의 `http://www.kbdeaf.or.kr/**` 요청을 여기로 돌립니다. ‘등록’이 눌렸는지도 기록합니다. |
| `helpers.js` | 휴대폰·PC 화면 만들기, 연결, 채우기 등 공통 도구. 날짜는 2026-03-11(수)로 고정합니다(월요일·일요일 시험도 따로 함). |
| `specs/` | 시나리오들 |

이름·기록은 모두 가짜입니다(공개 저장소). 가짜 사용자 연결 코드: 김관리(관리자) `11111111`, 이통역 `22222222`, 박수어 `33333333`.

## 알려진 문제 표시

앱에 있는 문제를 먼저 기록해 둘 때는 테스트에 `test.fail(...)`을 붙입니다(실패가 정상). 고치면 그 줄을 지우세요. 지금은 없습니다.

## 화면 스크린샷

```
npx playwright test --config shots.config.js
```

`screenshots/`에 휴대폰(390px)·PC(1280px) 주요 화면이 저장됩니다(저장소에는 올리지 않음).
