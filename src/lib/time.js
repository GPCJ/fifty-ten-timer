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
