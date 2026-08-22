// 시간 계산 · 포맷 유틸 (순수 함수)

// now로부터 targetMinute(:00 또는 :50)까지 남은 ms.
export function msUntilMinute(now, targetMinute) {
  const t = new Date(now)
  t.setSeconds(0, 0)
  t.setMinutes(targetMinute)
  if (t <= now) t.setHours(t.getHours() + 1)
  return t - now
}

export function formatMMSS(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatClock(d) {
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

// 남은 ms를 카운트다운 표기로. 1시간 미만이면 MM:SS, 이상이면 H:MM:SS.
// 남은 밀리초는 올림한다 — "1초 남음"이 0으로 보이면 안 되기 때문.
export function formatHMS(ms) {
  // NaN·Infinity 등 유한하지 않은 값은 화면에 "NaN:NaN"으로 새지 않도록 0으로 내린다.
  if (!Number.isFinite(ms)) return '00:00'
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

// 직접 입력한 값을 0..max로 자른다.
export function clampUnit(value, max) {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return 0
  return Math.min(max, Math.max(0, n))
}

// ▲▼ 버튼용. 0..max를 벗어나면 반대쪽 끝으로 순환한다.
export function wrapUnit(value, max) {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return 0
  const size = max + 1
  return ((n % size) + size) % size
}
