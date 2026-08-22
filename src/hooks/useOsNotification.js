import { useCallback, useState } from 'react'
import { NOTIFICATION_BODY } from '../constants.js'

function currentPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission // 'default' | 'granted' | 'denied'
}

// 브라우저 알림 권한 조회·요청과 발화를 담당한다.
// permission이 'granted'가 아니면 notify()는 false를 돌려주고, 호출자가
// 소리 폴백 같은 대안을 선택한다.
export function useOsNotification() {
  const [permission, setPermission] = useState(currentPermission)

  // 반드시 사용자 제스처(클릭 핸들러) 안에서 호출해야 프롬프트가 뜬다.
  const request = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      setPermission('unsupported')
      return 'unsupported'
    }
    if (Notification.permission !== 'default') {
      setPermission(Notification.permission)
      return Notification.permission
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      return result
    } catch {
      setPermission('denied')
      return 'denied'
    }
  }, [])

  // 성공하면 true. 권한이 없거나 실패하면 false.
  const notify = useCallback((title) => {
    if (typeof Notification === 'undefined') return false
    if (Notification.permission !== 'granted') {
      setPermission(Notification.permission)
      return false
    }
    try {
      const n = new Notification(title, {
        body: NOTIFICATION_BODY,
        // 클릭할 때까지 남겨 달라는 '요청'이다. Firefox는 무시하고,
        // Chrome은 macOS 알림 스타일 설정을 따른다. 보장이 아니다.
        requireInteraction: true,
        // 타이머를 연달아 쓰면 안 지운 알림이 쌓인다. 같은 tag로 하나만 유지.
        tag: 'custom-timer-done',
      })
      n.onclick = () => {
        window.focus()
        n.close()
      }
      return true
    } catch {
      return false
    }
  }, [])

  return { permission, request, notify }
}
