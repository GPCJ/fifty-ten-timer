import TimeSpinner from './TimeSpinner.jsx'
import { formatHMS } from '../lib/time.js'
import { MAX_MESSAGE_LENGTH } from '../constants.js'

const PRIMARY_BUTTON =
  'h-12 w-40 cursor-pointer rounded-full border-0 bg-[#ff8c2b] text-[1.05rem] font-semibold text-[#14161a] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35'

const GHOST_BUTTON =
  'h-12 w-32 cursor-pointer rounded-full border border-[#2f343d] bg-transparent text-[1.05rem] text-[#9aa1ac] transition-colors hover:border-[#4a515c] hover:text-[#e8eaed]'

const MESSAGE_INPUT =
  'h-12 w-full rounded-xl border border-[#2f343d] bg-[#1e2127] pr-10 pl-4 text-[0.95rem] text-[#e8eaed] outline-none placeholder:text-[#7b828d] focus:border-[#4a515c]'

const CLEAR_BUTTON =
  'absolute top-1/2 right-3 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[1.1rem] leading-none text-[#9aa1ac] hover:text-[#e8eaed]'

export default function CustomTimerView({ timer, permission, onStart }) {
  const isIdle = timer.status === 'idle'

  return (
    // 최소 높이만 고정: idle 콘텐츠(~308px)가 running/paused 콘텐츠(~136~183px)보다 커서
    // justify-center로 인해 두 상태의 숫자 y좌표는 어차피 다르다. 이 min-h는 그 위치를
    // 맞추는 게 아니라, 콘텐츠가 늘어나도 바깥 컨테이너 자체가 줄어들지 않게(찌그러지지
    // 않게) 막는 용도다.
    <div className="flex min-h-[22rem] w-[22rem] flex-col items-center justify-center gap-6">
      {isIdle ? (
        <>
          <TimeSpinner draft={timer.draft} onStep={timer.stepUnit} onSet={timer.setUnit} />

          <div className="relative w-full">
            <input
              className={MESSAGE_INPUT}
              type="text"
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="알림 문구"
              placeholder='알림 문구 (비우면 "타이머 종료")'
              value={timer.message}
              onChange={(e) => timer.setMessage(e.target.value)}
            />
            {timer.message !== '' && (
              <button
                type="button"
                className={CLEAR_BUTTON}
                aria-label="알림 문구 지우기"
                onClick={timer.clearMessage}
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!timer.canStart}
            onClick={onStart}
          >
            시작
          </button>
        </>
      ) : (
        <>
          <div
            className={`text-[4rem] leading-none font-semibold tabular-nums ${
              timer.status === 'paused' ? 'text-[#9aa1ac]' : 'text-[#e8eaed]'
            }`}
          >
            {formatHMS(timer.remainingMs)}
          </div>

          {timer.message !== '' && (
            <p className="m-0 max-w-full truncate px-2 text-center text-[0.95rem] text-[#9aa1ac]">
              {timer.message}
            </p>
          )}

          <div className="flex gap-3">
            {timer.status === 'running' ? (
              <button type="button" className={PRIMARY_BUTTON} onClick={timer.pause}>
                일시정지
              </button>
            ) : (
              <button type="button" className={PRIMARY_BUTTON} onClick={timer.resume}>
                재개
              </button>
            )}
            <button type="button" className={GHOST_BUTTON} onClick={timer.cancel}>
              취소
            </button>
          </div>
        </>
      )}

      {(permission === 'denied' || permission === 'unsupported') && (
        <p className="m-0 text-center text-[0.85rem] text-[#9aa1ac]">
          OS 알림이 차단돼 소리로만 알려요
        </p>
      )}
    </div>
  )
}
