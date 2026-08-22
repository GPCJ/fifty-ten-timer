import { useCallback, useEffect, useRef, useState } from 'react'
import { TICK_MS } from '../constants.js'
import {
  createInitialState,
  draftToMs,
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
    setState((current) => timerReducer(current, action, Date.now()))
  }, [])

  // running일 때만 틱을 돌린다.
  useEffect(() => {
    if (state.status !== 'running') return
    const id = setInterval(() => dispatch({ type: 'TICK' }), TICK_MS)
    return () => clearInterval(id)
  }, [state.status, dispatch])

  // 종료 신호 소비. StrictMode에서 이펙트가 두 번 실행돼도
  // ref 가드 덕분에 콜백은 한 번만 불린다.
  const finishHandled = useRef(false)
  useEffect(() => {
    if (!state.justFinished) {
      finishHandled.current = false
      return
    }
    if (finishHandled.current) return
    finishHandled.current = true
    onFinishRef.current?.(state.message)
    dispatch({ type: 'CONSUME_FINISH' })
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
    canStart: draftToMs(state.draft) > 0,
    isActive: state.status === 'running' || state.status === 'paused',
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
