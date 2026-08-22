import { useEffect, useRef, useState } from 'react'
import { ALARM_MINUTE, TICK_MS } from '../constants.js'
import { msUntilMinute, formatMMSS } from '../lib/time.js'

// 50-10 사이클 상태 머신.
//  idle  : 시작 전 대기. 분 0~49면 버튼 작동, 분 50~59면 비활성.
//  armed : 버튼 누름 → 이번 정시 :50까지 카운트다운.
//  break : :50 도달 → (onBreakEnter 호출) + 10분 휴식(:50 → :00).
//  done  : :00 도달 → 버튼 누르면 사이클 리셋.
//
// 모든 전환은 실제 시계(now) 기준이라 정확하다.
export function useTimerCycle({ onBreakEnter } = {}) {
  const [phase, setPhase] = useState('idle')
  const [now, setNow] = useState(() => new Date())
  const prevPhase = useRef(phase)
  const onBreakEnterRef = useRef(onBreakEnter)
  onBreakEnterRef.current = onBreakEnter

  // 1초마다 현재 시각 갱신
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  // 시간 기반 자동 전환
  useEffect(() => {
    const m = now.getMinutes()
    if (phase === 'armed' && m >= ALARM_MINUTE) {
      setPhase('break')
    } else if (phase === 'break' && m < ALARM_MINUTE) {
      setPhase('done')
    }
  }, [now, phase])

  // break 진입 순간 1회 콜백 (알람 재생용)
  useEffect(() => {
    if (prevPhase.current !== 'break' && phase === 'break') {
      onBreakEnterRef.current?.()
    }
    prevPhase.current = phase
  }, [phase])

  const minute = now.getMinutes()
  const buttonActive =
    (phase === 'idle' && minute < ALARM_MINUTE) || phase === 'done'

  function press() {
    if (!buttonActive) return
    // idle(분<50) 또는 done → 사이클 시작/리셋
    setPhase(minute < ALARM_MINUTE ? 'armed' : 'idle')
  }

  // 표시용 파생값
  let statusText = ''
  let countdown = null
  if (phase === 'idle') {
    if (minute < ALARM_MINUTE) {
      statusText = '버튼을 눌러 시작하세요'
    } else {
      // 분 50~59: 휴식 구간이라 아직 시작할 수 없음
      statusText = '휴식 시간 — 정시에 다시 시작할 수 있어요'
      countdown = formatMMSS(msUntilMinute(now, 0))
    }
  } else if (phase === 'armed') {
    statusText = '작업 중 — 정시 50분에 알람'
    countdown = formatMMSS(msUntilMinute(now, ALARM_MINUTE))
  } else if (phase === 'break') {
    statusText = '휴식 중 — 10분'
    countdown = formatMMSS(msUntilMinute(now, 0))
  } else if (phase === 'done') {
    statusText = '휴식 끝! 버튼을 눌러 다시 시작'
  }

  // 배경 모드 — 분 50~59는 사이클과 무관하게 항상 '휴식'(하늘색).
  // 그 외에는 phase에 따른다. done(오렌지)은 버튼을 누를 때까지 유지된다.
  let background
  if (minute >= ALARM_MINUTE) background = 'break'
  else if (phase === 'done') background = 'done'
  else if (phase === 'armed') background = 'working'
  else background = 'idle'

  return { phase, now, buttonActive, statusText, countdown, background, press }
}
