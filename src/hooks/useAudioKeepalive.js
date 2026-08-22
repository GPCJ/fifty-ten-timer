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
    // 정확히 0이면 무음으로 판정돼 면제를 못 받는다. Chrome은 대략 -72dBFS 아래를
    // 무음으로 보므로 -80dBFS(0.0001)는 위험하고, -60dBFS(0.001)면 안전하면서
    // 여전히 사람 귀에는 들리지 않는다. 스피커 아이콘이 안 뜨면 이 값을 의심할 것.
    gain.gain.value = 0.001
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
