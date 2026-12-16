
# 지피티 카드 시뮬레이터 (GPT Card Simulator)

스트리머 지피티(GPT)의 레전드 방송 모먼트를 3D 부스터 팩으로 개봉하고 수집할 수 있는 웹 기반 팬메이드 트레이딩 카드(TCG) 시뮬레이터입니다.

## 주요 기능

- **3D 부스터 팩 개봉 연출**
  - 마우스/터치 움직임에 반응하는 입체 카드팩 및 앞·뒷면 전환
  - 상단 절취선 직접 드래그 개봉 및 1팩 / 5팩 연속 개봉 지원
- **6단계 등급 및 홀로그램·특수 이펙트**
  - `MUR` · `UR` · `SSR` · `SR` · `R` · `N` 등급별 확률 가중치 추첨
  - 3D 틸트 홀로그램 반사, 등급별 후광·파티클·상단 컷인 배너 및 Web Audio 효과음
- **지창 도감 & 클립 재생**
  - 등급별·보유 여부별 필터링 및 실시간 수집률 집계 (`localStorage` 자동 저장)
  - 도감 카드 중앙 확대 포커스 및 원본 방송 클립 영상 재생 모달
- **편의 UI**
  - 상단 헤더 팬송 BGM 플레이어 및 음량 조절
  - 다크 모드 / 라이트 모드 테마 전환

## 폴더 구조

```text
jichang-gacha/
├── index.html                  # 메인 페이지 및 모달 레이아웃
├── README.md                   # 프로젝트 안내 문서
├── assets/                     # 카드 썸네일 및 팩 디자인 리소스
├── css/
│   ├── base.css                # 다크/라이트 테마 변수, 등급 배지, 컷인 배너
│   ├── pack3d.css              # 3D 입체 카드팩 및 절취선 애니메이션
│   ├── card.css                # 홀로그램 카드 및 등급별 오라·반사 효과
│   └── ui.css                  # 헤더, BGM 플레이어, 도감 그리드, 모달 스타일
└── js/
    ├── main.js                 # 앱 진입점 및 전역 이벤트 연결
    ├── data/
    │   └── cardsData.js        # 전체 카드 데이터 및 등급별 출현 확률
    ├── state/
    │   └── store.js            # 보유 카드·개봉 수·테마 상태 관리
    ├── audio/
    │   ├── bgmPlayer.js        # 유튜브 팬송 BGM 플레이어 제어
    │   └── soundEngine.js      # 효과음(SFX) Web Audio 엔진
    ├── components/
    │   ├── packController.js   # 3D 카드팩 회전 및 절취선 드래그 물리 처리
    │   ├── cardRenderer.js     # 카드 DOM 생성, 3D 틸트, 1팩/5팩 연출
    │   └── collectionView.js   # 지창 도감 렌더링, 필터, 중앙 확대 모달
    ├── effects/
    │   └── revealEffects.js    # 고등급 카드 개봉 파티클 및 화면 연출
    └── utils/
        └── helpers.js          # 확률 추첨, 기본 일러스트, 유틸리티 함수
