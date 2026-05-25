import { useState } from 'react'
import { useTimerCycle } from './hooks/useTimerCycle.js'
import { useAlarmSound } from './hooks/useAlarmSound.js'
import Clock from './components/Clock.jsx'
import BigButton from './components/BigButton.jsx'
import StatusText from './components/StatusText.jsx'
import SoundSettings from './components/SoundSettings.jsx'

// 배경 모드별 색상 (색상은 임시값 — 완성 후 확정 예정)
const BG = {
  idle: 'bg-[#f4f5f7]',
  working: 'bg-white',
  break: 'bg-[#87ceeb]', // 하늘색 (분 50~59 + 휴식)
  done: 'bg-[#ff8c2b]', // 오렌지 (휴식 종료 후, 버튼 누를 때까지 유지)
}

export default function App() {
  const alarm = useAlarmSound()
  const cycle = useTimerCycle({ onBreakEnter: alarm.play })
  const [showSettings, setShowSettings] = useState(false)

  function handlePress() {
    alarm.unlock() // 사용자 제스처로 오디오 깨우기
    cycle.press()
  }

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center transition-colors duration-[600ms] ${BG[cycle.background]}`}
    >
      <button
        className="absolute top-[18px] right-[18px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/70 text-[1.3rem] shadow-[0_2px_8px_rgba(0,0,0,0.15)]"
        onClick={() => setShowSettings((v) => !v)}
        aria-label="알람 소리 설정"
        title="알람 소리 설정"
      >
        ⚙️
      </button>

      <Clock now={cycle.now} />

      <main className="flex flex-col items-center gap-6">
        <BigButton
          label={cycle.countdown ?? '시작'}
          active={cycle.buttonActive}
          onPress={handlePress}
        />
        <StatusText>{cycle.statusText}</StatusText>
      </main>

      {showSettings && (
        <SoundSettings alarm={alarm} onClose={() => setShowSettings(false)} />
      )}
    </div>
  )
}
