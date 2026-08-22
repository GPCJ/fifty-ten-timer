// 작업 종료 → 알람이 울리는 시각 (정시 50분).
// 휴식은 :50 → :00 (10분) 동안 진행된다.
export const ALARM_MINUTE = 50

// 두 타이머의 공통 틱 주기 (ms). useTimerCycle과 useCustomTimer가 함께 쓴다.
export const TICK_MS = 250

// 알림 문구를 비워 두었을 때 쓰는 기본 제목과 본문.
export const DEFAULT_NOTIFICATION_TITLE = '타이머 종료'
export const NOTIFICATION_BODY = '설정한 시간이 끝났어요'

// 알림 문구 최대 길이.
export const MAX_MESSAGE_LENGTH = 100
