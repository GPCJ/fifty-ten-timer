# 사용자 지정 타이머 + OS 알림 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 시·분·초로 설정하는 커스텀 타이머를 별도 탭으로 추가하고, 종료 시 사용자 지정 문구를 윈도우 OS 알림으로 띄운다.

**Architecture:** 타이머 전이 로직은 React에 의존하지 않는 순수 리듀서(`lib/timerMachine.js`)에 두고, 훅(`useCustomTimer`)이 이를 구동하며 저장·알림·오디오 같은 부작용을 담당한다. 남은 시간은 감산이 아니라 종료 시각(`endAt`) 기준으로 계산해 드리프트를 없앤다. 두 타이머 훅은 `App`에서 항상 호출되고 탭은 렌더링만 전환한다.

**Tech Stack:** Vite 6, React 19, Tailwind CSS v4, vitest(신규), Web Notifications API, Web Audio API

**설계 문서:** `docs/superpowers/specs/2026-08-22-custom-timer-design.md`

---

## 사전 지식 (이 저장소를 처음 보는 사람을 위해)

- 이 앱은 라우터가 없는 단일 페이지다. `src/App.jsx`가 훅을 호출하고 컴포넌트를 배치하는 조립 지점이다.
- 기존 `src/hooks/useTimerCycle.js`는 250ms마다 `new Date()`를 읽어 실제 시계 기준으로 상태를 전이한다. 새 타이머도 같은 패턴을 따른다.
- Tailwind v4를 `@tailwindcss/vite` 플러그인으로 쓴다. 설정 파일이 없고 `src/index.css`의 `@import "tailwindcss"` 한 줄이 전부다. 임의값은 `bg-[#14161a]` 형태로 클래스에 직접 쓴다. **클래스 문자열은 반드시 소스에 그대로 나타나야 한다** — 문자열을 조립해서 만들면 Tailwind가 감지하지 못한다.
- 테스트가 아직 없다. Task 1에서 vitest를 도입한다.
- 커밋 메시지는 한국어로 쓰되 `feat:`, `test:`, `refactor:`, `docs:` 접두어를 붙인다.

## 파일 구조

| 파일 | 책임 | 상태 |
| --- | --- | --- |
| `src/lib/time.js` | 시간 포맷·단위 계산. 순수 | 수정 (함수 3개 추가) |
| `src/lib/timerMachine.js` | 타이머 상태 전이. 순수 | 신규 |
| `src/lib/timerStorage.js` | 설정값 저장·복원·검증 | 신규 |
| `src/lib/audioContext.js` | `AudioContext` 싱글턴 | 신규 |
| `src/lib/beep.js` | 기본 비프음 재생 | 신규 (`useAlarmSound`에서 이동) |
| `src/hooks/useCustomTimer.js` | 리듀서 구동, 틱, 저장, 종료 콜백 | 신규 |
| `src/hooks/useOsNotification.js` | 알림 권한·발화 | 신규 |
| `src/hooks/useAudioKeepalive.js` | 백그라운드 스로틀링 면제 | 신규 |
| `src/hooks/useAlarmSound.js` | 알람 소리 (50-10 전용) | 수정 (오디오 컨텍스트 공유) |
| `src/components/TimeSpinner.jsx` | 시·분·초 입력 UI. 상태 없음 | 신규 |
| `src/components/CustomTimerView.jsx` | 커스텀 타이머 탭 화면 조립 | 신규 |
| `src/components/TabBar.jsx` | 탭 전환 + 실행 중 표시 | 신규 |
| `src/components/CycleView.jsx` | 기존 50-10 화면 (마크업 이동) | 신규 |
| `src/App.jsx` | 탭 상태, 훅 조립, 배경 분기 | 수정 |
| `src/constants.js` | 상수 | 수정 |
| `src/components/Clock.jsx` | 상단 시계 | 수정 (탭바와 겹치지 않게 위치 조정) |

---

## Task 1: vitest 도입 + 시간 유틸 함수

**Files:**
- Modify: `package.json`
- Modify: `vite.config.js`
- Modify: `src/lib/time.js`
- Test: `src/lib/time.test.js` (신규)

DOM이 필요 없는 순수 함수만 테스트하므로 `environment: 'node'`로 둔다. `@testing-library/react` 같은 렌더링 테스트 도구는 도입하지 않는다.

- [ ] **Step 1: vitest 설치**

```bash
npm install -D vitest@^3
```

- [ ] **Step 2: 스크립트 추가**

`package.json`의 `scripts`를 다음으로 교체한다.

```json
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
```

- [ ] **Step 3: vitest 설정 추가**

`vite.config.js`를 다음으로 교체한다.

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 외부 도구가 쓰는 .omc 폴더는 감시에서 제외 (불필요한 리로드 방지)
    watch: { ignored: ['**/.omc/**'] },
  },
  test: {
    // 순수 함수만 테스트하므로 DOM이 필요 없다
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
```

- [ ] **Step 4: 실패하는 테스트 작성**

`src/lib/time.test.js`를 새로 만든다.

```js
import { describe, it, expect } from 'vitest'
import { formatHMS, clampUnit, wrapUnit } from './time.js'

describe('formatHMS', () => {
  it('0ms는 00:00', () => {
    expect(formatHMS(0)).toBe('00:00')
  })

  it('음수는 00:00으로 바닥을 친다', () => {
    expect(formatHMS(-5000)).toBe('00:00')
  })

  it('남은 밀리초는 올림한다 (1ms 남았으면 아직 1초)', () => {
    expect(formatHMS(1)).toBe('00:01')
    expect(formatHMS(999)).toBe('00:01')
  })

  it('정확히 1초는 00:01', () => {
    expect(formatHMS(1000)).toBe('00:01')
  })

  it('59초와 1분 경계', () => {
    expect(formatHMS(59_000)).toBe('00:59')
    expect(formatHMS(60_000)).toBe('01:00')
  })

  it('1시간 미만이면 시를 표시하지 않는다', () => {
    expect(formatHMS(25 * 60_000)).toBe('25:00')
    expect(formatHMS(59 * 60_000 + 59_000)).toBe('59:59')
  })

  it('1시간 이상이면 H:MM:SS', () => {
    expect(formatHMS(60 * 60_000)).toBe('1:00:00')
    expect(formatHMS(23 * 3600_000 + 59 * 60_000 + 59_000)).toBe('23:59:59')
  })

  it('숫자가 아니거나 무한대면 00:00', () => {
    expect(formatHMS(NaN)).toBe('00:00')
    expect(formatHMS(undefined)).toBe('00:00')
    expect(formatHMS(Infinity)).toBe('00:00')
    expect(formatHMS(-Infinity)).toBe('00:00')
  })
})

describe('clampUnit — 직접 입력용, 범위 밖은 잘라낸다', () => {
  it('범위 안 값은 그대로', () => {
    expect(clampUnit(30, 59)).toBe(30)
  })

  it('최대를 넘으면 최대값', () => {
    expect(clampUnit(99, 59)).toBe(59)
    expect(clampUnit(99, 23)).toBe(23)
  })

  it('음수는 0', () => {
    expect(clampUnit(-1, 59)).toBe(0)
  })

  it('숫자가 아니면 0', () => {
    expect(clampUnit(NaN, 59)).toBe(0)
    expect(clampUnit(undefined, 59)).toBe(0)
  })

  it('소수는 버린다', () => {
    expect(clampUnit(12.9, 59)).toBe(12)
  })
})

describe('wrapUnit — ▲▼용, 경계에서 순환한다', () => {
  it('최대에서 1 올리면 0', () => {
    expect(wrapUnit(60, 59)).toBe(0)
    expect(wrapUnit(24, 23)).toBe(0)
  })

  it('0에서 1 내리면 최대', () => {
    expect(wrapUnit(-1, 59)).toBe(59)
    expect(wrapUnit(-1, 23)).toBe(23)
  })

  it('범위 안 값은 그대로', () => {
    expect(wrapUnit(30, 59)).toBe(30)
  })

  it('숫자가 아니면 0', () => {
    expect(wrapUnit(NaN, 59)).toBe(0)
  })
})
```

- [ ] **Step 5: 테스트가 실패하는지 확인**

Run: `npm test`
Expected: FAIL — `formatHMS`, `clampUnit`, `wrapUnit`이 export되지 않아 import 에러 또는 `is not a function`

- [ ] **Step 6: 구현**

`src/lib/time.js` 끝에 다음을 추가한다. 기존 함수는 건드리지 않는다.

```js
// 남은 ms를 카운트다운 표기로. 1시간 미만이면 MM:SS, 이상이면 H:MM:SS.
// 남은 밀리초는 올림한다 — "1초 남음"이 0으로 보이면 안 되기 때문.
export function formatHMS(ms) {
  // Math.max(0, NaN)은 NaN이라 아래 clamp로는 못 거른다. 반드시 여기서 막는다.
  if (!Number.isFinite(ms)) return '00:00'
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

// 직접 입력한 값을 0..max로 자른다.
export function clampUnit(value, max) {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return 0
  return Math.min(max, Math.max(0, n))
}

// ▲▼ 버튼용. 0..max를 벗어나면 반대쪽 끝으로 순환한다.
export function wrapUnit(value, max) {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return 0
  const size = max + 1
  return ((n % size) + size) % size
}
```

- [ ] **Step 7: 테스트 통과 확인**

Run: `npm test`
Expected: PASS — `time.test.js`의 테스트 전부 통과

- [ ] **Step 8: 커밋**

```bash
git add package.json package-lock.json vite.config.js src/lib/time.js src/lib/time.test.js
git commit -m "test: vitest 도입 + formatHMS·clampUnit·wrapUnit 추가"
```

---

## Task 2: 타이머 상태 머신 (순수 리듀서)

**Files:**
- Create: `src/lib/timerMachine.js`
- Test: `src/lib/timerMachine.test.js`
- Modify: `src/constants.js`

리듀서는 `Date.now()`를 직접 부르지 않고 세 번째 인자 `now`로 받는다. 테스트에서 시간을 고정할 수 있게 하기 위해서다.

- [ ] **Step 1: 상수 추가**

`src/constants.js` 끝에 추가한다.

```js
// 커스텀 타이머 틱 주기 (ms). useTimerCycle과 동일하게 맞춘다.
export const TICK_MS = 250

// 알림 문구를 비워 두었을 때 쓰는 기본 제목과 본문.
export const DEFAULT_NOTIFICATION_TITLE = '타이머 종료'
export const NOTIFICATION_BODY = '설정한 시간이 끝났어요'

// 알림 문구 최대 길이.
export const MAX_MESSAGE_LENGTH = 100
```

- [ ] **Step 2: 실패하는 테스트 작성**

`src/lib/timerMachine.test.js`를 새로 만든다.

```js
import { describe, it, expect } from 'vitest'
import {
  createInitialState,
  draftToMs,
  timerReducer,
  MAX_UNIT,
  canStart,
  isActive,
} from './timerMachine.js'

const T0 = 1_700_000_000_000 // 임의의 고정 시각

function withDraft(h, m, s) {
  return createInitialState({ draft: { h, m, s } })
}

describe('draftToMs', () => {
  it('시·분·초를 밀리초로 환산한다', () => {
    expect(draftToMs({ h: 0, m: 0, s: 0 })).toBe(0)
    expect(draftToMs({ h: 0, m: 25, s: 0 })).toBe(25 * 60_000)
    expect(draftToMs({ h: 1, m: 2, s: 3 })).toBe(3_723_000)
  })

  it('최대값 23:59:59는 86,399,000ms', () => {
    expect(draftToMs({ h: 23, m: 59, s: 59 })).toBe(86_399_000)
  })
})

describe('createInitialState', () => {
  it('기본값은 idle에 00:00:00, 빈 문구', () => {
    const s = createInitialState()
    expect(s.status).toBe('idle')
    expect(s.draft).toEqual({ h: 0, m: 0, s: 0 })
    expect(s.message).toBe('')
    expect(s.endAt).toBeNull()
    expect(s.justFinished).toBe(false)
  })

  it('덮어쓸 값을 받는다', () => {
    const s = createInitialState({ draft: { h: 0, m: 5, s: 0 }, message: '휴식' })
    expect(s.draft).toEqual({ h: 0, m: 5, s: 0 })
    expect(s.message).toBe('휴식')
  })
})

describe('START', () => {
  it('endAt을 now + 총 시간으로 잡고 running이 된다', () => {
    const next = timerReducer(withDraft(0, 25, 0), { type: 'START' }, T0)
    expect(next.status).toBe('running')
    expect(next.endAt).toBe(T0 + 25 * 60_000)
    expect(next.remainingMs).toBe(25 * 60_000)
  })

  it('합계가 0이면 무시한다 (같은 state 참조를 그대로 돌려준다)', () => {
    const state = withDraft(0, 0, 0)
    expect(timerReducer(state, { type: 'START' }, T0)).toBe(state)
  })

  it('이미 running이면 무시한다', () => {
    const running = timerReducer(withDraft(0, 1, 0), { type: 'START' }, T0)
    expect(timerReducer(running, { type: 'START' }, T0 + 5)).toBe(running)
  })

  it('draft가 비유한값이면 무시한다 (같은 state 참조를 그대로 돌려준다)', () => {
    const state = withDraft(NaN, 0, 0)
    expect(timerReducer(state, { type: 'START' }, T0)).toBe(state)
  })
})

describe('PAUSE / RESUME', () => {
  it('PAUSE는 남은 시간을 고정하고 endAt을 지운다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 60_000)
    expect(paused.status).toBe('paused')
    expect(paused.endAt).toBeNull()
    expect(paused.remainingMs).toBe(9 * 60_000)
  })

  it('일시정지 중에는 시간이 흘러도 남은 시간이 그대로다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 60_000)
    const ticked = timerReducer(paused, { type: 'TICK' }, T0 + 600_000)
    expect(ticked.remainingMs).toBe(9 * 60_000)
    expect(ticked.status).toBe('paused')
  })

  it('RESUME은 남은 시간만큼 새 endAt을 잡는다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 60_000)
    const resumed = timerReducer(paused, { type: 'RESUME' }, T0 + 3_600_000)
    expect(resumed.status).toBe('running')
    expect(resumed.endAt).toBe(T0 + 3_600_000 + 9 * 60_000)
  })

  it('running이 아닐 때 PAUSE는 무시된다', () => {
    const idle = withDraft(0, 10, 0)
    expect(timerReducer(idle, { type: 'PAUSE' }, T0)).toBe(idle)
  })

  it('paused가 아닐 때 RESUME은 무시된다', () => {
    const idle = withDraft(0, 10, 0)
    expect(timerReducer(idle, { type: 'RESUME' }, T0)).toBe(idle)
  })

  it('정확히 마감 시각에 PAUSE하면 idle + justFinished로 처리한다', () => {
    const running = timerReducer(withDraft(0, 0, 5), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 5000)
    expect(paused.status).toBe('idle')
    expect(paused.endAt).toBeNull()
    expect(paused.remainingMs).toBe(0)
    expect(paused.justFinished).toBe(true)
  })

  it('마감을 지난 뒤 PAUSE해도 idle + justFinished로 처리한다', () => {
    const running = timerReducer(withDraft(0, 0, 5), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 600_000)
    expect(paused.status).toBe('idle')
    expect(paused.justFinished).toBe(true)
  })
})

describe('CANCEL', () => {
  it('idle로 돌아가되 draft와 문구는 남긴다', () => {
    let s = createInitialState({ draft: { h: 0, m: 10, s: 0 }, message: '퇴근' })
    s = timerReducer(s, { type: 'START' }, T0)
    const cancelled = timerReducer(s, { type: 'CANCEL' }, T0 + 1000)
    expect(cancelled.status).toBe('idle')
    expect(cancelled.endAt).toBeNull()
    expect(cancelled.remainingMs).toBe(0)
    expect(cancelled.draft).toEqual({ h: 0, m: 10, s: 0 })
    expect(cancelled.message).toBe('퇴근')
    expect(cancelled.justFinished).toBe(false)
  })

  it('이미 idle이면 무시한다', () => {
    const idle = withDraft(0, 10, 0)
    expect(timerReducer(idle, { type: 'CANCEL' }, T0)).toBe(idle)
  })

  it('paused 상태에서도 idle로 돌아가며 draft와 문구를 보존한다', () => {
    let s = createInitialState({ draft: { h: 0, m: 20, s: 0 }, message: '집중' })
    s = timerReducer(s, { type: 'START' }, T0)
    s = timerReducer(s, { type: 'PAUSE' }, T0 + 1000)
    const cancelled = timerReducer(s, { type: 'CANCEL' }, T0 + 2000)
    expect(cancelled.status).toBe('idle')
    expect(cancelled.draft).toEqual({ h: 0, m: 20, s: 0 })
    expect(cancelled.message).toBe('집중')
  })
})

describe('TICK', () => {
  it('종료 전에는 남은 시간만 갱신한다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    const ticked = timerReducer(running, { type: 'TICK' }, T0 + 250)
    expect(ticked.status).toBe('running')
    expect(ticked.remainingMs).toBe(10 * 60_000 - 250)
    expect(ticked.justFinished).toBe(false)
  })

  it('종료 시각에 도달하면 idle + justFinished', () => {
    const running = timerReducer(withDraft(0, 0, 5), { type: 'START' }, T0)
    const done = timerReducer(running, { type: 'TICK' }, T0 + 5000)
    expect(done.status).toBe('idle')
    expect(done.justFinished).toBe(true)
    expect(done.remainingMs).toBe(0)
    expect(done.endAt).toBeNull()
  })

  it('종료 후에도 draft와 문구는 남는다', () => {
    let s = createInitialState({ draft: { h: 0, m: 0, s: 5 }, message: '스트레칭' })
    s = timerReducer(s, { type: 'START' }, T0)
    const done = timerReducer(s, { type: 'TICK' }, T0 + 5000)
    expect(done.draft).toEqual({ h: 0, m: 0, s: 5 })
    expect(done.message).toBe('스트레칭')
  })

  it('틱이 한참 늦게 도착해도 종료는 정확히 한 번만 일어난다', () => {
    const running = timerReducer(withDraft(0, 0, 5), { type: 'START' }, T0)
    const done = timerReducer(running, { type: 'TICK' }, T0 + 600_000)
    expect(done.justFinished).toBe(true)

    // 종료 처리 후에는 더 이상 running이 아니므로 TICK이 무시된다
    const consumed = timerReducer(done, { type: 'CONSUME_FINISH' }, T0 + 600_000)
    const again = timerReducer(consumed, { type: 'TICK' }, T0 + 700_000)
    expect(again.justFinished).toBe(false)
    expect(again).toBe(consumed)
  })
})

describe('시계가 뒤로 갈 때 (TICK)', () => {
  it('마감 전에 시계가 뒤로 가면 남은 시간이 늘어난다 (드리프트 없음의 대가)', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    const ticked = timerReducer(running, { type: 'TICK' }, T0 - 60_000)
    expect(ticked.status).toBe('running')
    expect(ticked.remainingMs).toBe(10 * 60_000 + 60_000)
  })
})

describe('CONSUME_FINISH', () => {
  it('플래그를 내린다', () => {
    const running = timerReducer(withDraft(0, 0, 1), { type: 'START' }, T0)
    const done = timerReducer(running, { type: 'TICK' }, T0 + 1000)
    const consumed = timerReducer(done, { type: 'CONSUME_FINISH' }, T0 + 1000)
    expect(consumed.justFinished).toBe(false)
  })

  it('두 번째 호출은 같은 state 참조를 그대로 돌려준다', () => {
    const running = timerReducer(withDraft(0, 0, 1), { type: 'START' }, T0)
    const done = timerReducer(running, { type: 'TICK' }, T0 + 1000)
    const consumed = timerReducer(done, { type: 'CONSUME_FINISH' }, T0 + 1000)
    const consumedAgain = timerReducer(consumed, { type: 'CONSUME_FINISH' }, T0 + 1000)
    expect(consumedAgain).toBe(consumed)
  })
})

describe('SET_UNIT — 직접 입력', () => {
  it('범위 밖 값은 잘라낸다', () => {
    const s = timerReducer(withDraft(0, 0, 0), { type: 'SET_UNIT', unit: 'm', value: 99 }, T0)
    expect(s.draft.m).toBe(59)
  })

  it('시는 23이 최대다', () => {
    const s = timerReducer(withDraft(0, 0, 0), { type: 'SET_UNIT', unit: 'h', value: 40 }, T0)
    expect(s.draft.h).toBe(23)
  })

  it('running 중에는 무시한다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    expect(timerReducer(running, { type: 'SET_UNIT', unit: 'm', value: 5 }, T0)).toBe(running)
  })

  it('이미 같은 값이면 같은 state 참조를 그대로 돌려준다', () => {
    const state = withDraft(0, 5, 0)
    expect(timerReducer(state, { type: 'SET_UNIT', unit: 'm', value: 5 }, T0)).toBe(state)
  })
})

describe('STEP_UNIT — ▲▼', () => {
  it('최대에서 올리면 0으로 순환한다', () => {
    const s = timerReducer(withDraft(0, 59, 0), { type: 'STEP_UNIT', unit: 'm', delta: 1 }, T0)
    expect(s.draft.m).toBe(0)
  })

  it('0에서 내리면 최대로 순환한다', () => {
    const s = timerReducer(withDraft(0, 0, 0), { type: 'STEP_UNIT', unit: 's', delta: -1 }, T0)
    expect(s.draft.s).toBe(59)
  })

  it('시는 23에서 0으로 순환한다', () => {
    const s = timerReducer(withDraft(23, 0, 0), { type: 'STEP_UNIT', unit: 'h', delta: 1 }, T0)
    expect(s.draft.h).toBe(0)
  })

  it('다른 단위는 건드리지 않는다', () => {
    const s = timerReducer(withDraft(1, 30, 45), { type: 'STEP_UNIT', unit: 'm', delta: 1 }, T0)
    expect(s.draft).toEqual({ h: 1, m: 31, s: 45 })
  })

  it('running 중에는 무시한다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    expect(timerReducer(running, { type: 'STEP_UNIT', unit: 'm', delta: 1 }, T0)).toBe(running)
  })

  it('delta가 ±1을 벗어나도 두 번 모듈로 연산으로 올바르게 순환한다', () => {
    const s = timerReducer(withDraft(0, 0, 0), { type: 'STEP_UNIT', unit: 'm', delta: -70 }, T0)
    expect(s.draft.m).toBe(50)
  })

  it('delta가 0이면 같은 state 참조를 그대로 돌려준다', () => {
    const state = withDraft(0, 10, 0)
    expect(timerReducer(state, { type: 'STEP_UNIT', unit: 'm', delta: 0 }, T0)).toBe(state)
  })

  it('한 바퀴를 꽉 채워 돌아오면 같은 state 참조를 그대로 돌려준다', () => {
    const state = withDraft(0, 10, 0)
    expect(timerReducer(state, { type: 'STEP_UNIT', unit: 'm', delta: 60 }, T0)).toBe(state)
  })
})

describe('SET_MESSAGE', () => {
  it('문구를 설정한다', () => {
    const s = timerReducer(createInitialState(), { type: 'SET_MESSAGE', value: '회의 시작' }, T0)
    expect(s.message).toBe('회의 시작')
  })

  it('최대 길이를 넘으면 자른다', () => {
    const long = 'ㄱ'.repeat(200)
    const s = timerReducer(createInitialState(), { type: 'SET_MESSAGE', value: long }, T0)
    expect(s.message).toHaveLength(100)
  })

  it('running 중에는 무시한다', () => {
    const running = timerReducer(withDraft(0, 10, 0), { type: 'START' }, T0)
    expect(timerReducer(running, { type: 'SET_MESSAGE', value: '변경' }, T0)).toBe(running)
  })

  it('문자열이 아니면 빈 문자열로 저장한다', () => {
    const s = timerReducer(createInitialState(), { type: 'SET_MESSAGE', value: undefined }, T0)
    expect(s.message).toBe('')
  })

  it('코드 포인트 경계에서 자른다 (이모지가 반쪽으로 남지 않는다)', () => {
    const raw = 'ㄱ'.repeat(99) + '🎉'
    const s = timerReducer(createInitialState(), { type: 'SET_MESSAGE', value: raw }, T0)
    const chars = [...s.message]
    expect(chars).toHaveLength(100)
    expect(chars[99]).toBe('🎉')
  })
})

describe('MAX_UNIT', () => {
  it('시 23, 분 59, 초 59', () => {
    expect(MAX_UNIT).toEqual({ h: 23, m: 59, s: 59 })
  })
})

describe('알 수 없는 액션', () => {
  it('state를 그대로 돌려준다', () => {
    const state = createInitialState()
    expect(timerReducer(state, { type: 'NOPE' }, T0)).toBe(state)
  })
})

describe('canStart', () => {
  it('draft 합계가 0이면 false', () => {
    expect(canStart(withDraft(0, 0, 0))).toBe(false)
  })

  it('draft가 비유한값이면 false', () => {
    expect(canStart(withDraft(NaN, 0, 0))).toBe(false)
  })

  it('running이면 false', () => {
    const running = timerReducer(withDraft(0, 1, 0), { type: 'START' }, T0)
    expect(canStart(running)).toBe(false)
  })

  it('paused면 false', () => {
    const running = timerReducer(withDraft(0, 1, 0), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 1000)
    expect(canStart(paused)).toBe(false)
  })

  it('idle이고 draft 합계가 양수면 true', () => {
    expect(canStart(withDraft(0, 1, 0))).toBe(true)
  })
})

describe('isActive', () => {
  it('running이면 true', () => {
    const running = timerReducer(withDraft(0, 1, 0), { type: 'START' }, T0)
    expect(isActive(running)).toBe(true)
  })

  it('paused면 true', () => {
    const running = timerReducer(withDraft(0, 1, 0), { type: 'START' }, T0)
    const paused = timerReducer(running, { type: 'PAUSE' }, T0 + 1000)
    expect(isActive(paused)).toBe(true)
  })

  it('idle이면 false', () => {
    expect(isActive(withDraft(0, 0, 0))).toBe(false)
  })
})
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `npm test`
Expected: FAIL — `src/lib/timerMachine.js`가 없어 import 실패

- [ ] **Step 4: 구현**

`src/lib/timerMachine.js`를 새로 만든다.

```js
import { clampUnit, wrapUnit } from './time.js'
import { MAX_MESSAGE_LENGTH } from '../constants.js'

// 각 단위의 최대값. 시는 하루를 넘기지 않는다.
// 키 순서(h, m, s)가 곧 표시 순서다 — TimeSpinner가 Object.keys(MAX_UNIT)로 컬럼을 그린다.
export const MAX_UNIT = { h: 23, m: 59, s: 59 }

// 상태 모양
//   status      'idle' | 'running' | 'paused'
//   draft       설정 중인 시·분·초. running 중에도 보존된다.
//   endAt       running일 때의 종료 시각(epoch ms). 그 외에는 null.
//   remainingMs 표시용 남은 시간. running이면 틱마다 갱신, paused면 고정.
//   message     알림에 띄울 문구
//   justFinished 방금 종료됐다는 1회성 신호. 훅이 소비한다.
export function createInitialState({ draft, message } = {}) {
  return {
    status: 'idle',
    draft: draft ?? { h: 0, m: 0, s: 0 },
    endAt: null,
    remainingMs: 0,
    message: message ?? '',
    justFinished: false,
  }
}

export function draftToMs(draft) {
  return ((draft.h * 60 + draft.m) * 60 + draft.s) * 1000
}

// 파생 상태. 리듀서와 같은 판단 기준을 쓰도록 여기 둔다 —
// 뷰가 따로 계산하면 START 가드와 어긋날 수 있다.
export function canStart(state) {
  return state.status === 'idle' && draftToMs(state.draft) > 0
}

export function isActive(state) {
  return state.status === 'running' || state.status === 'paused'
}

// 순수 함수. 부작용 없음. 현재 시각은 반드시 인자로 받는다.
// 변화가 없는 경우 같은 state 참조를 그대로 돌려줘서 불필요한 리렌더를 막는다.
export function timerReducer(state, action, now) {
  switch (action.type) {
    case 'START': {
      if (!canStart(state)) return state
      return {
        ...state,
        status: 'running',
        endAt: now + draftToMs(state.draft),
        remainingMs: draftToMs(state.draft),
      }
    }

    case 'PAUSE': {
      if (state.status !== 'running') return state
      const remaining = state.endAt - now
      // 마지막 틱 직전에 일시정지가 들어오면 이미 종료 시각을 넘긴 상태다.
      // 여기서 종료로 처리하지 않으면 알람이 통째로 사라진다.
      if (remaining <= 0) {
        return { ...state, status: 'idle', endAt: null, remainingMs: 0, justFinished: true }
      }
      return { ...state, status: 'paused', endAt: null, remainingMs: remaining }
    }

    case 'RESUME': {
      if (state.status !== 'paused') return state
      return { ...state, status: 'running', endAt: now + state.remainingMs }
    }

    case 'CANCEL': {
      if (state.status === 'idle') return state
      return { ...state, status: 'idle', endAt: null, remainingMs: 0, justFinished: false }
    }

    case 'TICK': {
      if (state.status !== 'running') return state
      // 벽시계 기준 계산이다: 시스템 시계가 뒤로 가면 남은 시간이 늘어난다.
      // 절전·최대절전 후 재개 시 정확히 맞아떨어지게 하려고 받아들이는 대가다.
      const remaining = state.endAt - now
      if (remaining > 0) return { ...state, remainingMs: remaining }
      // 틱이 늦게 도착해 한참 지났더라도 여기서 한 번만 종료 처리된다.
      // status가 idle이 되므로 이후 TICK은 위 가드에 걸려 무시된다.
      return { ...state, status: 'idle', endAt: null, remainingMs: 0, justFinished: true }
    }

    case 'CONSUME_FINISH': {
      if (!state.justFinished) return state
      return { ...state, justFinished: false }
    }

    case 'SET_UNIT': {
      if (state.status !== 'idle') return state
      const next = clampUnit(action.value, MAX_UNIT[action.unit])
      if (next === state.draft[action.unit]) return state
      return { ...state, draft: { ...state.draft, [action.unit]: next } }
    }

    case 'STEP_UNIT': {
      if (state.status !== 'idle') return state
      const current = state.draft[action.unit]
      const next = wrapUnit(current + action.delta, MAX_UNIT[action.unit])
      if (next === current) return state
      return { ...state, draft: { ...state.draft, [action.unit]: next } }
    }

    case 'SET_MESSAGE': {
      if (state.status !== 'idle') return state
      // 문자열이 아니면 빈 값으로. 자를 때는 코드 포인트 단위로 잘라
      // 이모지가 반쪽만 남지 않게 한다.
      const raw = typeof action.value === 'string' ? action.value : ''
      const next = [...raw].slice(0, MAX_MESSAGE_LENGTH).join('')
      if (next === state.message) return state
      return { ...state, message: next }
    }

    default:
      return state
  }
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `npm test`
Expected: PASS — `time.test.js`와 `timerMachine.test.js` 전부 통과

- [ ] **Step 6: 커밋**

```bash
git add src/constants.js src/lib/timerMachine.js src/lib/timerMachine.test.js
git commit -m "feat: 커스텀 타이머 상태 머신 (순수 리듀서)"
```

---

## Task 3: 설정값 저장·복원

**Files:**
- Create: `src/lib/timerStorage.js`
- Test: `src/lib/timerStorage.test.js`

`localStorage`에 직접 붙으면 `environment: 'node'`에서 테스트할 수 없다. 그래서 모든 함수가 저장소 객체를 인자로 받고, 생략하면 실제 `localStorage`를 쓴다. 테스트는 가짜 저장소를 넘긴다.

- [ ] **Step 1: 실패하는 테스트 작성**

`src/lib/timerStorage.test.js`를 새로 만든다.

```js
import { describe, it, expect } from 'vitest'
import {
  KEY_DRAFT,
  KEY_MESSAGE,
  readDraft,
  writeDraft,
  readMessage,
  writeMessage,
} from './timerStorage.js'
import { MAX_MESSAGE_LENGTH } from '../constants.js'

// localStorage와 같은 모양의 가짜 저장소
function fakeStore(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  }
}

// 항상 예외를 던지는 저장소 (프라이빗 모드 흉내)
const throwingStore = {
  getItem() { throw new Error('denied') },
  setItem() { throw new Error('denied') },
  removeItem() { throw new Error('denied') },
}

const DEFAULT_DRAFT = { h: 0, m: 0, s: 0 }

describe('readDraft', () => {
  it('저장된 값을 읽는다', () => {
    const store = fakeStore({ [KEY_DRAFT]: '{"h":1,"m":25,"s":30}' })
    expect(readDraft(store)).toEqual({ h: 1, m: 25, s: 30 })
  })

  it('키가 없으면 기본값', () => {
    expect(readDraft(fakeStore())).toEqual(DEFAULT_DRAFT)
  })

  it('JSON이 깨졌으면 기본값', () => {
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '{oops' }))).toEqual(DEFAULT_DRAFT)
  })

  it('숫자가 아닌 값이 섞였으면 기본값', () => {
    const store = fakeStore({ [KEY_DRAFT]: '{"h":"a","m":10,"s":0}' })
    expect(readDraft(store)).toEqual(DEFAULT_DRAFT)
  })

  it('범위를 벗어난 값이면 기본값', () => {
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '{"h":99,"m":0,"s":0}' }))).toEqual(DEFAULT_DRAFT)
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '{"h":0,"m":-1,"s":0}' }))).toEqual(DEFAULT_DRAFT)
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '{"h":0,"m":0,"s":60}' }))).toEqual(DEFAULT_DRAFT)
  })

  it('필드가 빠졌으면 기본값', () => {
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '{"h":1}' }))).toEqual(DEFAULT_DRAFT)
  })

  it('저장소가 예외를 던져도 기본값을 돌려주고 터지지 않는다', () => {
    expect(readDraft(throwingStore)).toEqual(DEFAULT_DRAFT)
  })

  it('저장소가 없으면 기본값', () => {
    expect(readDraft(null)).toEqual(DEFAULT_DRAFT)
  })

  it('JSON이 null/배열/숫자로 파싱되면 기본값', () => {
    expect(readDraft(fakeStore({ [KEY_DRAFT]: 'null' }))).toEqual(DEFAULT_DRAFT)
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '[1,2,3]' }))).toEqual(DEFAULT_DRAFT)
    expect(readDraft(fakeStore({ [KEY_DRAFT]: '42' }))).toEqual(DEFAULT_DRAFT)
  })

  describe('기본값 경로마다 매번 새로운 객체를 돌려준다', () => {
    const cases = {
      '저장소가 없음(null)': () => null,
      '빈 저장소(키 없음)': () => fakeStore(),
      '잘못된 draft가 저장됨': () => fakeStore({ [KEY_DRAFT]: '{"h":99,"m":0,"s":0}' }),
      '저장소가 예외를 던짐': () => throwingStore,
    }

    for (const [name, makeStore] of Object.entries(cases)) {
      it(`${name} - 반환값을 고쳐도 다음 읽기에 영향 없다`, () => {
        const store = makeStore()
        const first = readDraft(store)
        const second = readDraft(store)
        expect(first).not.toBe(second)
        first.h = 99
        expect(readDraft(store)).toEqual(DEFAULT_DRAFT)
      })
    }
  })
})

describe('writeDraft', () => {
  it('저장 후 읽으면 같은 값이 나온다', () => {
    const store = fakeStore()
    writeDraft({ h: 2, m: 3, s: 4 }, store)
    expect(readDraft(store)).toEqual({ h: 2, m: 3, s: 4 })
  })

  it('저장소가 예외를 던져도 터지지 않는다', () => {
    expect(() => writeDraft({ h: 0, m: 1, s: 0 }, throwingStore)).not.toThrow()
  })

  it('여분의 키는 저장하지 않는다', () => {
    const store = fakeStore()
    writeDraft({ h: 1, m: 2, s: 3, evil: 'x' }, store)
    expect(store._map.get(KEY_DRAFT)).toBe('{"h":1,"m":2,"s":3}')
  })

  it('draft가 undefined면 호출자 버그로 보고 예외를 던진다', () => {
    const store = fakeStore()
    expect(() => writeDraft(undefined, store)).toThrow()
  })
})

describe('readMessage / writeMessage', () => {
  it('저장 후 읽으면 같은 값', () => {
    const store = fakeStore()
    writeMessage('퇴근 준비', store)
    expect(readMessage(store)).toBe('퇴근 준비')
  })

  it('키가 없으면 빈 문자열', () => {
    expect(readMessage(fakeStore())).toBe('')
  })

  it('빈 문자열을 저장하면 키를 지운다', () => {
    const store = fakeStore({ [KEY_MESSAGE]: '이전 값' })
    writeMessage('', store)
    expect(store._map.has(KEY_MESSAGE)).toBe(false)
    expect(readMessage(store)).toBe('')
  })

  it('저장소가 예외를 던져도 터지지 않는다', () => {
    expect(readMessage(throwingStore)).toBe('')
    expect(() => writeMessage('x', throwingStore)).not.toThrow()
  })

  it('저장된 값이 문자열이 아니면 빈 문자열 (숫자 - catch로 걸러짐)', () => {
    const store = { getItem: () => 12345, setItem: () => {}, removeItem: () => {} }
    expect(readMessage(store)).toBe('')
  })

  it('저장된 값이 이터러블 비문자열이면 빈 문자열 (배열 - typeof 가드로 걸러짐)', () => {
    // 배열은 이터러블이라 [...raw]가 예외 없이 성공한다.
    // typeof 가드가 없으면 catch를 거치지 않고 'xyz'가 그대로 반환된다.
    const store = { getItem: () => ['x', 'y', 'z'], setItem: () => {}, removeItem: () => {} }
    expect(readMessage(store)).toBe('')
  })

  it('빈 문자열이 저장돼 있으면 그대로 빈 문자열을 돌려준다', () => {
    const store = fakeStore({ [KEY_MESSAGE]: '' })
    expect(readMessage(store)).toBe('')
  })

  it('길이 제한을 넘는 값은 코드포인트 기준으로 자르고 서로게이트 쌍을 반으로 자르지 않는다', () => {
    const longMessage = 'a'.repeat(MAX_MESSAGE_LENGTH - 1) + '😀' + 'z'.repeat(20)
    const store = fakeStore({ [KEY_MESSAGE]: longMessage })
    expect(readMessage(store)).toBe('a'.repeat(MAX_MESSAGE_LENGTH - 1) + '😀')
  })

  it('null을 저장하면 문자열 "null" 대신 키를 지운다', () => {
    const store = fakeStore({ [KEY_MESSAGE]: '이전 값' })
    writeMessage(null, store)
    expect(store._map.has(KEY_MESSAGE)).toBe(false)
    expect(readMessage(store)).toBe('')
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test`
Expected: FAIL — `src/lib/timerStorage.js`가 없어 import 실패

- [ ] **Step 3: 구현**

`src/lib/timerStorage.js`를 새로 만든다.

```js
import { MAX_UNIT } from './timerMachine.js'
import { MAX_MESSAGE_LENGTH } from '../constants.js'

// 기존 알람 소리 설정(timer.alarmSound.*)과 같은 접두어 규칙을 따른다.
export const KEY_DRAFT = 'timer.custom.draft'
export const KEY_MESSAGE = 'timer.custom.message'

const DEFAULT_DRAFT = { h: 0, m: 0, s: 0 }

// 저장소를 명시하지 않으면 실제 localStorage를 쓴다.
// 프라이빗 모드나 사이트 데이터 차단 환경에서는 접근 자체가 예외를 던지므로
// 여기서부터 방어한다. 실패하면 저장 기능만 조용히 꺼지고 앱은 정상 동작한다.
function defaultStore() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

// 저장 실패는 한 번만 알린다. 훅이 값이 바뀔 때마다 쓰기 때문에
// 용량이 차 있으면 경고가 끝없이 쌓인다.
let warned = false

function warnWriteFailure(e) {
  if (warned) return
  warned = true
  console.warn('타이머 설정을 저장하지 못했습니다.', e)
}

function isValidUnit(value, max) {
  return Number.isInteger(value) && value >= 0 && value <= max
}

function isValidDraft(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    isValidUnit(value.h, MAX_UNIT.h) &&
    isValidUnit(value.m, MAX_UNIT.m) &&
    isValidUnit(value.s, MAX_UNIT.s)
  )
}

export function readDraft(store = defaultStore()) {
  if (!store) return { ...DEFAULT_DRAFT }
  try {
    const raw = store.getItem(KEY_DRAFT)
    if (!raw) return { ...DEFAULT_DRAFT }
    const parsed = JSON.parse(raw)
    if (!isValidDraft(parsed)) {
      return { ...DEFAULT_DRAFT }
    }
    return { h: parsed.h, m: parsed.m, s: parsed.s }
  } catch {
    return { ...DEFAULT_DRAFT }
  }
}

export function writeDraft(draft, store = defaultStore()) {
  // 직렬화는 try 밖·guard 위에서 — 여기서 터진다면 저장소 문제가 아니라
  // 호출자 버그이고, 환경에 관계없이 항상 터져야 한다.
  const json = JSON.stringify({ h: draft.h, m: draft.m, s: draft.s })
  if (!store) return
  try {
    store.setItem(KEY_DRAFT, json)
  } catch (e) {
    warnWriteFailure(e)
  }
}

export function readMessage(store = defaultStore()) {
  if (!store) return ''
  try {
    const raw = store.getItem(KEY_MESSAGE)
    // 저장값은 손댈 수 있는 입력이다. 리듀서와 같은 한도로 잘라서 돌려준다.
    if (typeof raw !== 'string') return ''
    return [...raw].slice(0, MAX_MESSAGE_LENGTH).join('')
  } catch {
    return ''
  }
}

export function writeMessage(message, store = defaultStore()) {
  if (!store) return
  try {
    if (!message) store.removeItem(KEY_MESSAGE)
    else store.setItem(KEY_MESSAGE, message)
  } catch (e) {
    warnWriteFailure(e)
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npm test`
Expected: PASS — 3개 테스트 파일 전부 통과

- [ ] **Step 5: 커밋**

```bash
git add src/lib/timerStorage.js src/lib/timerStorage.test.js
git commit -m "feat: 커스텀 타이머 설정값 localStorage 저장·검증"
```

---

## Task 4: AudioContext 싱글턴 추출

**Files:**
- Create: `src/lib/audioContext.js`
- Create: `src/lib/beep.js`
- Modify: `src/hooks/useAlarmSound.js`

`useAlarmSound`가 `AudioContext`를 내부 ref에 숨기고 있어 keepalive(Task 5)와 비프음 폴백(Task 7)이 쓸 수 없다. 싱글턴으로 꺼내되 **`useAlarmSound`의 외부 API는 그대로 둔다** — `App.jsx`와 `SoundSettings.jsx`는 수정할 필요가 없다.

이 태스크는 순수 리팩터링이라 새 테스트를 쓰지 않는다. 브라우저 API에 직접 의존하므로 `environment: 'node'`에서 의미 있는 테스트를 만들 수 없다. 동작 확인은 Step 5의 수동 확인으로 대신한다.

- [ ] **Step 1: 싱글턴 모듈 작성**

`src/lib/audioContext.js`를 새로 만든다.

```js
// AudioContext는 브라우저당 개수 제한이 있어 하나만 만들어 공유한다.
// 알람 비프음과 백그라운드 keepalive가 같은 컨텍스트를 쓴다.
let ctx = null

// 주의: 조회 함수가 아니라 "없으면 만든다"까지 하는 함수다.
// "비프음을 낼 수 있나?"를 판단하려고 호출하면 판단 자체가 컨텍스트를 만든다.
// 생성 실패는 캐시하지 않는다 — 일시적 실패였다면 다음 호출에서 회복되는 편이 낫다.
export function getAudioContext() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  try {
    ctx = new AudioCtx()
  } catch {
    ctx = null
  }
  return ctx
}

// 브라우저 자동재생 정책: 사용자 제스처 시점에 컨텍스트를 깨워 둬야 한다.
export function resumeAudioContext() {
  const c = getAudioContext()
  if (c && c.state === 'suspended') c.resume()
  return c
}
```

- [ ] **Step 2: 비프음 모듈 작성**

`src/lib/beep.js`를 새로 만든다. 코드는 기존 `useAlarmSound.js`의 `playBeep`을 그대로 옮기고 컨텍스트만 싱글턴에서 가져오게 바꾼 것이다.

```js
import { getAudioContext } from './audioContext.js'

// 기본 알람: 사용자가 파일을 올리지 않았을 때 Web Audio로 비프음을 생성한다.
// 세 번 짧게 "삑-삑-삑".
export function playBeep() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    const start = now + i * 0.4
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.32)
  }
}
```

- [ ] **Step 3: `useAlarmSound` 수정**

`src/hooks/useAlarmSound.js`에서 세 군데를 바꾼다.

1. 파일 상단 import를 다음으로 교체한다 (기존 `import { useCallback, useRef, useState } from 'react'` 줄 아래에 추가).

```js
import { useCallback, useRef, useState } from 'react'
import { resumeAudioContext, getAudioContext } from '../lib/audioContext.js'
import { playBeep } from '../lib/beep.js'
```

2. 파일 안의 `function playBeep(ctx) { ... }` 정의 **전체를 삭제한다** (`src/lib/beep.js`로 옮겼다).

3. 훅 본문에서 `ctxRef` 관련 코드를 교체한다. 아래 세 조각을 그대로 바꾼다.

기존:
```js
  const ctxRef = useRef(null)
  const audioRef = useRef(null)
```
교체:
```js
  const audioRef = useRef(null)
```

기존:
```js
  const unlock = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (AudioCtx) ctxRef.current = new AudioCtx()
    }
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume()
    }
  }, [])
```
교체:
```js
  const unlock = useCallback(() => {
    resumeAudioContext()
  }, [])
```

기존:
```js
      audio.play().catch(() => {
        // 자동재생이 막히면 기본 비프음으로 대체
        if (ctxRef.current) playBeep(ctxRef.current)
      })
    } else if (ctxRef.current) {
      playBeep(ctxRef.current)
    }
```
교체:
```js
      audio.play().catch(() => {
        // 자동재생이 막히면 기본 비프음으로 대체
        playBeep()
      })
    } else if (getAudioContext()) {
      playBeep()
    }
```

- [ ] **Step 4: 기존 테스트가 여전히 통과하는지 확인**

Run: `npm test`
Expected: PASS — 리팩터링이므로 3개 파일 그대로 통과

- [ ] **Step 5: 빌드와 수동 확인**

Run: `npm run build`
Expected: 에러 없이 빌드 성공

Run: `npm run dev` 후 브라우저에서 `http://localhost:5173`
확인: ⚙ → `미리듣기`를 누르면 비프음(또는 등록한 파일)이 이전과 똑같이 재생된다.

- [ ] **Step 6: 커밋**

```bash
git add src/lib/audioContext.js src/lib/beep.js src/hooks/useAlarmSound.js
git commit -m "refactor: AudioContext 싱글턴·비프음 모듈 분리 (외부 API 불변)"
```

---

## Task 5: 백그라운드 스로틀링 면제 훅

**Files:**
- Create: `src/hooks/useAudioKeepalive.js`

Chrome은 5분 넘게 숨겨진 탭의 타이머를 1분에 한 번으로 묶는다. 페이지가 소리를 내는 동안에는 이 제한이 면제되므로, 타이머가 도는 동안만 사실상 들리지 않는 소리를 흘려보낸다.

`gain`을 정확히 0으로 두면 브라우저가 "무음"으로 판정해 면제가 안 될 수 있다. 들리지 않을 만큼 작지만 0은 아닌 값(`0.0001`, 약 -80dB)을 쓴다.

브라우저 API에 직접 붙는 훅이라 자동 테스트를 쓰지 않는다. 검증은 Task 11의 수동 체크리스트 6·7번이다.

- [ ] **Step 1: 구현**

`src/hooks/useAudioKeepalive.js`를 새로 만든다.

```js
import { useEffect } from 'react'
import { resumeAudioContext } from '../lib/audioContext.js'

// active인 동안 들리지 않는 소리를 흘려 페이지를 'audible' 상태로 유지한다.
// Chrome이 숨겨진 탭의 타이머를 1분 단위로 묶는(intensive throttling) 것을
// 면제받기 위한 장치다. 대가로 탭에 스피커 아이콘이 뜬다.
export function useAudioKeepalive(active) {
  useEffect(() => {
    if (!active) return

    const ctx = resumeAudioContext()
    if (!ctx) return

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    // 정확히 0이면 무음으로 판정돼 면제를 못 받는다. Chrome은 대략 -72dBFS 아래를
    // 무음으로 보므로 -80dBFS(0.0001)는 위험하고, -60dBFS(0.001)면 안전하면서
    // 여전히 사람 귀에는 들리지 않는다. 스피커 아이콘이 안 뜨면 이 값을 의심할 것.
    gain.gain.value = 0.001
    osc.frequency.value = 440
    osc.connect(gain).connect(ctx.destination)
    osc.start()

    return () => {
      try {
        osc.stop()
      } catch {
        // 이미 정지된 경우
      }
      osc.disconnect()
      gain.disconnect()
    }
  }, [active])
}
```

- [ ] **Step 2: 테스트·빌드 확인**

Run: `npm test && npm run build`
Expected: PASS + 빌드 성공

- [ ] **Step 3: 커밋**

```bash
git add src/hooks/useAudioKeepalive.js
git commit -m "feat: 백그라운드 탭 스로틀링 면제용 오디오 keepalive 훅"
```

**만약 수동 검증(Task 11)에서 스피커 아이콘이 뜨지 않거나 알람이 여전히 늦는다면:** 먼저 `gain.gain.value`를 `0.01`까지 올려 본다(그래도 거의 안 들린다). 그래도 안 되면 oscillator 대신 근사 무음 오디오 파일을 `loop`로 재생하는 방식으로 교체한다. 이 경우 `public/`에 1초짜리 무음 mp3를 넣고 `new Audio(url)` + `loop = true` + `volume = 0.001`로 바꾼다. 판단은 실측 후에 한다.

---

## Task 6: OS 알림 훅

**Files:**
- Create: `src/hooks/useOsNotification.js`

- [ ] **Step 1: 구현**

`src/hooks/useOsNotification.js`를 새로 만든다.

```js
import { useCallback, useState } from 'react'
import { NOTIFICATION_BODY } from '../constants.js'

function currentPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission // 'default' | 'granted' | 'denied'
}

// 브라우저 알림 권한 조회·요청과 발화를 담당한다.
// permission이 'granted'가 아니면 notify()는 false를 돌려주고, 호출자가
// 소리 폴백 같은 대안을 선택한다.
export function useOsNotification() {
  const [permission, setPermission] = useState(currentPermission)

  // 반드시 사용자 제스처(클릭 핸들러) 안에서 호출해야 프롬프트가 뜬다.
  const request = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      setPermission('unsupported')
      return 'unsupported'
    }
    if (Notification.permission !== 'default') {
      setPermission(Notification.permission)
      return Notification.permission
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      return result
    } catch {
      setPermission('denied')
      return 'denied'
    }
  }, [])

  // 성공하면 true. 권한이 없거나 실패하면 false.
  const notify = useCallback((title) => {
    if (typeof Notification === 'undefined') return false
    if (Notification.permission !== 'granted') {
      setPermission(Notification.permission)
      return false
    }
    try {
      const n = new Notification(title, {
        body: NOTIFICATION_BODY,
        // 클릭할 때까지 남겨 달라는 '요청'이다. Firefox는 무시하고,
        // Chrome은 macOS 알림 스타일 설정을 따른다. 보장이 아니다.
        requireInteraction: true,
        // 타이머를 연달아 쓰면 안 지운 알림이 쌓인다. 같은 tag로 하나만 유지.
        tag: 'custom-timer-done',
      })
      n.onclick = () => {
        window.focus()
        n.close()
      }
      return true
    } catch {
      return false
    }
  }, [])

  return { permission, request, notify }
}
```

- [ ] **Step 2: 테스트·빌드 확인**

Run: `npm test && npm run build`
Expected: PASS + 빌드 성공

- [ ] **Step 3: 커밋**

```bash
git add src/hooks/useOsNotification.js
git commit -m "feat: OS 알림 권한·발화 훅"
```

---

## Task 7: 커스텀 타이머 훅

**Files:**
- Create: `src/hooks/useCustomTimer.js`

리듀서(Task 2)를 구동하고, 틱을 돌리고, 저장(Task 3)을 붙이고, 종료 시 콜백을 부른다. 부작용은 전부 여기 모인다.

- [ ] **Step 1: 구현**

`src/hooks/useCustomTimer.js`를 새로 만든다.

```js
import { useCallback, useEffect, useRef, useState } from 'react'
import { TICK_MS } from '../constants.js'
import {
  canStart,
  createInitialState,
  isActive,
  timerReducer,
} from '../lib/timerMachine.js'
import {
  readDraft,
  readMessage,
  writeDraft,
  writeMessage,
} from '../lib/timerStorage.js'

// 커스텀 타이머. 리듀서를 구동하고 저장·종료 콜백 같은 부작용을 담당한다.
// onFinish(message)는 타이머가 끝난 순간 정확히 한 번 호출된다.
export function useCustomTimer({ onFinish } = {}) {
  const [state, setState] = useState(() =>
    createInitialState({ draft: readDraft(), message: readMessage() }),
  )

  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  const dispatch = useCallback((action) => {
    // 이벤트 시점의 시각을 고정해서 넘긴다 — updater 안에서 읽으면
    // 리렌더 타이밍에 따라 값이 달라지고 updater가 순수하지 않게 된다.
    const now = Date.now()
    setState((current) => timerReducer(current, action, now))
  }, [])

  // running일 때만 틱을 돌린다.
  useEffect(() => {
    if (state.status !== 'running') return
    const id = setInterval(() => dispatch({ type: 'TICK' }), TICK_MS)
    return () => clearInterval(id)
  }, [state.status, dispatch])

  // 종료 신호 소비. justFinished가 true인 동안 message가 바뀌면
  // (종료로 status가 idle이 되어 SET_MESSAGE가 다시 허용되므로,
  // 큐에 쌓인 CONSUME_FINISH가 반영되기 전에 사용자가 문구를 바꿀 수 있다)
  // 이 이펙트가 다시 실행된다. ref 가드가 없으면 그때 onFinish가 또 불린다.
  const finishHandled = useRef(false)
  useEffect(() => {
    if (!state.justFinished) {
      finishHandled.current = false
      return
    }
    if (finishHandled.current) return
    finishHandled.current = true
    try {
      onFinishRef.current?.(state.message)
    } finally {
      // 콜백이 던져도 플래그는 반드시 내린다.
      // 안 내리면 이후 모든 알람이 조용히 죽는다.
      dispatch({ type: 'CONSUME_FINISH' })
    }
  }, [state.justFinished, state.message, dispatch])

  // 설정값 저장. 마운트 직후 복원값을 그대로 다시 쓰지만 무해하다.
  useEffect(() => {
    writeDraft(state.draft)
  }, [state.draft])

  useEffect(() => {
    writeMessage(state.message)
  }, [state.message])

  return {
    status: state.status,
    draft: state.draft,
    remainingMs: state.remainingMs,
    message: state.message,
    canStart: canStart(state),
    isActive: isActive(state),
    setUnit: useCallback(
      (unit, value) => dispatch({ type: 'SET_UNIT', unit, value }),
      [dispatch],
    ),
    stepUnit: useCallback(
      (unit, delta) => dispatch({ type: 'STEP_UNIT', unit, delta }),
      [dispatch],
    ),
    setMessage: useCallback(
      (value) => dispatch({ type: 'SET_MESSAGE', value }),
      [dispatch],
    ),
    // CLEAR_MESSAGE 액션은 없다 — SET_MESSAGE와 완전히 중복이라 리듀서에서 제거했다.
    clearMessage: useCallback(
      () => dispatch({ type: 'SET_MESSAGE', value: '' }),
      [dispatch],
    ),
    start: useCallback(() => dispatch({ type: 'START' }), [dispatch]),
    pause: useCallback(() => dispatch({ type: 'PAUSE' }), [dispatch]),
    resume: useCallback(() => dispatch({ type: 'RESUME' }), [dispatch]),
    cancel: useCallback(() => dispatch({ type: 'CANCEL' }), [dispatch]),
  }
}
```

- [ ] **Step 2: 테스트·빌드 확인**

Run: `npm test && npm run build`
Expected: PASS + 빌드 성공

- [ ] **Step 3: 커밋**

```bash
git add src/hooks/useCustomTimer.js
git commit -m "feat: 커스텀 타이머 훅 (틱·저장·종료 콜백)"
```

---

## Task 8: 시·분·초 스피너 컴포넌트

**Files:**
- Create: `src/components/TimeSpinner.jsx`

상태를 갖지 않는 제어 컴포넌트다. 다만 타이핑 중간 상태(`"2"`를 치고 `"25"`를 마저 치는 동안)를 위해 입력칸 내부에만 편집 버퍼를 둔다. 포커스가 빠지면 버퍼를 확정해 부모에 올린다.

다크 배경 위에 놓이므로 색은 전부 명시한다.

- [ ] **Step 1: 구현**

`src/components/TimeSpinner.jsx`를 새로 만든다.

```jsx
import { useRef, useState } from 'react'
import { MAX_UNIT } from '../lib/timerMachine.js'

const ARROW_CLASS =
  'flex h-8 w-12 cursor-pointer items-center justify-center rounded-md border-0 bg-white/5 text-[0.9rem] text-[#9aa1ac] transition-colors hover:bg-white/12 hover:text-[#e8eaed]'

const INPUT_CLASS =
  'w-16 rounded-md border-0 bg-transparent text-center text-[2.6rem] font-semibold text-[#e8eaed] tabular-nums outline-none focus:bg-white/8'

const UNIT_LABEL = { h: '시', m: '분', s: '초' }

function UnitInput({ unit, value, onStep, onSet }) {
  // 타이핑 중 문자열을 그대로 보여주기 위한 버퍼. 값 자체는 즉시 반영한다 —
  // blur까지 미루면 아직 반영 안 된 값 때문에 시작 버튼이 비활성인 채로 남는다.
  const [buffer, setBuffer] = useState(null)
  // IME 조합 중에는 반영하지 않는다. 한글 입력 상태에서 조합 중간값이 숫자로 걸러지면
  // 0이 들어가 버린다.
  const composing = useRef(false)
  const shown = buffer ?? String(value).padStart(2, '0')
  const label = UNIT_LABEL[unit]

  function commit(text) {
    setBuffer(text)
    if (!composing.current) onSet(unit, text === '' ? 0 : Number(text))
  }

  function step(delta) {
    // 버퍼가 남아 있으면 ▲▼로 바뀐 값이 화면에 안 보인다. 버퍼를 비워 실제 값을 보여준다.
    setBuffer(null)
    onStep(unit, delta)
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 증가`}
        onClick={() => step(1)}
      >
        ▲
      </button>

      <input
        className={INPUT_CLASS}
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={MAX_UNIT[unit]}
        value={shown}
        onFocus={(e) => e.target.select()}
        onChange={(e) => commit(e.target.value.replace(/\D/g, '').slice(0, 2))}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={(e) => {
          composing.current = false
          commit(e.target.value.replace(/\D/g, '').slice(0, 2))
        }}
        onBlur={() => setBuffer(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            step(1)
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            step(-1)
          }
        }}
      />

      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 감소`}
        onClick={() => step(-1)}
      >
        ▼
      </button>
    </div>
  )
}

// 시·분·초 설정 박스. idle 상태에서만 렌더링된다.
export default function TimeSpinner({ draft, onStep, onSet }) {
  return (
    <div className="flex items-center gap-1 rounded-2xl border border-[#2f343d] bg-[#1e2127] px-6 py-4">
      {Object.keys(MAX_UNIT).map((unit, index) => (
        <div key={unit} className="flex items-center gap-1">
          {index > 0 && (
            <span className="pb-1 text-[2rem] font-semibold text-[#ff8c2b]">:</span>
          )}
          <UnitInput unit={unit} value={draft[unit]} onStep={onStep} onSet={onSet} />
        </div>
      ))}
    </div>
  )
}
```

`Object.keys(MAX_UNIT)`는 `['h', 'm', 's']` 순서를 보장한다 — 객체 리터럴의 문자열 키는 삽입 순서를 유지하기 때문이다.

- [ ] **Step 2: 빌드 확인**

Run: `npm run build`
Expected: 빌드 성공 (아직 아무 데서도 쓰지 않으므로 화면 변화는 없다)

- [ ] **Step 3: 커밋**

```bash
git add src/components/TimeSpinner.jsx
git commit -m "feat: 시·분·초 스피너 컴포넌트 (▲▼ + 직접 입력)"
```

---

## Task 9: 커스텀 타이머 화면

**Files:**
- Create: `src/components/CustomTimerView.jsx`

`idle`이면 설정 박스·문구 입력칸·시작 버튼을, `running`/`paused`면 테두리 없는 숫자와 조작 버튼을 보여준다. **바깥 컨테이너 높이를 고정**해 전환 시 요소가 위아래로 튀지 않게 한다.

- [ ] **Step 1: 구현**

`src/components/CustomTimerView.jsx`를 새로 만든다.

```jsx
import TimeSpinner from './TimeSpinner.jsx'
import { formatHMS } from '../lib/time.js'
import { MAX_MESSAGE_LENGTH } from '../constants.js'

const PRIMARY_BUTTON =
  'h-12 w-40 cursor-pointer rounded-full border-0 bg-[#ff8c2b] text-[1.05rem] font-semibold text-[#14161a] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35'

const GHOST_BUTTON =
  'h-12 w-32 cursor-pointer rounded-full border border-[#2f343d] bg-transparent text-[1.05rem] text-[#9aa1ac] transition-colors hover:border-[#4a515c] hover:text-[#e8eaed]'

const MESSAGE_INPUT =
  'h-12 w-full rounded-xl border border-[#2f343d] bg-[#1e2127] pr-10 pl-4 text-[0.95rem] text-[#e8eaed] outline-none placeholder:text-[#7b828d] focus:border-[#4a515c]'

const CLEAR_BUTTON =
  'absolute top-1/2 right-3 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[1.1rem] leading-none text-[#9aa1ac] hover:text-[#e8eaed]'

export default function CustomTimerView({ timer, permission, onStart }) {
  const isIdle = timer.status === 'idle'

  return (
    // 최소 높이만 고정: idle 콘텐츠(~308px)가 running/paused 콘텐츠(~136~183px)보다 커서
    // justify-center로 인해 두 상태의 숫자 y좌표는 어차피 다르다. 이 min-h는 그 위치를
    // 맞추는 게 아니라, 콘텐츠가 늘어나도 바깥 컨테이너 자체가 줄어들지 않게(찌그러지지
    // 않게) 막는 용도다.
    <div className="flex min-h-[22rem] w-[22rem] flex-col items-center justify-center gap-6">
      {isIdle ? (
        <>
          <TimeSpinner draft={timer.draft} onStep={timer.stepUnit} onSet={timer.setUnit} />

          <div className="relative w-full">
            <input
              className={MESSAGE_INPUT}
              type="text"
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="알림 문구"
              placeholder='알림 문구 (비우면 "타이머 종료")'
              value={timer.message}
              onChange={(e) => timer.setMessage(e.target.value)}
            />
            {timer.message !== '' && (
              <button
                type="button"
                className={CLEAR_BUTTON}
                aria-label="알림 문구 지우기"
                onClick={timer.clearMessage}
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!timer.canStart}
            onClick={onStart}
          >
            시작
          </button>
        </>
      ) : (
        <>
          <div
            className={`text-[4rem] leading-none font-semibold tabular-nums ${
              timer.status === 'paused' ? 'text-[#9aa1ac]' : 'text-[#e8eaed]'
            }`}
          >
            {formatHMS(timer.remainingMs)}
          </div>

          {timer.message !== '' && (
            <p className="m-0 max-w-full truncate px-2 text-center text-[0.95rem] text-[#9aa1ac]">
              {timer.message}
            </p>
          )}

          <div className="flex gap-3">
            {timer.status === 'running' ? (
              <button type="button" className={PRIMARY_BUTTON} onClick={timer.pause}>
                일시정지
              </button>
            ) : (
              <button type="button" className={PRIMARY_BUTTON} onClick={timer.resume}>
                재개
              </button>
            )}
            <button type="button" className={GHOST_BUTTON} onClick={timer.cancel}>
              취소
            </button>
          </div>
        </>
      )}

      {(permission === 'denied' || permission === 'unsupported') && (
        <p className="m-0 text-center text-[0.85rem] text-[#9aa1ac]">
          OS 알림이 차단돼 소리로만 알려요
        </p>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 빌드 확인**

Run: `npm run build`
Expected: 빌드 성공

- [ ] **Step 3: 커밋**

```bash
git add src/components/CustomTimerView.jsx
git commit -m "feat: 커스텀 타이머 화면 (설정·실행 전환, 문구 입력)"
```

---

## Task 10: 탭 도입과 App 조립

**Files:**
- Create: `src/components/TabBar.jsx`
- Create: `src/components/CycleView.jsx`
- Modify: `src/App.jsx`
- Modify: `src/components/Clock.jsx`

기존 50-10 화면 마크업을 `CycleView.jsx`로 그대로 옮기고, `App.jsx`는 탭 상태와 두 훅을 조립하는 역할만 한다. 탭바는 밝은 배경과 다크 배경 양쪽에 놓이므로 기존 ⚙ 버튼과 같은 반투명 흰색 배경을 써서 두 경우 모두 읽히게 한다.

- [ ] **Step 1: 시계 위치 조정**

`src/components/Clock.jsx`에서 `top-6`을 `top-20`으로 바꾼다. 탭바가 상단을 차지하기 때문이다. 파일 전체는 다음이 된다.

```jsx
import { formatClock } from '../lib/time.js'

export default function Clock({ now }) {
  return (
    <div className="absolute top-20 left-1/2 -translate-x-1/2 text-[1.1rem] tracking-[0.05em] text-black/55 tabular-nums">
      {formatClock(now)}
    </div>
  )
}
```

- [ ] **Step 2: 탭바 작성**

`src/components/TabBar.jsx`를 새로 만든다.

```jsx
const TABS = [
  { id: 'cycle', label: '50-10' },
  { id: 'timer', label: '타이머' },
]

// 밝은 배경(50-10)과 다크 배경(타이머) 양쪽에 놓이므로
// 기존 ⚙ 버튼과 같은 반투명 흰색 판을 깔아 두 경우 모두 읽히게 한다.
// 판이 배경과 합성되는 색이 배경마다 달라서, 글자·점 색은 다섯 배경
// (밝은 회색·흰색·하늘색·오렌지·다크) 전부에서 대비 기준을 넘는 값으로 고른다.
export default function TabBar({ tab, onChange, running }) {
  return (
    <div className="absolute top-[18px] left-[18px] flex gap-1 rounded-full bg-white/70 p-1 shadow-[0_2px_8px_rgba(0,0,0,0.15)]">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          // 활성 탭을 배경색으로만 알리면 스크린 리더는 어느 화면인지 알 수 없다.
          aria-pressed={tab === id}
          className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[0.9rem] transition-colors ${
            tab === id
              ? 'bg-[#2a2d34] font-semibold text-white'
              : 'bg-transparent text-black/65 hover:text-black/85'
          }`}
          onClick={() => onChange(id)}
        >
          {label}
          {running[id] && (
            // 기본 <span>은 role=generic이라 aria-label이 무시될 수 있다.
            // role="img"를 줘야 라벨이 확실히 읽힌다.
            <span
              role="img"
              className="text-[0.6rem] text-[#b35a00]"
              aria-label="실행 중"
              title="실행 중"
            >
              ●
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: 50-10 화면 분리**

`src/components/CycleView.jsx`를 새로 만든다. 내용은 기존 `App.jsx`의 `<Clock>` + `<main>` 부분을 그대로 옮긴 것이다.

```jsx
import Clock from './Clock.jsx'
import BigButton from './BigButton.jsx'
import StatusText from './StatusText.jsx'

export default function CycleView({ cycle, onPress }) {
  return (
    <>
      <Clock now={cycle.now} />

      <main className="flex flex-col items-center gap-6">
        <BigButton
          label={cycle.countdown ?? '시작'}
          active={cycle.buttonActive}
          onPress={onPress}
        />
        <StatusText>{cycle.statusText}</StatusText>
      </main>
    </>
  )
}
```

- [ ] **Step 4: App 조립**

`src/App.jsx` 전체를 다음으로 교체한다.

```jsx
import { useCallback, useState } from 'react'
import { useTimerCycle } from './hooks/useTimerCycle.js'
import { useAlarmSound } from './hooks/useAlarmSound.js'
import { useCustomTimer } from './hooks/useCustomTimer.js'
import { useOsNotification } from './hooks/useOsNotification.js'
import { useAudioKeepalive } from './hooks/useAudioKeepalive.js'
import { playBeep } from './lib/beep.js'
import { DEFAULT_NOTIFICATION_TITLE } from './constants.js'
import TabBar from './components/TabBar.jsx'
import CycleView from './components/CycleView.jsx'
import CustomTimerView from './components/CustomTimerView.jsx'
import SoundSettings from './components/SoundSettings.jsx'

// 50-10 사이클의 배경 모드별 색상 (색상은 임시값 — 완성 후 확정 예정)
const BG = {
  idle: 'bg-[#f4f5f7]',
  working: 'bg-white',
  break: 'bg-[#87ceeb]', // 하늘색 (분 50~59 + 휴식)
  done: 'bg-[#ff8c2b]', // 오렌지 (휴식 종료 후, 버튼 누를 때까지 유지)
}

// 커스텀 타이머는 정시 :50 같은 벽시계 리듬과 무관하므로 사이클 색을 따르면
// 관계없는 상태 변화가 화면에 나타난다. 탭이 열려 있는 동안은 고정 다크로 둔다.
const DARK_BG = 'bg-[#14161a]'

export default function App() {
  const [tab, setTab] = useState('cycle')
  const [showSettings, setShowSettings] = useState(false)

  const alarm = useAlarmSound()
  const cycle = useTimerCycle({ onBreakEnter: alarm.play })
  const notification = useOsNotification()

  // 커스텀 타이머 종료: OS 알림에 맡기고 앱은 소리를 내지 않는다.
  // 알림을 띄우지 못한 경우에만(권한 거부·미지원) 비프음으로 폴백한다.
  // notification 객체는 렌더마다 새로 만들어지므로 의존성으로 쓰면 메모가 무의미하다.
  // 훅 안에서 useCallback([])으로 고정된 notify만 의존한다.
  const { notify } = notification
  const handleTimerFinish = useCallback(
    (message) => {
      const shown = notify(message || DEFAULT_NOTIFICATION_TITLE)
      if (!shown) playBeep()
    },
    [notify],
  )

  const timer = useCustomTimer({ onFinish: handleTimerFinish })

  // paused는 인터벌이 아예 없으므로 스로틀링을 면제받을 이유가 없다. running일 때만
  // 켜 두면 탭 스피커 아이콘도 실제로 카운트가 도는 동안에만 뜨고,
  // 부수적으로 AudioContext가 깨어 있어 폴백 비프음이 바로 나온다.
  useAudioKeepalive(timer.status === 'running')

  function handleCyclePress() {
    alarm.unlock() // 사용자 제스처로 오디오 깨우기
    cycle.press()
  }

  function handleTimerStart() {
    alarm.unlock() // 폴백 비프음을 위해 오디오 컨텍스트를 깨워 둔다
    timer.start() // 권한 응답을 기다리지 않는다 — 클릭 즉시 카운트가 시작돼야 한다
    notification.request() // 같은 제스처 안에서 동기 호출되므로 프롬프트는 정상적으로 뜬다
  }

  const background = tab === 'timer' ? DARK_BG : BG[cycle.background]

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center transition-colors duration-[600ms] ${background}`}
    >
      <TabBar
        tab={tab}
        onChange={setTab}
        running={{
          // "실행 중" = 지금 실제로 카운트가 도는 상태만. done(휴식 끝 대기)이나
          // paused까지 포함하면 라벨이 사실과 달라진다.
          cycle: cycle.phase === 'armed' || cycle.phase === 'break',
          timer: timer.status === 'running',
        }}
      />

      <button
        className="absolute top-[18px] right-[18px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/70 text-[1.3rem] shadow-[0_2px_8px_rgba(0,0,0,0.15)]"
        onClick={() => setShowSettings((v) => !v)}
        aria-label="알람 소리 설정"
        title="알람 소리 설정"
      >
        ⚙️
      </button>

      {tab === 'cycle' ? (
        <CycleView cycle={cycle} onPress={handleCyclePress} />
      ) : (
        <CustomTimerView
          timer={timer}
          permission={notification.permission}
          onStart={handleTimerStart}
        />
      )}

      {showSettings && (
        <SoundSettings alarm={alarm} onClose={() => setShowSettings(false)} />
      )}
    </div>
  )
}
```

- [ ] **Step 5: 테스트·빌드 확인**

Run: `npm test && npm run build`
Expected: PASS + 빌드 성공

- [ ] **Step 6: 화면 확인**

Run: `npm run dev` 후 `http://localhost:5173`
확인:
- 좌측 상단에 `[50-10] [타이머]` 탭이 보인다
- 50-10 탭이 기존과 동일하게 동작한다 (시계가 탭바에 가리지 않는다)
- 타이머 탭을 누르면 배경이 다크로 바뀌고 설정 박스가 보인다
- ▲▼로 숫자가 바뀌고, 숫자를 클릭해 직접 입력할 수 있다
- 합계가 0이면 `시작`이 흐리게 비활성이다

- [ ] **Step 7: 커밋**

```bash
git add src/App.jsx src/components/TabBar.jsx src/components/CycleView.jsx src/components/Clock.jsx
git commit -m "feat: 상단 탭 도입 + 커스텀 타이머 연결"
```

---

## Task 11: 문서 갱신과 수동 검증

**Files:**
- Modify: `README.md`
- Create: `docs/superpowers/plans/2026-08-22-custom-timer-manual-checks.md`

- [ ] **Step 1: 수동 검증 체크리스트 작성**

`docs/superpowers/plans/2026-08-22-custom-timer-manual-checks.md`를 새로 만든다.

```markdown
# 커스텀 타이머 — 브라우저 수동 검증

자동 테스트로 덮을 수 없는 항목만 모았다. `npm run dev` 후 진행한다.
알림 권한은 브라우저 주소창 좌측 자물쇠 → 사이트 설정에서 초기화할 수 있다.

- [ ] 1. `시작`을 처음 누르면 알림 권한 프롬프트가 뜬다
- [ ] 2. 권한을 차단한 상태에서 `OS 알림이 차단돼 소리로만 알려요` 안내가 뜬다
- [ ] 3. 다른 창을 보는 중 타이머가 끝나면 OS 알림이 뜨고, 제목이 입력한 문구와 같다
- [ ] 4. 문구를 비우고 시작하면 알림 제목이 `타이머 종료`다
- [ ] 5. 알림을 클릭하면 브라우저 창으로 포커스가 온다
- [ ] 6. 알림이 클릭 전까지 사라지지 않는다 (requireInteraction)
- [ ] 7. 종료 시 윈도우 알림음이 들린다 — 집중 지원(방해 금지) 꺼짐/켜짐 각각 확인.
       켠 상태에서 소리가 없다면 윈도우 설정 문제이며 앱 결함이 아니다
- [ ] 8. 권한을 차단한 상태로 타이머를 끝내면 비프음 폴백이 울린다
- [ ] 9. 타이머 실행 중 탭에 스피커 아이콘이 뜨고, 일시정지·취소·종료 후 사라진다
- [ ] 10. 25분 타이머를 걸고 6분 이상 다른 탭에 머문 뒤 돌아왔을 때 남은 시간이
        실제 경과와 일치한다 (keepalive 검증). 알람도 제때 울린다
- [ ] 11. idle ↔ 실행 중 전환에서 숫자 위치가 위아래로 튀지 않는다
- [ ] 12. 문구와 시·분·초를 설정하고 새로고침하면 그대로 복원된다
- [ ] 13. `×` 버튼이 문구가 있을 때만 보이고, 누른 뒤 새로고침해도 비어 있다
- [ ] 14. 타이머를 켜 둔 채 50-10 탭으로 옮겨도 타이머가 계속 돌고, 탭 라벨에 ●가 뜬다
- [ ] 15. 50-10 사이클과 커스텀 타이머가 동시에 돌 때 서로 간섭하지 않는다
- [ ] 16. 다크 탭 ↔ 사이클 탭 전환 시 색 전환이 자연스럽고 탭바 글자가 양쪽에서 읽힌다

## 10번이 실패하면

`src/hooks/useAudioKeepalive.js`의 oscillator 방식이 이 브라우저에서 `audible`
판정을 못 받은 것이다. `public/silence.mp3`(1초 근사 무음)를 넣고 `new Audio()` +
`loop = true` + `volume = 0.001` 방식으로 교체한 뒤 다시 측정한다.
```

- [ ] **Step 2: README 갱신**

`README.md`의 `## 동작` 절 바로 뒤(`## 기술 스택` 앞)에 다음 절을 삽입한다.

```markdown
## 사용자 지정 타이머

좌측 상단 `타이머` 탭에서 시·분·초를 직접 지정하는 타이머를 쓸 수 있다.

- ▲▼로 값을 조절하거나 숫자를 클릭해 직접 입력한다 (시 0–23, 분·초 0–59).
- 알림 문구를 적어 두면 타이머가 끝날 때 **OS 알림**의 제목으로 뜬다. 비우면
  `타이머 종료`가 쓰인다. `×`로 지울 수 있다.
- 설정한 시간과 문구는 브라우저에 저장돼 새로고침해도 유지된다.
- 소리는 윈도우 알림음에 맡긴다. 알림 권한을 차단한 경우에만 비프음이 대신 울린다.
- 50-10 사이클과 **동시에** 돌아간다. 탭 라벨의 ●가 실행 중임을 뜻한다.
- 브라우저 탭이 열려 있어야 알림이 온다. 탭이 오래 숨겨져 있어도 정확하도록
  타이머가 도는 동안에는 들리지 않는 소리를 흘려보내며, 이때 탭에 스피커
  아이콘이 표시된다.
```

또한 `## 기술 스택` 절의 목록에 한 줄을 추가한다.

```markdown
- vitest (순수 로직 테스트)
```

그리고 `## 개발` 절의 코드 블록 끝에 두 줄을 추가한다.

```bash
npm test         # 테스트 실행
npm run test:watch  # 감시 모드
```

마지막으로 `## 구조` 절의 트리를 다음으로 교체한다.

```
src/
  App.jsx                  # 조립 (탭 상태 + 훅 연결)
  constants.js             # ALARM_MINUTE, TICK_MS, 알림 문구 상수
  lib/
    time.js                # 시간 계산/포맷 유틸
    timerMachine.js        # 커스텀 타이머 상태 머신 (순수 리듀서)
    timerStorage.js        # 커스텀 타이머 설정값 저장·검증
    audioContext.js        # AudioContext 싱글턴
    beep.js                # 기본 비프음
  hooks/
    useTimerCycle.js       # 50-10 상태 머신
    useCustomTimer.js      # 커스텀 타이머 (틱·저장·종료 콜백)
    useOsNotification.js   # OS 알림 권한·발화
    useAudioKeepalive.js   # 백그라운드 스로틀링 면제
    useAlarmSound.js       # 알람 재생·localStorage
  components/
    TabBar.jsx             # 상단 탭
    CycleView.jsx          # 50-10 화면
    CustomTimerView.jsx    # 커스텀 타이머 화면
    TimeSpinner.jsx        # 시·분·초 스피너
    Clock.jsx              # 상단 시계
    BigButton.jsx          # 중앙 아날로그 버튼
    StatusText.jsx         # 상태 안내 문구
    SoundSettings.jsx      # 알람 파일 설정 패널
```

- [ ] **Step 3: 전체 검증**

Run: `npm test && npm run build`
Expected: 테스트 전부 통과 + 빌드 성공

- [ ] **Step 4: 커밋**

```bash
git add README.md docs/superpowers/plans/2026-08-22-custom-timer-manual-checks.md
git commit -m "docs: 커스텀 타이머 README·수동 검증 체크리스트"
```

- [ ] **Step 5: 사용자에게 수동 검증 요청**

`npm run dev`를 띄우고, 위 체크리스트 파일을 사용자에게 넘겨 브라우저에서 확인받는다.
특히 10번(keepalive 실측)은 6분 이상 걸리므로 미리 안내한다.
