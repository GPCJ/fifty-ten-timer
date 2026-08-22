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
