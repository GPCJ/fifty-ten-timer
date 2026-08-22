import { useEffect } from 'react'
import { resumeAudioContext } from '../lib/audioContext.js'

// active인 동안 들리지 않는 소리를 흘려 페이지를 'audible' 상태로 유지한다.
// Chrome이 숨겨진 탭의 타이머를 1분 단위로 묶는(intensive throttling) 것을
// 면제받기 위한 장치다. 대가로 탭에 스피커 아이콘이 뜬다.
export function useAudioKeepalive(active) {
  useEffect(() => {
    if (!active) return

    const ctx = resumeAudioContext()
    if (!ctx) return

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    // 정확히 0이면 무음으로 판정돼 면제가 안 될 수 있다. 들리지 않는 수준의 최소값.
    gain.gain.value = 0.0001
    osc.frequency.value = 440
    osc.connect(gain).connect(ctx.destination)
    osc.start()

    return () => {
      try {
        osc.stop()
      } catch {
        // 이미 정지된 경우
      }
      osc.disconnect()
      gain.disconnect()
    }
  }, [active])
}
