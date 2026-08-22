import { useCallback, useState } from 'react'
import { useTimerCycle } from './hooks/useTimerCycle.js'
import { useAlarmSound } from './hooks/useAlarmSound.js'
import { useCustomTimer } from './hooks/useCustomTimer.js'
import { useOsNotification } from './hooks/useOsNotification.js'
import { useAudioKeepalive } from './hooks/useAudioKeepalive.js'
import { playBeep } from './lib/beep.js'
import { DEFAULT_NOTIFICATION_TITLE } from './constants.js'
import TabBar from './components/TabBar.jsx'
import CycleView from './components/CycleView.jsx'
import CustomTimerView from './components/CustomTimerView.jsx'
import SoundSettings from './components/SoundSettings.jsx'

// 50-10 사이클의 배경 모드별 색상 (색상은 임시값 — 완성 후 확정 예정)
const BG = {
  idle: 'bg-[#f4f5f7]',
  working: 'bg-white',
  break: 'bg-[#87ceeb]', // 하늘색 (분 50~59 + 휴식)
  done: 'bg-[#ff8c2b]', // 오렌지 (휴식 종료 후, 버튼 누를 때까지 유지)
}

// 커스텀 타이머 탭은 사이클 색을 따르지 않고 고정 다크 배경을 쓴다.
const DARK_BG = 'bg-[#14161a]'

export default function App() {
  const [tab, setTab] = useState('cycle')
  const [showSettings, setShowSettings] = useState(false)

  const alarm = useAlarmSound()
  const cycle = useTimerCycle({ onBreakEnter: alarm.play })
  const notification = useOsNotification()

  // 커스텀 타이머 종료: OS 알림에 맡기고 앱은 소리를 내지 않는다.
  // 알림을 띄우지 못한 경우에만(권한 거부·미지원) 비프음으로 폴백한다.
  const handleTimerFinish = useCallback(
    (message) => {
      const shown = notification.notify(message || DEFAULT_NOTIFICATION_TITLE)
      if (!shown) playBeep()
    },
    [notification],
  )

  const timer = useCustomTimer({ onFinish: handleTimerFinish })

  // 타이머가 도는 동안만 백그라운드 스로틀링을 면제받는다.
  useAudioKeepalive(timer.status === 'running')

  function handleCyclePress() {
    alarm.unlock() // 사용자 제스처로 오디오 깨우기
    cycle.press()
  }

  async function handleTimerStart() {
    alarm.unlock() // 폴백 비프음을 위해 오디오 컨텍스트를 깨워 둔다
    await notification.request() // 사용자 제스처 안에서만 프롬프트가 뜬다
    timer.start()
  }

  const background = tab === 'timer' ? DARK_BG : BG[cycle.background]

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center transition-colors duration-[600ms] ${background}`}
    >
      <TabBar
        tab={tab}
        onChange={setTab}
        running={{ cycle: cycle.phase !== 'idle', timer: timer.isActive }}
      />

      <button
        className="absolute top-[18px] right-[18px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-white/70 text-[1.3rem] shadow-[0_2px_8px_rgba(0,0,0,0.15)]"
        onClick={() => setShowSettings((v) => !v)}
        aria-label="알람 소리 설정"
        title="알람 소리 설정"
      >
        ⚙️
      </button>

      {tab === 'cycle' ? (
        <CycleView cycle={cycle} onPress={handleCyclePress} />
      ) : (
        <CustomTimerView
          timer={timer}
          permission={notification.permission}
          onStart={handleTimerStart}
        />
      )}

      {showSettings && (
        <SoundSettings alarm={alarm} onClose={() => setShowSettings(false)} />
      )}
    </div>
  )
}
