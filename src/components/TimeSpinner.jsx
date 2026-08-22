import { useRef, useState } from 'react'
import { MAX_UNIT } from '../lib/timerMachine.js'

const ARROW_CLASS =
  'flex h-8 w-12 cursor-pointer items-center justify-center rounded-md border-0 bg-white/5 text-[0.9rem] text-[#9aa1ac] transition-colors hover:bg-white/12 hover:text-[#e8eaed]'

const INPUT_CLASS =
  'w-16 rounded-md border-0 bg-transparent text-center text-[2.6rem] font-semibold text-[#e8eaed] tabular-nums outline-none focus:bg-white/8'

const UNIT_LABEL = { h: '시', m: '분', s: '초' }

function UnitInput({ unit, value, onStep, onSet }) {
  // 타이핑 중 문자열을 그대로 보여주기 위한 버퍼. 값 자체는 즉시 반영한다 —
  // blur까지 미루면 아직 반영 안 된 값 때문에 시작 버튼이 비활성인 채로 남는다.
  const [buffer, setBuffer] = useState(null)
  // IME 조합 중에는 반영하지 않는다. 한글 입력 상태에서 조합 중간값이 숫자로 걸러지면
  // 0이 들어가 버린다.
  const composing = useRef(false)
  const shown = buffer ?? String(value).padStart(2, '0')
  const label = UNIT_LABEL[unit]

  function commit(text) {
    setBuffer(text)
    if (!composing.current) onSet(unit, text === '' ? 0 : Number(text))
  }

  function step(delta) {
    // 버퍼가 남아 있으면 ▲▼로 바뀐 값이 화면에 안 보인다. 버퍼를 비워 실제 값을 보여준다.
    setBuffer(null)
    onStep(unit, delta)
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 증가`}
        onClick={() => step(1)}
      >
        ▲
      </button>

      <input
        className={INPUT_CLASS}
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={MAX_UNIT[unit]}
        value={shown}
        onFocus={(e) => e.target.select()}
        onChange={(e) => commit(e.target.value.replace(/\D/g, '').slice(0, 2))}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={(e) => {
          composing.current = false
          commit(e.target.value.replace(/\D/g, '').slice(0, 2))
        }}
        onBlur={() => setBuffer(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            step(1)
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            step(-1)
          }
        }}
      />

      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 감소`}
        onClick={() => step(-1)}
      >
        ▼
      </button>
    </div>
  )
}

// 시·분·초 설정 박스. idle 상태에서만 렌더링된다.
export default function TimeSpinner({ draft, onStep, onSet }) {
  return (
    <div className="flex items-center gap-1 rounded-2xl border border-[#2f343d] bg-[#1e2127] px-6 py-4">
      {Object.keys(MAX_UNIT).map((unit, index) => (
        <div key={unit} className="flex items-center gap-1">
          {index > 0 && (
            <span className="pb-1 text-[2rem] font-semibold text-[#ff8c2b]">:</span>
          )}
          <UnitInput unit={unit} value={draft[unit]} onStep={onStep} onSet={onSet} />
        </div>
      ))}
    </div>
  )
}
