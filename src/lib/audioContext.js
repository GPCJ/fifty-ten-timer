// AudioContext는 브라우저당 개수 제한이 있어 하나만 만들어 공유한다.
// 알람 비프음과 백그라운드 keepalive가 같은 컨텍스트를 쓴다.
let ctx = null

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
