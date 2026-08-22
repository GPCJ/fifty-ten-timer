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
  if (!store) return
  // 직렬화는 try 밖에서 — 여기서 터진다면 저장소 문제가 아니라 호출자 버그다.
  const json = JSON.stringify({ h: draft.h, m: draft.m, s: draft.s })
  try {
    store.setItem(KEY_DRAFT, json)
  } catch (e) {
    // 용량 초과·차단. 저장은 포기하되 원인은 남긴다 —
    // 알람 소리 파일이 같은 origin 용량을 함께 쓰기 때문에 충분히 발생한다.
    console.warn('타이머 설정을 저장하지 못했습니다.', e)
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
    // 용량 초과·차단. 저장은 포기하되 원인은 남긴다 —
    // 알람 소리 파일이 같은 origin 용량을 함께 쓰기 때문에 충분히 발생한다.
    console.warn('타이머 설정을 저장하지 못했습니다.', e)
  }
}
