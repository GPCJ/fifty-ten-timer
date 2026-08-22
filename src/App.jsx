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

// 커스텀 타이머는 정시 :50 같은 벽시계 리듬과 무관하므로 사이클 색을 따르면
// 관계없는 상태 변화가 화면에 나타난다. 탭이 열려 있는 동안은 고정 다크로 둔다.
const DARK_BG = 'bg-[#14161a]'

export default function App() {
  const [tab, setTab] = useState('cycle')
  const [showSettings, setShowSettings] = useState(false)

  const alarm = useAlarmSound()
  const cycle = useTimerCycle({ onBreakEnter: alarm.play })
  const notification = useOsNotification()

  // 커스텀 타이머 종료: OS 알림에 맡기고 앱은 소리를 내지 않는다.
  // 알림을 띄우지 못한 경우에만(권한 거부·미지원) 비프음으로 폴백한다.
  // notification 객체는 렌더마다 새로 만들어지므로 의존성으로 쓰면 메모가 무의미하다.
  // 훅 안에서 useCallback([])으로 고정된 notify만 의존한다.
  const { notify } = notification
  const handleTimerFinish = useCallback(
    (message) => {
      const shown = notify(message.trim() || DEFAULT_NOTIFICATION_TITLE)
      if (!shown) playBeep()
    },
    [notify],
  )

  const timer = useCustomTimer({ onFinish: handleTimerFinish })

  // paused는 인터벌이 아예 없으므로 스로틀링을 면제받을 이유가 없다. running일 때만
  // 켜 두면 탭 스피커 아이콘도 실제로 카운트가 도는 동안에만 뜨고,
  // 부수적으로 AudioContext가 깨어 있어 폴백 비프음이 바로 나온다.
  useAudioKeepalive(timer.status === 'running')

  function handleCyclePress() {
    alarm.unlock() // 사용자 제스처로 오디오 깨우기
    cycle.press()
  }

  function handleTimerStart() {
    alarm.unlock() // 폴백 비프음을 위해 오디오 컨텍스트를 깨워 둔다
    timer.start() // 권한 응답을 기다리지 않는다 — 클릭 즉시 카운트가 시작돼야 한다
    notification.request() // 같은 제스처 안에서 동기 호출되므로 프롬프트는 정상적으로 뜬다
  }

  const background = tab === 'timer' ? DARK_BG : BG[cycle.background]

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center transition-colors duration-[600ms] ${background}`}
    >
      <TabBar
        tab={tab}
        onChange={setTab}
        running={{
          // "실행 중" = 지금 실제로 카운트가 도는 상태만. done(휴식 끝 대기)이나
          // paused까지 포함하면 라벨이 사실과 달라진다.
          cycle: cycle.phase === 'armed' || cycle.phase === 'break',
          timer: timer.status === 'running',
        }}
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
