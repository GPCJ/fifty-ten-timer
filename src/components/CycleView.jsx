import Clock from './Clock.jsx'
import BigButton from './BigButton.jsx'
import StatusText from './StatusText.jsx'

export default function CycleView({ cycle, onPress }) {
  return (
    <>
      <Clock now={cycle.now} />

      <main className="flex flex-col items-center gap-6">
        <BigButton
          label={cycle.countdown ?? '시작'}
          active={cycle.buttonActive}
          onPress={onPress}
        />
        <StatusText>{cycle.statusText}</StatusText>
      </main>
    </>
  )
}
