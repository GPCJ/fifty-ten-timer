import { MAX_UNIT } from './timerMachine.js'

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
      store.removeItem(KEY_DRAFT)
      return { ...DEFAULT_DRAFT }
    }
    return { h: parsed.h, m: parsed.m, s: parsed.s }
  } catch {
    return { ...DEFAULT_DRAFT }
  }
}

export function writeDraft(draft, store = defaultStore()) {
  if (!store) return
  try {
    store.setItem(KEY_DRAFT, JSON.stringify({ h: draft.h, m: draft.m, s: draft.s }))
  } catch {
    // 용량 초과·차단. 저장을 포기한다.
  }
}

export function readMessage(store = defaultStore()) {
  if (!store) return ''
  try {
    return store.getItem(KEY_MESSAGE) ?? ''
  } catch {
    return ''
  }
}

export function writeMessage(message, store = defaultStore()) {
  if (!store) return
  try {
    if (message === '') store.removeItem(KEY_MESSAGE)
    else store.setItem(KEY_MESSAGE, message)
  } catch {
    // 저장 실패는 무시한다.
  }
}
