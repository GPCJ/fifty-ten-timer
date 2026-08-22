import { useState } from 'react'
import { MAX_UNIT } from '../lib/timerMachine.js'

const ARROW_CLASS =
  'flex h-8 w-12 cursor-pointer items-center justify-center rounded-md border-0 bg-white/5 text-[0.9rem] text-[#9aa1ac] transition-colors hover:bg-white/12 hover:text-[#e8eaed]'

const INPUT_CLASS =
  'w-16 rounded-md border-0 bg-transparent text-center text-[2.6rem] font-semibold text-[#e8eaed] tabular-nums outline-none focus:bg-white/8'

const UNIT_LABEL = { h: '시', m: '분', s: '초' }

function UnitInput({ unit, value, onStep, onSet }) {
  // 타이핑 중에는 버퍼를 보여준다. 포커스가 없으면 null이고 확정값을 보여준다.
  const [buffer, setBuffer] = useState(null)
  const shown = buffer ?? String(value).padStart(2, '0')
  const label = UNIT_LABEL[unit]

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 증가`}
        onClick={() => onStep(unit, 1)}
      >
        ▲
      </button>

      <input
        className={INPUT_CLASS}
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={shown}
        onFocus={(e) => {
          setBuffer(String(value))
          e.target.select()
        }}
        onChange={(e) => setBuffer(e.target.value.replace(/\D/g, '').slice(0, 2))}
        onBlur={() => {
          onSet(unit, buffer === '' || buffer === null ? 0 : Number(buffer))
          setBuffer(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />

      <button
        type="button"
        className={ARROW_CLASS}
        aria-label={`${label} 감소`}
        onClick={() => onStep(unit, -1)}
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
