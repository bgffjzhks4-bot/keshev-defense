# 케셰브 보안 Agent — 학생 실행 설명서 (STUDENT_RUNBOOK)

이 문서는 다른 사람이 이 프로젝트를 **실제 작업 위치와 실행 명령 그대로** 실행할 수 있도록 정리한 학생 작성 문서입니다.
제공된 `README.md`와 `docs/`의 기존 문서는 덮어쓰지 않았고, 이 문서를 새로 추가했습니다.
확인하지 못한 항목은 "미확인"으로 남겨 두었고, 추측한 명령이나 연결 성공을 확인된 사실처럼 적지 않았습니다.

---

## 1. 목적과 기능

- **목적**: 회사 직원이 자기 로그인 상태, 기기·세션 상태, 업무 앱 접근 판정, 보안 기록·경보, AI 사건 설명, 설치 패키지 취약점을 한 화면에서 확인하는 제로 트러스트 보안 Agent 화면을 만드는 과제입니다.
- **학생이 만드는 것**: 제공 UI(`public/app.js`)가 불러 쓰는 학생 화면 함수들(`student/extension.mjs`의 `createStudentView()`). 13~20단계에서 함수 하나씩 채웁니다.
- **판정 방식**: ALEPH 서버가 제출한 커밋의 **코드를 읽어** 단계 기준으로 판정합니다. 코드를 실행하거나 실제 회사 서버에 연결해 판정하지 않습니다.

## 2. 지원 환경과 버전

| 항목 | 값 | 확인 상태 |
|---|---|---|
| 패키지 이름 / 버전 | `alekov-client-starter` / `0.2.22` (`package.json`) | 파일로 확인 |
| 모듈 형식 | ESM (`"type": "module"`) | 파일로 확인 |
| 외부 npm 의존성 | 없음 (`package-lock.json` 없음, 설치 불필요) | 파일로 확인 |
| 검수 환경 Node.js | 24.19.0 (`package.json`의 `engines`) | 파일로 확인 (이 버전으로 직접 실행은 미확인) |
| 함께 실행 확인된 Node.js | 22.24.0 | 이 PC에서 `npm run check`가 이 버전으로 통과함 |
| 앱 서버 주소 | `http://127.0.0.1:5189` | 문서·코드 기준 (브라우저 기동은 아래 "확인 상태" 참고) |
| 운영 체제 | 수업 기준 Windows PowerShell (`tools/start-alekov.ps1`) | Windows 전용 실행 도구는 이 PC(비Windows)에서 미확인 |

> 이 PC에서 직접 확인한 것은 `npm run check`(문법 검사) 통과까지입니다. PowerShell 실행 도구(`start-alekov.ps1`)와 네이티브 호스트, 실제 서버/AI 게이트웨이 연결은 Windows·운영자 환경에서 준비되며 이 문서 작성 환경에서는 **미확인**입니다.

## 3. 폴더 구조 (Git 최상위 = `keshev-defense`)

```
keshev-defense/            ← Git 최상위 폴더
├─ .gitignore
└─ on-client/              ← 앱 폴더(여기서 명령 실행)
   ├─ package.json         (scripts: start / demo / check / package-app)
   ├─ README.md            (제공 문서)
   ├─ src/                 (제공: 로컬 앱 서버·엔진·AI·연결·조치·취약점 조회)
   │  ├─ server.mjs        (앱 서버 진입점, :5189)
   │  ├─ engine.mjs, engine/, ai/, connection/, actions/, vulnerabilities/
   │  ├─ pc-status.mjs, learner-support/
   │  └─ student-appearance*.mjs
   ├─ public/              (제공: 브라우저에 뜨는 UI)
   │  ├─ index.html, app.js, style.css
   │  └─ ai-connect.mjs, vulnerabilities-view.mjs, pc-status-view.mjs
   ├─ student/
   │  ├─ extension.mjs     ← 학생이 고치는 유일한 파일(13~20단계)
   │  └─ engine-adapter.mjs(제공)
   ├─ docs/                (제공 문서 + 이 문서)
   ├─ tools/               (제공: start-alekov.ps1 등 실행·패키징 도구)
   ├─ examples/ , vendor/
```

- 학생이 수정하는 파일은 **`on-client/student/extension.mjs` 하나**뿐입니다.
- 프로젝트 맨 위에 별도 `student/` 폴더를 만들지 않았습니다. 제공 파일·설정·판정 코드·인증 설정은 수정하지 않았습니다.

## 4. 실행 절차

작업 위치는 항상 **`keshev-defense/on-client`** 폴더입니다. 그 폴더에서 터미널(Windows는 PowerShell)을 엽니다.

### 4.1 문법 검사 (이 PC에서 직접 확인함)

```
npm run check
```

- 하는 일: `node --check student/extension.mjs` — 학생 파일의 문법만 검사합니다. 서버를 켜지 않습니다.
- 정상 신호: 오류 메시지 없이 명령이 끝납니다.

### 4.2 앱 켜기 (문서·코드 기준)

Windows PowerShell 권장 실행:

```
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

또는 Node로 직접:

```
npm start
```

- 하는 일: `node src/server.mjs`로 로컬 앱 서버를 켭니다.
- 브라우저 주소: `http://127.0.0.1:5189`
- 정상 시작 신호: 브라우저에 앱 화면이 뜹니다. PowerShell 실행 도구로 켠 경우 창에 "계정 연결 준비가 끝났습니다"가 나오면 계정 연결을 진행할 수 있습니다.
- 기본 실행은 실제 회사 시스템(기존 엔진)에 연결되지 않은 상태이며, 화면에 "서버 연결 안 함"으로 표시되는 것이 정상입니다.

### 4.3 예제 화면

```
npm run demo
```

- 하는 일: `node src/server.mjs --demo` — 예제 자료로 화면을 보여 줍니다. 실제 연결·성취가 아니며 화면에 "예제 자료(demo)"로 표시됩니다.

### 4.4 종료와 재실행

- 종료: 서버를 켠 터미널 창에서 `Ctrl + C`.
- 재실행: 같은 폴더에서 4.2의 명령을 다시 실행합니다.

## 5. 시스템 구성도

### 5.1 Mermaid

```mermaid
flowchart LR
  B["PC 브라우저<br/>http://127.0.0.1:5189"]
  B --> P["제공 UI<br/>public/app.js, index.html"]
  P -->|"createStudentView 호출"| S["학생 화면<br/>student/extension.mjs"]
  P --> SRV["로컬 앱 서버<br/>src/server.mjs"]
  SRV --> ENG["기존 엔진<br/>접근 제어 · XDR<br/>src/engine, src/actions, src/vulnerabilities"]
  SRV --> AIG["AI 게이트웨이<br/>src/ai, src/connection"]
  ENG -.->|"기본 실행: 미연결(서버 연결 안 함)"| EXT["실제 회사 시스템<br/>(운영자·인증서 필요)"]
  AIG -.->|"계정·앱 승인 필요"| EXTAI["AI 제공자"]
```

### 5.2 같은 내용을 글/표로

브라우저(`http://127.0.0.1:5189`)가 제공 UI(`public/app.js`)를 띄우고, UI는 학생 화면 함수(`student/extension.mjs`의 `createStudentView`)를 불러 각 칸을 그립니다. UI와 데이터 요청은 로컬 앱 서버(`src/server.mjs`)를 거칩니다. 앱 서버 뒤에는 접근 제어·XDR을 담당하는 기존 엔진(`src/engine`, `src/actions`, `src/vulnerabilities`)과 AI 게이트웨이(`src/ai`, `src/connection`)가 있습니다. 실제 회사 시스템과 AI 제공자 연결은 운영자가 발급하는 인증서·계정 승인이 있어야 열리며, 기본 실행에서는 연결되지 않아 "서버 연결 안 함"으로 표시됩니다.

| 구간 | 주체 | 비밀값 포함 |
|---|---|---|
| 브라우저 → UI | `public/index.html`, `public/app.js` | 없음 |
| UI → 학생 화면 | `student/extension.mjs` (`createStudentView`) | 없음 |
| UI → 로컬 서버 | `http://127.0.0.1:5189`, `src/server.mjs` | 없음 |
| 로컬 서버 → 기존 엔진 | `src/engine`, `src/actions`, `src/vulnerabilities` | 운영자 설정 |
| 로컬 서버 → AI 게이트웨이 | `src/ai`, `src/connection` | 계정·앱 승인(코드/문서에 미기재) |

> 이 문서에는 실제 파일 경로와 공개 가능한 로컬 주소만 적었습니다. 키·토큰·비밀번호 등 비밀 설정값은 적지 않았으며, 그런 값은 `.env`처럼 제출에서 빠지는 파일에만 둡니다(`.env.example`에는 비밀 없는 설정만 있음).

## 6. 구현한 함수와 제공 코드 경계

학생이 구현한 함수는 모두 `student/extension.mjs`의 `createStudentView()`가 돌려주는 객체의 메서드이며, 제공 UI가 칸(slot)별로 호출합니다.

| 단계 | 함수 | 화면 칸(slot) | 하는 일 | 확인 상태 |
|---|---|---|---|---|
| 13 | `renderIdentity` | student-identity | 로그인 사용자·기기·세션 표시, mode 표시 | 코드 작성·`npm run check` 통과·단계 판정 통과 |
| 14 | `renderDecision` | student-decision | 업무 앱 접근 판정(허용·거부·추가확인·확인불가)·이유·시각 | 단계 판정 통과 |
| 15 | `renderEvents` | student-events | 접속·XDR 기록 목록(최신순)+필터 3개+상세(근거·규칙·세 상태) | 단계 판정 통과 |
| 16 | `renderStatus` | student-status | 기기·세션·진단 상태, 알림 목록, 도움정보 복사, 빈/실패 구분 | 단계 판정 통과 |
| 17 | `renderAiConnection` | student-ai-connection | AI 연결 점검(idle/loading/ok/error), transport 점검과 설명 실행 구분 | 단계 판정 통과 |
| 17·18 | `renderExplanation` | student-explanation | AI 설명을 근거·규칙·현재 상태와 연결, 근거 불일치·`executed:true` 거부 | 단계 판정 통과 |
| 19 | `renderAction` | student-action | 조치 제안→사람 확인→전달(ACK)→실제 효과 구분, `effectApplied===true`만 성공 | 단계 판정 통과 |
| 20 | `renderVulnerabilities` | student-vulnerabilities | 설치 정확 버전 ↔ OSV 대조, 미조회·일부 실패·none_found 구분 | 단계 판정 통과 |

**제공 코드(학생이 고치지 않음)**: `public/app.js`(UI 호스트, slot 호출·`createStudentView` 연결), `public/*-view.mjs`, `src/server.mjs`(앱 서버), `src/engine*`·`src/ai`·`src/connection`·`src/actions`·`src/vulnerabilities`(기존 엔진·연결 로직), `student/engine-adapter.mjs`, `tools/`의 실행·패키징 도구.

**경계 원칙**: 학생 함수는 `createElement`와 `textContent`만으로 DOM을 만들고(innerHTML 미사용), 매 호출마다 새 요소를 돌려주며, 원본 배열·서버 데이터를 수정하지 않습니다. 자동 재요청·재점검을 추가하지 않습니다(다시 시도는 사용자가 버튼으로).

## 7. 장애 상황과 확인·복구 순서

| 증상 | 확인 | 복구 |
|---|---|---|
| 브라우저에 화면이 안 뜸 | 서버 터미널이 켜져 있는지, 주소가 `http://127.0.0.1:5189`인지 | 4.2 명령으로 서버 재실행 |
| "서버 연결 안 함" 표시 | 기본 실행의 정상 표시인지 확인 | 실제 연결은 운영자 인증서·설정 필요(학생 작업 아님) |
| `NATIVE_HOST_DISABLED` / AI "확인 불가" | 실행 도구(`start-alekov.ps1`)로 켰는지, 시작 틀이 0.2.22인지 | 앱을 끄고 실행 도구로 다시 켠 뒤 계정 연결부터 재진행 |
| AI 점검에 `ON_AI_LOGIN_REQUIRED` | 포털 계정을 아직 연결하지 않음 | 학생 앱에서 포털 계정 연결 후 다시 점검 |
| AI 점검에 `ON_AI_PROVISIONING_PENDING` | 계정만 연결하고 앱 승인 미완료 | 포털에서 AI 이용 승인 후 "상태 다시 확인" |
| `npm run check` 실패 | `student/extension.mjs` 문법 오류 | 오류가 가리키는 줄 수정 후 다시 검사 |

오류 문구·코드는 제공 코드가 돌려주는 값을 그대로 보여 주며, 학생 화면은 그 상태를 "확인 불가"처럼 안전한 쪽으로 표시하고 성공으로 단정하지 않습니다.

## 8. 지원 범위와 미확인 항목

- **확인함**: `npm run check` 통과(이 PC, Node 22.24.0). 13~20단계 코드가 ALEPH 단계 판정을 통과함(포털 판정 기록으로 확인).
- **미확인(확인했다고 적지 않음)**:
  - Windows 전용 실행 도구(`tools/start-alekov.ps1`)와 네이티브 호스트 등록 — 비Windows 환경에서 실행하지 않음.
  - 앱 서버 기동 후 브라우저 UI의 실제 동작 — 이 문서 작성 환경에서 직접 실행해 확인하지 않음.
  - 실제 회사 시스템·AI 게이트웨이와의 라이브 연결(SDP·개인 인증서·조치 집행·결과 재조회) — 운영자 영역이며 학생에게 자격이 발급되지 않음.
- OSV 등 취약점 조회 결과가 없다는 사실만으로 패키지나 앱 전체의 안전을 보장하지 않습니다.
