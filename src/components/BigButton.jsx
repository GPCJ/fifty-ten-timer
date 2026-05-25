// 중앙 아날로그 버튼 — 항상 표시되며, active=false면 보이되 눌리지 않는다.
const BUTTON_CLASS = [
  'h-60 w-60 rounded-full border-0 text-[2.4rem] font-bold text-white tabular-nums select-none cursor-pointer',
  'transition-all duration-100',
  // 입체감을 주는 방사형 그라데이션 + 다층 그림자
  '[background:radial-gradient(circle_at_35%_30%,#5a5f6b,#2a2d34)]',
  '[box-shadow:0_10px_24px_rgba(0,0,0,0.28),inset_0_2px_6px_rgba(255,255,255,0.25),inset_0_-8px_14px_rgba(0,0,0,0.35)]',
  // 활성 상태 상호작용
  'enabled:hover:-translate-y-0.5',
  'enabled:active:translate-y-[3px] enabled:active:scale-[0.98]',
  'enabled:active:[box-shadow:0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_6px_rgba(0,0,0,0.4)]',
  // 비활성: 보이지만 눌리지 않음
  'disabled:cursor-not-allowed disabled:opacity-[0.55] disabled:grayscale-[0.4]',
].join(' ')

export default function BigButton({ label, active, onPress }) {
  return (
    <button className={BUTTON_CLASS} onClick={onPress} disabled={!active}>
      {label}
    </button>
  )
}
