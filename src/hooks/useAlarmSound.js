import { useCallback, useRef, useState } from 'react'
import { resumeAudioContext } from '../lib/audioContext.js'
import { playBeep } from '../lib/beep.js'

const KEY_DATA = 'timer.alarmSound.data'
const KEY_NAME = 'timer.alarmSound.name'

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function useAlarmSound() {
  const [fileName, setFileName] = useState(() => localStorage.getItem(KEY_NAME) || null)
  const [error, setError] = useState(null)
  const dataUrlRef = useRef(localStorage.getItem(KEY_DATA) || null)
  const audioRef = useRef(null)

  // 브라우저 자동재생 정책: 사용자 제스처(버튼 클릭) 시점에 오디오를 "깨워" 둔다.
  const unlock = useCallback(() => {
    resumeAudioContext()
  }, [])

  const play = useCallback(() => {
    const dataUrl = dataUrlRef.current
    if (dataUrl) {
      // 이전 재생 정리 후 새로 재생
      if (audioRef.current) {
        audioRef.current.pause()
      }
      const audio = new Audio(dataUrl)
      audioRef.current = audio
      audio.play().catch(() => {
        // 자동재생이 막히면 기본 비프음으로 대체
        playBeep()
      })
    } else {
      // playBeep이 컨텍스트 없음을 스스로 처리한다.
      // getAudioContext()로 미리 확인하면 확인 자체가 컨텍스트를 만든다.
      playBeep()
    }
  }, [])

  // 미리듣기 (설정 패널에서 사용)
  const preview = useCallback(() => {
    unlock()
    play()
  }, [unlock, play])

  const setFile = useCallback(async (file) => {
    setError(null)
    try {
      const dataUrl = await fileToDataUrl(file)
      localStorage.setItem(KEY_DATA, dataUrl)
      localStorage.setItem(KEY_NAME, file.name)
      dataUrlRef.current = dataUrl
      setFileName(file.name)
    } catch (e) {
      // localStorage 용량 초과 등
      setError('파일을 저장하지 못했습니다. 파일이 너무 클 수 있어요 (5MB 이하 권장).')
    }
  }, [])

  const clearFile = useCallback(() => {
    localStorage.removeItem(KEY_DATA)
    localStorage.removeItem(KEY_NAME)
    dataUrlRef.current = null
    setFileName(null)
    setError(null)
  }, [])

  return {
    unlock,
    play,
    preview,
    setFile,
    clearFile,
    fileName,
    hasCustom: !!fileName,
    error,
  }
}
