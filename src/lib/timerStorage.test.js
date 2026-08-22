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
