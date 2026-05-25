# 50-10 타이머

정시 **:50**까지 작업하고 **:50 → :00** 10분 동안 휴식하는 사이클을 배경색으로 표현하는 웹앱.

## 동작

1. 중앙 버튼을 누르면 이번 정시 **:50까지 카운트다운**이 시작됩니다.
2. **:50**이 되면 알람이 울리고 **10분 휴식 타이머**가 시작되며 배경이 **하늘색**으로 바뀝니다.
3. **:00**이 되면 배경이 **오렌지색**으로 바뀌고, 버튼을 누르면 사이클이 리셋됩니다.

- 분 50~59 구간은 사이클과 무관하게 항상 **하늘색**이며, 이 동안에는 버튼이 비활성화됩니다.
- 알람 소리는 우측 상단 ⚙️에서 오디오 파일로 교체할 수 있습니다(브라우저에 저장). 미설정 시 기본 비프음이 재생됩니다.

> 배경색은 임시값이며 추후 확정 예정입니다.

## 기술 스택

- Vite + React 19
- Tailwind CSS v4 (`@tailwindcss/vite`)

## 개발

```bash
npm install
npm run dev      # 개발 서버 (http://localhost:5173)
npm run build    # 프로덕션 빌드
npm run preview  # 빌드 결과 미리보기
```

## 구조

```
src/
  App.jsx              # 조립 (훅 연결 + 컴포넌트 배치)
  constants.js         # ALARM_MINUTE
  lib/time.js          # 시간 계산/포맷 유틸
  hooks/
    useTimerCycle.js   # 상태 머신 (phase 전환·카운트다운·배경 모드)
    useAlarmSound.js   # 알람 재생·localStorage
  components/
    Clock.jsx          # 상단 시계
    BigButton.jsx      # 중앙 아날로그 버튼
    StatusText.jsx     # 상태 안내 문구
    SoundSettings.jsx  # 알람 파일 설정 패널
```
