# 50-10 타이머

정시 **:50**까지 작업하고 **:50 → :00** 10분 동안 휴식하는 사이클을 배경색으로 표현하는 웹앱.

## 동작

1. 중앙 버튼을 누르면 이번 정시 **:50까지 카운트다운**이 시작됩니다.
2. **:50**이 되면 알람이 울리고 **10분 휴식 타이머**가 시작되며 배경이 **하늘색**으로 바뀝니다.
3. **:00**이 되면 배경이 **오렌지색**으로 바뀌고, 버튼을 누르면 사이클이 리셋됩니다.

- 분 50~59 구간은 사이클과 무관하게 항상 **하늘색**이며, 이 동안에는 버튼이 비활성화됩니다.
- 알람 소리는 우측 상단 ⚙️에서 오디오 파일로 교체할 수 있습니다(브라우저에 저장). 미설정 시 기본 비프음이 재생됩니다.

> 배경색은 임시값이며 추후 확정 예정입니다.

## 사용자 지정 타이머

좌측 상단 `타이머` 탭에서 시·분·초를 직접 지정하는 타이머를 쓸 수 있다.

- ▲▼로 값을 조절하거나 숫자를 클릭해 직접 입력한다 (시 0–23, 분·초 0–59).
  숫자 칸에서 ↑↓ 방향키도 동작한다.
- 알림 문구를 적어 두면 타이머가 끝날 때 **OS 알림**의 제목으로 뜬다. 비우면
  `타이머 종료`가 쓰인다. `×`로 지운다.
- 설정한 시간과 문구는 브라우저에 저장돼 새로고침해도 유지된다. 실행 중인
  타이머 자체는 저장하지 않으므로, 새로고침하면 설정값만 남고 멈춘다.
- 소리는 **윈도우 알림음**에 맡긴다. 앱이 따로 소리를 내지 않으므로 ⚙의 알람
  소리 설정은 50-10 사이클에만 적용된다. 알림 권한을 차단한 경우에만 기본
  비프음이 대신 울린다.
- 50-10 사이클과 **동시에** 돌아간다. 탭 라벨의 ●는 그 탭에서 실제로 카운트가
  도는 중이라는 뜻이다 (일시정지 중에는 뜨지 않는다).

### 알림이 오는 조건

브라우저 탭이 열려 있어야 한다. 탭이 오래 숨겨져 있어도 정확하도록, 타이머가
도는 동안에는 들리지 않는 소리를 흘려보내 Chrome의 백그라운드 타이머 스로틀링을
면제받는다. 이때 탭에 스피커 아이콘이 표시되는 것은 그 대가다.

윈도우 집중 지원(방해 금지)이 켜져 있으면 알림이 표시되지 않고, 앱은 이를 알
방법이 없어 아무 소리도 나지 않는다.

## 기술 스택

- Vite + React 19
- Tailwind CSS v4 (`@tailwindcss/vite`)
- vitest (순수 로직 테스트)

## 개발

```bash
npm install
npm run dev      # 개발 서버 (http://localhost:5173)
npm run build    # 프로덕션 빌드
npm run preview  # 빌드 결과 미리보기
npm test         # 테스트 실행
npm run test:watch  # 감시 모드
```

## 구조

```
src/
  App.jsx                  # 조립 (탭 상태 + 훅 연결 + 배경 분기)
  constants.js             # ALARM_MINUTE, TICK_MS, 알림 문구 상수
  lib/
    time.js                # 시간 계산/포맷 유틸 (순수)
    timerMachine.js        # 커스텀 타이머 상태 머신 (순수 리듀서)
    timerStorage.js        # 커스텀 타이머 설정값 저장·검증
    audioContext.js        # AudioContext 싱글턴
    beep.js                # 기본 비프음
  hooks/
    useTimerCycle.js       # 50-10 상태 머신
    useCustomTimer.js      # 커스텀 타이머 (틱·저장·종료 콜백)
    useOsNotification.js   # OS 알림 권한·발화
    useAudioKeepalive.js   # 백그라운드 스로틀링 면제
    useAlarmSound.js       # 알람 재생·localStorage (50-10 전용)
  components/
    TabBar.jsx             # 상단 탭
    CycleView.jsx          # 50-10 화면
    CustomTimerView.jsx    # 커스텀 타이머 화면
    TimeSpinner.jsx        # 시·분·초 스피너
    Clock.jsx              # 상단 시계
    BigButton.jsx          # 중앙 아날로그 버튼
    StatusText.jsx         # 상태 안내 문구
    SoundSettings.jsx      # 알람 파일 설정 패널
```

## 테스트

순수 함수와 상태 머신만 자동 테스트한다 (`environment: 'node'`, jsdom 없음).
브라우저·Web Audio·Notification에 의존하는 부분은 모킹하지 않고
`docs/superpowers/plans/2026-08-22-custom-timer-manual-checks.md`의 수동
체크리스트로 검증한다.

