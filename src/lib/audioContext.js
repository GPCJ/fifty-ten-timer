// AudioContext는 브라우저당 개수 제한이 있어 하나만 만들어 공유한다.
// 알람 비프음과 백그라운드 keepalive가 같은 컨텍스트를 쓴다.
let ctx = null

// 주의: 조회 함수가 아니라 "없으면 만든다"까지 하는 함수다.
// "비프음을 낼 수 있나?"를 판단하려고 호출하면 판단 자체가 컨텍스트를 만든다.
// 생성 실패는 캐시하지 않는다 — 일시적 실패였다면 다음 호출에서 회복되는 편이 낫다.
export function getAudioContext() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  try {
    ctx = new AudioCtx()
  } catch {
    ctx = null
  }
  return ctx
}

// 브라우저 자동재생 정책: 사용자 제스처 시점에 컨텍스트를 깨워 둬야 한다.
export function resumeAudioContext() {
  const c = getAudioContext()
  if (c && c.state === 'suspended') c.resume()
  return c
}
