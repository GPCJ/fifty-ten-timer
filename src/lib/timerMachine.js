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
