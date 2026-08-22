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
