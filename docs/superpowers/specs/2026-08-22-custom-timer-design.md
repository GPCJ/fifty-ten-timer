# 사용자 지정 타이머 + OS 알림 — 설계

- 작성일: 2026-08-22
- 대상 저장소: `fifty-ten-timer`
- 상태: 승인 대기

## 1. 배경과 목표

현재 앱은 정시 기준 50-10 사이클 하나만 제공한다. 시각에 고정된 자동 타이머라
"지금부터 25분" 같은 임의 구간을 잴 수 없다.

시·분·초로 직접 설정하는 **커스텀 타이머**를 별도 기능으로 추가한다. 타이머가
끝나면 사용자가 입력한 문구를 **윈도우 OS 알림**으로 띄우고 동시에 알람 소리를
재생한다.

### 성공 기준

1. 시·분·초를 지정해 타이머를 시작·일시정지·취소할 수 있다.
2. 종료 시 사용자 지정 문구가 담긴 OS 알림이 뜬다. 소리는 윈도우 알림음에 맡기고
   앱이 따로 내지 않는다.
3. 다른 창에서 작업 중(브라우저 탭은 열려 있음)에도 알림이 초 단위로 정확히 온다.
4. 커스텀 타이머와 50-10 사이클이 동시에 독립적으로 돌아간다.

### 비목표

- 브라우저를 완전히 닫은 상태에서의 알림. Service Worker + 푸시 서버가 필요하고
  그래도 정시성이 보장되지 않아 이번 범위에서 제외한다.
- 여러 개의 커스텀 타이머 동시 실행. 한 번에 하나만.
- 타이머 프리셋 저장, 실행 이력, 통계.

## 2. 화면 구성

상단 탭으로 두 기능을 전환한다. 라우터는 도입하지 않는다.

```
┌────────────────────────────┐
│ [50-10] [타이머 ●]      ⚙ │
│                            │
│         ▲    ▲    ▲        │
│      ┌──────────────┐      │
│      │ 00 : 25 : 00 │      │
│      └──────────────┘      │
│         ▼    ▼    ▼        │
│      ┌──────────────┐      │
│      │ 퇴근 준비   × │      │
│      └──────────────┘      │
│         [  시작  ]         │
└────────────────────────────┘
```

- 탭 라벨의 `●`는 해당 타이머가 실행 중임을 뜻한다. 보이지 않는 쪽의 상태를
  알 수 있어야 하기 때문이다. 50-10 탭은 `phase !== 'idle'`일 때, 타이머 탭은
  `status === 'running' || status === 'paused'`일 때 표시한다.
- ⚙ 알람 소리 설정은 두 탭이 공유하며 현재 위치를 유지한다.

### 배경색

- **50-10 탭**: 현재 동작 그대로 (`idle` 회색 / `working` 흰색 / `break` 하늘색 /
  `done` 오렌지).
- **커스텀 타이머 탭**: 사이클 색을 따르지 않고 고정 다크 배경.
- 탭 전환 시 기존 `transition-colors duration-[600ms]`를 그대로 타므로 급격한
  점멸은 없다.

다크 팔레트 (Tailwind 임의값으로 지정):

| 용도 | 색 |
| --- | --- |
| 배경 | `#14161a` |
| 설정 박스 배경 | `#1e2127` |
| 테두리 | `#2f343d` |
| 주 텍스트 (숫자) | `#e8eaed` |
| 보조 텍스트 (라벨·안내) | `#9aa1ac` |
| 강조 (시작 버튼, `:` 구분자) | `#ff8c2b` — 기존 `done` 오렌지와 통일 |
| 일시정지 중 숫자 | `#9aa1ac` |

## 3. 상태 구조

`App`이 두 타이머 훅을 **항상** 호출하고, 탭은 렌더링만 전환한다. 탭 컴포넌트가
언마운트돼도 훅은 `App`에 남아 있으므로 두 타이머가 동시에 돌아간다.

```
App
├ tab: 'cycle' | 'timer'      useState
├ useTimerCycle()             기존, 항상 동작
├ useCustomTimer()            신규, 항상 동작
├ useAlarmSound()             50-10 전용 + 커스텀 타이머 폴백 비프음
└ <TabBar>
  ├ tab === 'cycle' → <CycleView cycle={…} onPress={…} />
  └ tab === 'timer' → <CustomTimerView timer={…} />
  <SoundSettings>             기존
```

배경 클래스 결정:

```js
const bg = tab === 'timer' ? 'bg-[#14161a]' : BG[cycle.background]
```

## 4. 타이머 상태 머신

### 전이

```
idle ──start()──▶ running ──(deadline 도달)──▶ 알람 발화 ──▶ idle
                    │  ▲                                    (draft·문구 유지)
              pause()│  │resume()
                    ▼  │
                  paused
   ◀── cancel() ──────┘   (running·paused 어디서든)
```

### 핵심 원칙: 종료 시각 기반

`running` 상태는 남은 초를 감산하지 않고 **종료 시각 `endAt`(epoch ms) 하나만**
보관한다. 표시값은 매 틱마다 `endAt - Date.now()`로 계산한다. 틱이 지연되거나
건너뛰어도 누적 오차가 생기지 않으며, 기존 `useTimerCycle`과 같은 패턴이다.

- `pause()`: `remainingMs = endAt - Date.now()`를 고정 저장, `endAt = null`.
- `resume()`: `endAt = Date.now() + remainingMs`.
- 틱 주기는 250ms (기존 `useTimerCycle`과 동일).

### 순수 리듀서로 분리

React 없이 테스트할 수 있도록 전이 로직을 `src/lib/timerMachine.js`의 순수 함수로
분리한다. 훅은 이 리듀서를 감싸는 얇은 껍데기가 된다.

```js
// state: { status, draft: {h, m, s}, endAt, remainingMs, message }
// action: {type: 'START'|'PAUSE'|'RESUME'|'CANCEL'|'TICK'|'SET_UNIT'|'SET_MESSAGE', …}
// now: 호출자가 주입 (테스트에서 시간 고정 가능)
export function timerReducer(state, action, now)
```

`TICK`이 `endAt`을 넘겼다고 판단하면 `status: 'idle'`로 돌리고
`justFinished: true`를 함께 반환한다. 훅은 이 플래그를 보고 알림·소리를 발화한
뒤 소비한다. 부작용은 전부 훅에 있고 리듀서는 순수하게 유지된다.

### 규칙

- `draft` 합계가 0이면 `START`는 무시된다 (시작 버튼도 비활성).
- 종료 후 `draft`와 `message`는 보존된다. 같은 타이머 재시작이 클릭 한 번.
- `cancel()`도 `draft`·`message`를 보존한다.
- `draft`와 `message`는 localStorage에도 저장된다 (§5.3). 리듀서는 순수하게
  유지하고, 저장은 훅이 담당한다.

### 훅 인터페이스

```js
const timer = useCustomTimer({ onFinish })
// { status, draft, remainingMs, message, canStart,
//   setUnit, setMessage, start, pause, resume, cancel }
```

`onFinish(message)`는 `App`에서 알람 재생 + OS 알림 발화로 연결한다.

## 5. 시간 설정 UI (`TimeSpinner`)

### idle

- 3열(시 / 분 / 초). 각 열 위 `▲`, 아래 `▼`.
- 각 숫자는 `<input>`으로 **직접 타이핑 가능**. 숫자 외 문자는 필터링, blur 시
  범위로 clamp하고 2자리 0패딩으로 정규화한다.
- `▲`/`▼` 클릭은 ±1이며 경계에서 순환한다 (시 `23→0`, 분·초 `59→0`, `0→59`).
  순환은 `wrapUnit`, 직접 입력값 자르기는 `clampUnit`으로 서로 다른 함수를 쓴다 —
  타이핑한 `99`가 `39`로 둔갑하면 안 되기 때문이다.
  길게 누르기 반복은 넣지 않는다 — 직접 입력이 있으므로 불필요하다.
- 범위: 시 0–23, 분 0–59, 초 0–59.
- 아래에 알림 문구 입력칸 (1줄, placeholder `알림 문구 (비우면 "타이머 종료")`,
  최대 100자).
- 입력칸 오른쪽 안쪽에 `×` 버튼. **문구가 비어 있지 않을 때만** 표시하며, 누르면
  문구와 저장값을 함께 비운다. 저장 동작을 설명하는 별도 안내 문구는 넣지 않는다
  — `×`가 있으면 값이 남아 있다는 사실과 지우는 방법이 그 자체로 드러난다.
- 하단 `시작` 버튼. 합계 0이면 비활성.

### running / paused

- 설정 박스·스피너·문구칸이 사라지고 **같은 자리에 테두리 없는 숫자**만 남는다.
- 포맷: `H:MM:SS` (시가 0이면 `MM:SS`). `tabular-nums`로 자릿수 흔들림 방지.
- 아래에 `[일시정지]`(paused면 `[재개]`)와 `[취소]` 두 버튼.
- **컨테이너 높이는 고정**한다. idle ↔ running에서 요소가 위아래로 튀지 않게.
- `paused`면 숫자를 보조 색으로 낮춘다.

### 저장

`draft`와 `message`는 localStorage에 저장되어 새로고침·재방문 후에도 유지된다.
기존 알람 소리 설정과 같은 `timer.*` 키 규칙을 따른다.

| 키 | 값 |
| --- | --- |
| `timer.custom.draft` | `{"h":0,"m":25,"s":0}` (JSON) |
| `timer.custom.message` | 문구 문자열 |

- 저장 시점: `draft`·`message`가 바뀔 때 (훅의 `useEffect`).
- 복원 시점: 훅 초기 state 계산 시 1회. 손상된 값이나 범위 밖 값은 무시하고
  기본값(`00:00:00`, 빈 문구)으로 되돌린다. 읽기 함수가 저장소를 건드리지는 않는다 —
  훅이 마운트 직후 정상값으로 덮어쓰기 때문에 굳이 지울 필요가 없다.
- `×` 버튼은 `message`를 비우고 해당 키를 제거한다.
- **실행 중 상태(`status`, `endAt`)는 저장하지 않는다.** 새로고침하면 타이머는
  멈춘 채 설정값만 복원된다.

## 6. OS 알림 (`useOsNotification`)

- **권한 요청 시점**: `시작` 버튼 클릭 핸들러 안에서 `Notification.requestPermission()`.
  사용자 제스처가 있어야 브라우저가 프롬프트를 띄운다.
- 권한이 `denied`이거나 `Notification`이 없으면 타이머는 정상 동작하고, 화면에
  `OS 알림이 차단돼 소리로만 알려요` 안내를 띄운다. 기능을 막지 않는다.
- 발화:

  ```js
  new Notification(message || '타이머 종료', {
    body: '설정한 시간이 끝났어요',
    requireInteraction: true,
  })
  ```

  `requireInteraction`으로 클릭 전까지 알림이 남는다. `onclick`에서
  `window.focus()` 후 `close()`.
- 탭이 포커스된 상태에서도 알림은 **항상** 띄운다. 다른 모니터를 보고 있을 수
  있으므로 포커스 여부로 억제하지 않는다.
### 소리

커스텀 타이머는 **자체 알람 소리를 재생하지 않는다.** 윈도우가 알림을 띄울 때
내는 시스템 알림음으로 충분하다. ⚙ 알람 소리 설정은 50-10 사이클에만 적용된다.

예외 — 권한이 `denied`이거나 `Notification` 미지원이면 OS 알림도, 소리도 없어
아무 신호가 남지 않는다. 이 경우에만 `lib/beep.js`의 `playBeep()`으로 폴백한다. 정상 상태
(`granted`)에서는 앱이 소리를 내지 않는다.

주의: 윈도우 설정에서 알림음을 껐거나 집중 지원(방해 금지)이 켜져 있으면 소리가
나지 않는다. 앱이 통제할 수 없는 영역이므로 수동 검증 항목에 포함한다.
- 제약: HTTPS 또는 localhost에서만 동작한다. dev 서버(localhost)와 배포 환경
  (HTTPS) 모두 충족한다.

## 7. 오디오 — 공유 컨텍스트와 keepalive

### 문제

Chrome은 5분 넘게 숨겨진 탭의 타이머를 1분에 한 번으로 묶는다(intensive
throttling). 조치가 없으면 25분 타이머 알림이 최대 1분 늦는다.

### 해결

페이지가 소리를 내는 동안(`audible`)에는 이 스로틀링이 면제된다. 타이머가
`running`인 동안만 gain 0인 oscillator를 물려 둔다.

```js
useAudioKeepalive(timer.status === 'running')
```

`active`가 false가 되면 oscillator를 정지·해제한다. 대가로 탭에 스피커 아이콘이
뜬다 — 의도된 트레이드오프다.

### 선행 리팩터링

현재 `useAlarmSound`가 `AudioContext`를 내부 ref에 숨기고 있어 keepalive가
접근할 수 없다. `src/lib/audioContext.js`에 싱글턴을 추출한다.

```js
export function getAudioContext()   // 최초 호출 시 생성, 이후 동일 인스턴스
export function resumeAudioContext() // suspended면 resume
```

`useAlarmSound`는 내부 `ctxRef` 관련 코드만 이 함수 호출로 교체한다. **외부 API는
변하지 않으므로** `App`·`SoundSettings`는 수정이 필요 없다.

## 8. 파일 구조

```
src/
  App.jsx                    수정: 탭 상태, 훅 2개 조립, 배경 분기
  components/
    TabBar.jsx               신규: 2개 탭 + 실행 중 ● 표시
    CycleView.jsx            신규: 기존 50-10 화면 마크업 이동 (로직 변경 없음)
    CustomTimerView.jsx      신규: 조립 + 알림 권한 안내
    TimeSpinner.jsx          신규: 시·분·초 스피너 + 직접 입력
    BigButton.jsx            변경 없음
    Clock.jsx                변경 없음
    StatusText.jsx           변경 없음
    SoundSettings.jsx        변경 없음
  hooks/
    useTimerCycle.js         변경 없음
    useCustomTimer.js        신규: 리듀서 + 250ms 틱 + 종료 콜백
    useOsNotification.js     신규: 권한 상태 + 발화
    useAudioKeepalive.js     신규
    useAlarmSound.js         수정: AudioContext 싱글턴 사용 (API 불변)
  lib/
    audioContext.js          신규
    timerMachine.js          신규: 순수 리듀서
    timerStorage.js          신규: localStorage 읽기·쓰기 + 값 검증
    beep.js                  신규: 기본 비프음 (useAlarmSound에서 이동)
    time.js                  추가: formatHMS(ms), clampUnit(직접 입력), wrapUnit(▲▼)
  constants.js               추가: 다크 팔레트, 기본 알림 문구, TICK_MS
```

각 단위의 책임:

| 단위 | 하는 일 | 의존 |
| --- | --- | --- |
| `timerMachine.js` | 전이 계산. 순수. | 없음 |
| `useCustomTimer` | 리듀서 구동, 틱, 종료 콜백 발화, 저장·복원 | `timerMachine`, `timerStorage`, `time` |
| `timerStorage.js` | 저장값 직렬화·검증. 순수 함수 + 얇은 IO | `localStorage` |
| `useOsNotification` | 권한 조회·요청, 알림 발화 | 브라우저 API |
| `useAudioKeepalive` | 스로틀링 면제 유지 | `audioContext` |
| `TimeSpinner` | 값 표시·편집. 상태 없음 (제어 컴포넌트) | 없음 |
| `CustomTimerView` | 위 조각 배치 | 위 전부 |

## 9. 오류 처리

| 상황 | 동작 |
| --- | --- |
| `Notification` 미지원 / 권한 거부 | 안내 문구 표시 + 비프음 폴백. 타이머는 정상 |
| 권한 요청 프롬프트를 닫음 (`default` 유지) | 거부와 동일 취급, 다음 시작 때 다시 요청 |
| `AudioContext` 생성 실패 | keepalive·비프음 건너뜀. 타이머·알림은 정상 |
| 숫자 입력칸에 비정상 값 | blur 시 clamp·정규화. 빈 값은 `00` |
| localStorage 접근 실패 (프라이빗 모드 등) | 저장·복원을 건너뛰고 메모리로만 동작 |
| 저장된 값이 손상·범위 밖 | 무시하고 기본값 사용 (덮어쓰기는 훅이 담당) |
| 시스템 시계가 뒤로 점프 | `endAt` 기준이라 남은 시간이 늘어남. 사용자가 취소로 복구 |
| 탭이 장시간 숨겨져 틱이 늦게 도착 | 도착 즉시 `endAt` 초과를 감지해 발화 (늦되 누락 없음) |

## 10. 테스트 계획

### 자동 (vitest, `environment: 'node'`)

`vitest`를 devDependency로 추가한다. DOM 렌더링 테스트는 넣지 않는다 — 순수 로직을
분리해 뒀으므로 라이브러리 추가 없이 핵심을 덮을 수 있다.

`src/lib/time.test.js`
- `formatHMS`: 0 / 999ms / 정확히 1초 / 59초 / 1분 / 1시간 이상 / 음수 → `00:00`
- `clampUnit` (직접 입력): 범위 밖 값을 0..max로 자름, 숫자 아니면 0
- `wrapUnit` (▲▼): 순환 (`59+1→0`, `0-1→59`, `23+1→0`)

`src/lib/timerMachine.test.js`
- `START`: `endAt === now + 총 ms`, 합계 0이면 무시
- `PAUSE`: `remainingMs` 고정, 이후 시간이 흘러도 불변
- `RESUME`: `endAt === now + remainingMs`
- `CANCEL`: `idle` 복귀, `draft`·`message` 보존
- `TICK`: deadline 이전엔 `running` 유지 / 도달 시 `justFinished` + `idle`
- `TICK`이 deadline을 크게 넘겨 도착해도 정확히 1회만 `justFinished`
- `SET_UNIT`: 순환 및 clamp가 `draft`에 반영

`src/lib/timerStorage.test.js`
- 정상 JSON 왕복 (저장 → 복원 시 동일 값)
- 손상된 JSON, 숫자 아닌 값, 범위 밖 값(`h: 99`, `m: -1`) → 기본값 반환
- 키가 없을 때 기본값 반환

### 수동 (브라우저에서 사용자가 확인)

1. `시작` 클릭 시 알림 권한 프롬프트가 뜨는가
2. 권한 거부 상태에서 안내 문구가 뜨고 소리만 나는가
3. 다른 창을 보는 중 OS 알림이 뜨는가 — 문구가 입력값과 일치하는가
4. 알림 클릭 시 브라우저 창으로 포커스가 오는가
5. 알림이 클릭 전까지 남아 있는가 (`requireInteraction`)
6. 25분 타이머를 걸고 6분 이상 다른 탭에 머문 뒤 오차 확인 (keepalive 검증)
7. 실행 중 탭에 스피커 아이콘이 뜨고, 정지·취소 후 사라지는가
8. 종료 시 윈도우 알림음이 실제로 들리는가 (집중 지원 꺼짐 / 켜짐 각각)
   — 켠 상태에서 소리가 없다면 윈도우 설정 문제이며 앱 결함이 아니다
9. 알림 권한을 차단한 뒤 종료 시 비프음 폴백이 울리는가
10. 다크 탭 ↔ 사이클 탭 전환 시 색 전환이 자연스러운가
11. idle ↔ running 전환에서 숫자 위치가 튀지 않는가
12. 문구·시간을 설정하고 새로고침했을 때 그대로 복원되는가
13. `×` 버튼이 문구가 있을 때만 뜨고, 누른 뒤 새로고침해도 비어 있는가

## 11. 이번 범위에 넣지 않는 것

- 실행 중 상태의 새로고침 복원 (설정값만 복원되고 타이머는 멈춘 상태로 시작)
- 커스텀 타이머 전용 알람 소리 설정 — 윈도우 알림음으로 대체한다. 나중에 필요해지면
  `useAlarmSound`를 타이머별로 분리해 추가한다
- 타이머 프리셋, 이력, 통계
