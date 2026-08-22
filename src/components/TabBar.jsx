const TABS = [
  { id: 'cycle', label: '50-10' },
  { id: 'timer', label: '타이머' },
]

// 밝은 배경(50-10)과 다크 배경(타이머) 양쪽에 놓이므로
// 기존 ⚙ 버튼과 같은 반투명 흰색 판을 깔아 두 경우 모두 읽히게 한다.
// 판이 배경과 합성되는 색이 배경마다 달라서, 글자·점 색은 다섯 배경
// (밝은 회색·흰색·하늘색·오렌지·다크) 전부에서 대비 기준을 넘는 값으로 고른다.
export default function TabBar({ tab, onChange, running }) {
  return (
    <div className="absolute top-[18px] left-[18px] flex gap-1 rounded-full bg-white/70 p-1 shadow-[0_2px_8px_rgba(0,0,0,0.15)]">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          // 활성 탭을 배경색으로만 알리면 스크린 리더는 어느 화면인지 알 수 없다.
          aria-pressed={tab === id}
          className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[0.9rem] transition-colors ${
            tab === id
              ? 'bg-[#2a2d34] font-semibold text-white'
              : 'bg-transparent text-black/65 hover:text-black/85'
          }`}
          onClick={() => onChange(id)}
        >
          {label}
          {running[id] && (
            // 기본 <span>은 role=generic이라 aria-label이 무시될 수 있다.
            // role="img"를 줘야 라벨이 확실히 읽힌다.
            <span
              role="img"
              className="text-[0.6rem] text-[#b35a00]"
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
