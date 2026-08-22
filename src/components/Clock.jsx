import { formatClock } from '../lib/time.js'

export default function Clock({ now }) {
  return (
    <div className="absolute top-20 left-1/2 -translate-x-1/2 text-[1.1rem] tracking-[0.05em] text-black/55 tabular-nums">
      {formatClock(now)}
    </div>
  )
}
