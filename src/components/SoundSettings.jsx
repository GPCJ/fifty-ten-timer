// 알람 소리 설정 패널. alarm은 useAlarmSound()가 반환한 객체.
const LINK_CLASS =
  'cursor-pointer border-0 bg-transparent p-0 text-[0.9rem] text-blue-600'

export default function SoundSettings({ alarm, onClose }) {
  return (
    <div className="absolute top-[70px] right-[18px] flex w-70 flex-col gap-3 rounded-xl bg-white p-4 shadow-[0_12px_32px_rgba(0,0,0,0.22)]">
      <div className="flex items-center justify-between">
        <strong>알람 소리</strong>
        <button className={LINK_CLASS} onClick={onClose}>
          닫기
        </button>
      </div>

      <p className="m-0 text-[0.9rem] break-all text-[#555]">
        현재: {alarm.hasCustom ? alarm.fileName : '기본 비프음'}
      </p>

      <label className="flex flex-col gap-1.5 text-[0.9rem] text-[#333]">
        오디오 파일 선택
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) alarm.setFile(file)
            e.target.value = ''
          }}
        />
      </label>

      <div className="flex gap-3.5">
        <button className={LINK_CLASS} onClick={alarm.preview}>
          미리듣기
        </button>
        {alarm.hasCustom && (
          <button className={LINK_CLASS} onClick={alarm.clearFile}>
            기본음으로
          </button>
        )}
      </div>

      {alarm.error && (
        <p className="m-0 text-[0.85rem] text-[#c0392b]">{alarm.error}</p>
      )}
    </div>
  )
}
