import { describe, it, expect } from 'vitest'
import {
  KEY_DRAFT,
  KEY_MESSAGE,
  readDraft,
  writeDraft,
  readMessage,
  writeMessage,
} from './timerStorage.js'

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
})
