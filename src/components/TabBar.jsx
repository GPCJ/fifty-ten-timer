const TABS = [
  { id: 'cycle', label: '50-10' },
  { id: 'timer', label: '타이머' },
]

// 밝은 배경(50-10)과 다크 배경(타이머) 양쪽에 놓이므로
// 기존 ⚙ 버튼과 같은 반투명 흰색 판을 깔아 두 경우 모두 읽히게 한다.
export default function TabBar({ tab, onChange, running }) {
  return (
    <div className="absolute top-[18px] left-[18px] flex gap-1 rounded-full bg-white/70 p-1 shadow-[0_2px_8px_rgba(0,0,0,0.15)]">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[0.9rem] transition-colors ${
            tab === id
              ? 'bg-[#2a2d34] font-semibold text-white'
              : 'bg-transparent text-black/55 hover:text-black/80'
          }`}
          onClick={() => onChange(id)}
        >
          {label}
          {running[id] && (
            <span
              className="text-[0.6rem] text-[#ff8c2b]"
              aria-label="실행 중"
              title="실행 중"
            >
              ●
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
