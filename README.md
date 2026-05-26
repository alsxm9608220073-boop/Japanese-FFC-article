# 🏥 日本 健康機能食品 モニター — 배포 가이드

팀원 누구나 접속 가능한 PWA 형식의 일본 건강기능식품 모니터링 앱입니다.

---

## 🚀 Vercel 무료 배포 (추천, 5분 완성)

### 1단계: GitHub에 업로드
1. [github.com](https://github.com) 접속 → 우상단 `+` → **New repository**
2. Repository 이름: `jp-health-monitor`
3. Public 선택 → **Create repository**
4. 이 폴더의 파일을 모두 드래그 앤 드롭으로 업로드
5. **Commit changes** 클릭

### 2단계: Vercel에 연결
1. [vercel.com](https://vercel.com) 접속 → **Sign up with GitHub** (무료)
2. **Add New Project** → GitHub 저장소에서 `jp-health-monitor` 선택
3. **Deploy** 클릭 → 약 30초 후 완료
4. `https://jp-health-monitor.vercel.app` 형식의 URL 생성됨

### 3단계: 팀원에게 공유
생성된 URL을 Slack/Teams/LINE으로 공유하면 끝!

---

## 📱 PWA 앱으로 설치하는 방법

### 스마트폰 (iOS/Android)
1. Safari(iOS) 또는 Chrome(Android)으로 URL 접속
2. iOS: 공유 버튼 → **홈 화면에 추가**
3. Android: 브라우저 메뉴 → **홈 화면에 추가** 또는 앱 내 배너 클릭

### PC (Chrome/Edge)
- 주소창 우측의 설치 아이콘 클릭

---

## ⚙️ 설정 변경

### API 키 (현재: 자동 처리됨)
이 앱은 Claude API를 사용합니다. Vercel 환경에서 API 키는 자동으로 처리됩니다.
직접 호스팅할 경우 `js/app.js`의 fetch 헤더에 API 키를 추가하세요.

### 모니터링 소스 추가
`js/app.js`의 `SOURCES` 배열에 새 소스를 추가할 수 있습니다.

---

## 📁 파일 구조

```
jp-health-monitor/
├── index.html          # 메인 페이지
├── manifest.json       # PWA 설정
├── sw.js               # Service Worker (오프라인 지원)
├── vercel.json         # Vercel 배포 설정
├── css/
│   └── style.css       # 스타일
├── js/
│   └── app.js          # 앱 로직 + Claude API 연동
└── icons/
    ├── icon-192.png    # PWA 아이콘 (소)
    └── icon-512.png    # PWA 아이콘 (대)
```

---

## 🔄 데이터 업데이트

- **수동**: 「最新情報を取得」 버튼 클릭
- **자동**: 브라우저 새로고침 시 캐시된 데이터 표시, 버튼으로 최신화
- **오프라인**: 마지막으로 취득한 데이터를 캐시에서 표시

---

*Made with Claude AI — Anthropic*
