import { getAudioContext } from './audioContext.js'

// 기본 알람: 사용자가 파일을 올리지 않았을 때 Web Audio로 비프음을 생성한다.
// 세 번 짧게 "삑-삑-삑".
export function playBeep() {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    const start = now + i * 0.4
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.32)
  }
}
