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
