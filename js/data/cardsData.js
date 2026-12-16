/**
 * [cardsData.js]
 * 등급별 출현 확률, 지창모먼트 121종 카드 데이터(1/121 MUR '지고추' + 2/121~121/121 클립 카드),
 * 등급 자동 배정(카드 배열 순서 = 순위), 스탯 자동 생성,
 * 및 배열 순서 기준 카드 번호(cardIndex / totalCards) 산출 유틸리티
 */

/* ========================================================================
 *  등급 설정 (여기 숫자만 바꾸면 모든 카드의 등급이 자동 재배정됩니다)
 *  - 카드 배열 순서 = 순위. 맨 앞 카드부터 MUR → UR → SSR → SR → R → N 순으로 배정
 * ====================================================================== */
export const GRADE_ORDER = ['MUR', 'UR', 'SSR', 'SR', 'R', 'N'];

// 등급별 카드 장수 (합계 = 전체 카드 수 121)
export const GRADE_COUNTS = {
  MUR: 1,
  UR: 4,
  SSR: 10,
  SR: 20,
  R: 35,
  N: 51
};

// 등급별 출현 확률 % (합계 = 100)
export const GRADE_WEIGHTS = {
  MUR: 0.3,
  UR: 1.5,
  SSR: 5,
  SR: 13,
  R: 30,
  N: 50.2
};

export const GRADE_LABELS = {
  MUR: '???',
  UR: '역대급 지창',
  SSR: '지창 월드컵 4강급',
  SR: '수출 필수용 지창',
  R: '소소 지창',
  N: '일일 퀘스트 지창'
};

// 등급별 썸네일 폴백 SVG 배경색 (같은 등급 안에서 순환 사용)
const GRADE_PALETTE = {
  MUR: [['#78350f', '#fbbf24']],
  UR: [['#7f1d1d', '#dc2626'], ['#881337', '#e11d48'], ['#991b1b', '#f43f5e']],
  SSR: [['#92400e', '#f59e0b'], ['#78350f', '#d97706'], ['#854d0e', '#eab308']],
  SR: [['#581c87', '#9333ea'], ['#6b21a8', '#a855f7'], ['#4c1d95', '#7c3aed'], ['#3b0764', '#a855f7']],
  R: [['#075985', '#0284c7'], ['#0c4a6e', '#0ea5e9'], ['#1e3a8a', '#3b82f6']],
  N: [['#1e293b', '#475569'], ['#0f172a', '#334155'], ['#1f2937', '#4b5563'], ['#18181b', '#3f3f46']]
};

/* ========================================================================
 *  스탯 설정
 *  - 카드에 stats: [지창력, 찐따력, 게이력] 을 직접 적으면 그 값을 사용
 *  - 없으면 등급 범위 안에서 id 기반으로 항상 같은 값을 자동 생성
 * ====================================================================== */
export const STAT_LABELS = ['지창력', '찐따력', '게이력'];

const STAT_RANGE = {
  MUR: [100, 100],
  UR: [90, 99],
  SSR: [80, 92],
  SR: [65, 85],
  R: [45, 70],
  N: [20, 55]
};

function seededRatio(seedText) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

function makeStats(id, grade) {
  const [min, max] = STAT_RANGE[grade] || [20, 55];
  return STAT_LABELS.map((_, i) => Math.round(min + (max - min) * seededRatio(`${id}:${i}`)));
}

/**
 * 원본 카드 배열(순위 순서)에 GRADE_COUNTS 기준으로 grade / bgColors / stats 부여
 */
function applyGrades(rawCards) {
  const gradeSeq = GRADE_ORDER.flatMap((g) => Array(GRADE_COUNTS[g] || 0).fill(g));
  const lastGrade = GRADE_ORDER[GRADE_ORDER.length - 1];
  const weightSum = GRADE_ORDER.reduce((sum, g) => sum + (GRADE_WEIGHTS[g] || 0), 0);

  if (gradeSeq.length !== rawCards.length) {
    console.warn(
      `[cardsData] 등급별 장수 합(${gradeSeq.length}) ≠ 전체 카드 수(${rawCards.length}). 남는 카드는 ${lastGrade}로 배정됩니다.`
    );
  }
  if (Math.abs(weightSum - 100) > 0.01) {
    console.warn(`[cardsData] 등급별 확률 합이 100이 아닙니다. (현재 ${weightSum.toFixed(2)}%)`);
  }

  const used = {};
  return rawCards.map((card, idx) => {
    const grade = gradeSeq[idx] || lastGrade;
    used[grade] = (used[grade] || 0) + 1;

    const palette = GRADE_PALETTE[grade];
    const bgColors = palette[(used[grade] - 1) % palette.length];

    return { ...card, grade, bgColors, stats: card.stats || makeStats(card.id, grade) };
  });
}

const RAW_CARDS = [
  // ==========================================================================
  // 1 / 121 : MUR 등급 (단 1종 · 카드정보 미정)
  // ==========================================================================
  {
    id: 'gpt_mur_01',
    grade: 'MUR',
    title: '지고추',
    broadcast: '???',
    description: '',
    hashtags: ['#나는야지고추', '#고점추', '#지차라차라창창'],
    imageUrl: './assets/thumbs/mur_jigochu.jpg',
    clipUrl: 'https://www.youtube.com/watch?v=P6ylrwd2E6c',
    emoji: '🌶️',
    bgColors: ['#78350f', '#fbbf24']
  },

  // ==========================================================================
  // 2 / 121 ~ 11 / 121 : UR 등급 (10종)
  // ==========================================================================
  {
    id: 'gpt_001',
    grade: 'UR',
    title: '마병대 2 런쳐 다운 주소 유출해서 서버 오픈 1시간 지연시킨 지석윤',
    broadcast: '마병대 2 서버 오픈 방송 중',
    description: '전설의 런처 다운로드 주소 생방송 유출 사건으로 서버 오픈을 1시간 지연시킨 초대형 지창',
    hashtags: ['#마병대2', '#런처유출', '#서버지연'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340441.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/149146791',
    emoji: '🚨',
    bgColors: ['#7f1d1d', '#dc2626']
  },
  {
    id: 'gpt_002',
    grade: 'UR',
    title: '기장님 모시고 6시간 세팅쇼하는 지석윤 (풀영상, 알잘딱으로 넘겨주셈)',
    broadcast: '합방 & 장비 세팅 방송 중',
    description: '기장님을 모셔놓고 본 게임은 시작도 못 한 채 6시간 내내 장비 세팅만 이어간 레전드 세팅쇼',
    hashtags: ['#6시간세팅쇼', '#기장님', '#지창레전드'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343422.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/133173349?change_second=9334',
    emoji: '🔧',
    bgColors: ['#881337', '#e11d48']
  },
  {
    id: 'gpt_003',
    grade: 'UR',
    title: 'ctrl+w 누르고 게임 끄는 지석윤',
    broadcast: '게임 플레이 방송 중',
    description: '단축키 한 번 잘못 눌러 실행 중이던 창과 게임을 빛의 속도로 강제 종료시킨 황당 모먼트',
    hashtags: ['#CtrlW', '#강제종료', '#단축키참사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343528.jpg',
    clipUrl: 'https://youtu.be/fJWwp679Z2g?si=MvESpIxZxpZnuf5A',
    emoji: '⌨️',
    bgColors: ['#7f1d1d', '#ef4444']
  },
  {
    id: 'gpt_004',
    grade: 'UR',
    title: '납치 꽁트쇼하다가 행인이 경찰에 신고할 뻔해서 머쓱해진 지석윤',
    broadcast: '야외 꽁트 방송 중',
    description: '리얼한 납치 상황극을 펼치다 지나가던 시민이 실제 상황으로 오해해 경찰 신고 직전까지 간 사건',
    hashtags: ['#야방사고', '#납치꽁트', '#머쓱타드'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21250547.jpg',
    clipUrl: 'https://youtu.be/LBmB-rpt6vc',
    emoji: '🚓',
    bgColors: ['#991b1b', '#f43f5e']
  },
  {
    id: 'gpt_005',
    grade: 'UR',
    title: '먹고 뱉는 지석윤',
    broadcast: '먹방 & 소통 방송 중',
    description: '호기롭게 한 입 넣었다가 표정 관리에 실패하고 그대로 뱉어버린 직관적 리액션',
    hashtags: ['#먹고뱉기', '#솔직리액션'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20120322.jpg',
    clipUrl: 'https://youtu.be/xDkGSkgkpCI?si=5I_Y-sDx2Np6BqY4',
    emoji: '🤮',
    bgColors: ['#7f1d1d', '#dc2626']
  },
  {
    id: 'gpt_006',
    grade: 'UR',
    title: '마크 캐릭터 고개 끄덕이라니까 현실 고개 끄덕이는 지석윤',
    broadcast: '마인크래프트 합방 중',
    description: '인게임 캐릭터로 고개를 끄덕이라는 말에 캠 화면 속 본인이 직접 고개를 끄덕인 물아일체 장면',
    hashtags: ['#물아일체', '#현실끄덕', '#마크지창'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20542635.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/164046907',
    emoji: '🙂',
    bgColors: ['#881337', '#be123c']
  },
  {
    id: 'gpt_007',
    grade: 'UR',
    title: '소개팅 가는 도중에 차 퍼져서 소개팅 노쇼한 지석윤',
    broadcast: '야외 이동 방송 중',
    description: '설레는 소개팅 약속 장소로 향하던 중 차량이 멈춰 서며 본의 아니게 노쇼 엔딩을 맞은 날',
    hashtags: ['#소개팅노쇼', '#차량고장', '#억까레전드'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20039340.jpg',
    clipUrl: 'https://youtu.be/1YlhNBfbsLU',
    emoji: '🚗',
    bgColors: ['#7f1d1d', '#b91c1c']
  },
  {
    id: 'gpt_008',
    grade: 'UR',
    title: '투냥츠와 모요한테 메세지로 혼동주는 지석윤',
    broadcast: '합방 섭외 & 소통 중',
    description: '투냥츠와 모요에게 헷갈리는 메시지를 보내 양쪽 모두를 대혼란에 빠뜨린 커뮤니케이션 참사',
    hashtags: ['#메시지혼동', '#투냥츠', '#모요'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19458770.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/111785745',
    emoji: '💬',
    bgColors: ['#9f1239', '#e11d48']
  },
  {
    id: 'gpt_009',
    grade: 'UR',
    title: '추천 매크로 적극 권장하는 지석윤',
    broadcast: '솔방 소통 방송 중',
    description: '당당하게 추천 매크로 사용을 적극 권장하며 채팅창을 뒤집어놓은 거침없는 입담',
    hashtags: ['#추천매크로', '#적극권장', '#입담폭발'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22385844.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/185736901',
    emoji: '📢',
    bgColors: ['#7f1d1d', '#dc2626']
  },
  {
    id: 'gpt_010',
    grade: 'UR',
    title: '시상식 중 뒷길로 새서 미아된 지석윤',
    broadcast: '시상식 현장 방송 중',
    description: '엄숙한 시상식 도중 슬쩍 뒷길로 빠졌다가 방향을 잃고 완벽한 미아가 되어버린 순간',
    hashtags: ['#시상식미아', '#길치엔딩'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21961030.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/182041585',
    emoji: '🧭',
    bgColors: ['#881337', '#f43f5e']
  },

  // ==========================================================================
  // 12 / 121 ~ 31 / 121 : SSR 등급 (20종)
  // ==========================================================================
  {
    id: 'gpt_011',
    grade: 'SSR',
    title: '전 날 우스운 사람이 되기 싫다면서 다음 날 바로 지각해 소대원 전원 벌점 3점 주는 지석윤',
    broadcast: '마병대 합숙 방송 중',
    description: '비장하게 다짐한 지 하루 만에 보란 듯이 지각하며 소대원 전원에게 연대책임 벌점 3점을 안긴 장본인',
    hashtags: ['#지각엔딩', '#벌점3점', '#언행불일치'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21329060.jpg',
    clipUrl: 'https://vod.sooplive.com/player/200674775',
    emoji: '⏰',
    bgColors: ['#92400e', '#f59e0b']
  },
  {
    id: 'gpt_012',
    grade: 'SSR',
    title: '배그 치킨 앞에 두고 자기장 밖에서 파밍하려다가 죽은 지석윤',
    broadcast: '배틀그라운드 방송 중',
    description: '치킨이 눈앞인데 끝까지 파밍 본능을 참지 못하고 자기장 밖으로 나갔다가 허무하게 사망',
    hashtags: ['#파밍중독', '#자기장사망', '#치킨증발'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20368981.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162959181',
    emoji: '🍗',
    bgColors: ['#78350f', '#d97706']
  },
  {
    id: 'gpt_013',
    grade: 'SSR',
    title: '들이박다가 쥐창난 지석윤 (풀영상, 알잘딱으로 넘겨주셈)',
    broadcast: '종합게임 방송 중',
    description: '앞뒤 안 가리고 패기롭게 들이박았다가 제대로 역풍을 맞아 처참하게 쥐창난 풀영상',
    hashtags: ['#들이박기', '#쥐창엔딩'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19389577.jpg',
    clipUrl: 'https://youtu.be/BZwTiiA2Rz4?t=740',
    emoji: '💥',
    bgColors: ['#854d0e', '#eab308']
  },
  {
    id: 'gpt_014',
    grade: 'SSR',
    title: '벽 느꼈던 상대 이기자마자 바로 튕겨서 세이브 파일 날아간 지석윤',
    broadcast: '게임 챌린지 방송 중',
    description: '수차례 좌절 끝에 기적처럼 강적을 꺾자마자 게임이 튕기며 세이브 데이터까지 증발한 비극',
    hashtags: ['#세이브증발', '#튕김억까', '#승리무효'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19366189.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/150410075',
    emoji: '💾',
    bgColors: ['#92400e', '#f59e0b']
  },
  {
    id: 'gpt_015',
    grade: 'SSR',
    title: '세팅 2시간하고 VR 기계 거꾸로 끼는 뒷통수에도 눈 달린 지석윤',
    broadcast: 'VR 게임 방송 중',
    description: '2시간 동안 진땀 빼며 세팅을 마친 뒤 VR 헤드셋을 앞뒤 반대로 착용한 신개념 시야 확보',
    hashtags: ['#VR거꾸로', '#2시간세팅', '#뒷통수시야'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19458755.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162628215',
    emoji: '🥽',
    bgColors: ['#78350f', '#f59e0b']
  },
  {
    id: 'gpt_016',
    grade: 'SSR',
    title: '땅에 닿기 1초 전 낙하산 언제 피냐고 물어보는 지석윤',
    broadcast: '낙하 미니게임 방송 중',
    description: '지면 충돌 1초 직전까지 평온하게 낙하산 타이밍을 묻다가 그대로 바닥에 꽂힌 여유만만 낙사',
    hashtags: ['#낙하산타이밍', '#1초전질문'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19366134.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/151034045',
    emoji: '🪂',
    bgColors: ['#854d0e', '#d97706']
  },
  {
    id: 'gpt_017',
    grade: 'SSR',
    title: '마병대 2 2위 달묘에게 1위 축하한다고 하는 지석윤',
    broadcast: '마병대 2 결과 발표 중',
    description: '최종 2위를 차지한 달묘에게 당당하게 1위 축하 인사를 건네며 현장을 술렁이게 만든 말실수',
    hashtags: ['#마병대2', '#달묘', '#순위착각'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340342.jpg',
    clipUrl: 'https://vod.sooplive.com/player/149774871/catch',
    emoji: '🏆',
    bgColors: ['#92400e', '#eab308']
  },
  {
    id: 'gpt_018',
    grade: 'SSR',
    title: '하다하다 방셀도 히든으로 보내는 지석윤',
    broadcast: '팬 소통 & 방셀 전달 중',
    description: '정성 가득한 방셀마저 예상을 깨는 히든 감성으로 보내며 팬들을 당황시킨 독보적 센스',
    hashtags: ['#히든방셀', '#예측불가'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23891738.jpg',
    clipUrl: 'https://vod.sooplive.com/player/202632005',
    emoji: '🎁',
    bgColors: ['#78350f', '#f59e0b']
  },
  {
    id: 'gpt_019',
    grade: 'SSR',
    title: '오아 결혼식에서 양고기 뜯다가 교정기 다 뜯은 지석윤',
    broadcast: '결혼식 하객 후기 방송 중',
    description: '오아 결혼식 피로연에서 양고기를 야무지게 뜯다가 치아 교정기까지 함께 분해해버린 실화',
    hashtags: ['#오아결혼식', '#양고기', '#교정기탈출'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/24626876.jpg',
    clipUrl: 'https://vod.sooplive.com/player/209422657',
    emoji: '🍖',
    bgColors: ['#92400e', '#d97706']
  },
  {
    id: 'gpt_020',
    grade: 'SSR',
    title: '한강 라면 두 개로 기계 한강 만드는 지석윤',
    broadcast: '라면 먹방 방송 중',
    description: '라면 두 개를 동시에 끓이려다 조리 기계를 물바다로 만들며 제목 그대로 한강을 창조한 사건',
    hashtags: ['#한강라면', '#기계침수', '#요리참사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23465956.jpg',
    clipUrl: 'https://youtu.be/e3EMiofq_fo?si=tk2jvC13bWGfhI26',
    emoji: '🍜',
    bgColors: ['#854d0e', '#f59e0b']
  },
  {
    id: 'gpt_021',
    grade: 'SSR',
    title: '렌터카 빌리겠다고 지 면허증 말고 와이프 면허증 챙겨온 신분 도용 지석윤',
    broadcast: '야외 렌터카 수령 방송 중',
    description: '당당하게 지갑에서 꺼낸 면허증이 본인 것이 아닌 와이프 면허증이어서 현장을 초토화시킨 사건',
    hashtags: ['#면허증착각', '#와이프면허증', '#렌터카해프닝'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22521417.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/187522337',
    emoji: '🪪',
    bgColors: ['#78350f', '#eab308']
  },
  {
    id: 'gpt_022',
    grade: 'SSR',
    title: '차랑 기싸움하다가 갑자기 슬퍼지는 지석윤',
    broadcast: '야외 드라이브 방송 중',
    description: '자동차와 팽팽한 기싸움을 벌이다가 순식간에 감정이 급변하며 급우울 모드로 전환된 장면',
    hashtags: ['#차량기싸움', '#급슬픔', '#감정기복'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22102133.jpg',
    clipUrl: 'https://vod.sooplive.com/player/183043021/catch',
    emoji: '😢',
    bgColors: ['#92400e', '#f59e0b']
  },
  {
    id: 'gpt_023',
    grade: 'SSR',
    title: '야외에서 짜장면 배달 시켰는데 젓가락 체크 해제해서 못 먹는 지석윤',
    broadcast: '야외 먹방 방송 중',
    description: '배달 앱에서 일회용 젓가락 미수령을 체크해 야외 한복판에서 짜장면을 눈으로만 먹게 된 참사',
    hashtags: ['#젓가락체크해제', '#짜장면눈팅', '#야방먹방'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21250552.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/173422205',
    emoji: '🥢',
    bgColors: ['#78350f', '#d97706']
  },
  {
    id: 'gpt_024',
    grade: 'SSR',
    title: '고음 지창 듣기 싫었는지 혼자 엎어지는 지석윤의 휴대폰',
    broadcast: '야외 소통 & 노래 방송 중',
    description: '고음 발사 순간 견디지 못한 휴대폰 거치대가 스스로 고개를 숙이며 방송 송출을 거부한 명장면',
    hashtags: ['#휴대폰기절', '#고음지창', '#거치대반란'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22385815.jpg',
    clipUrl: 'https://youtu.be/bgZZO-r_1KQ',
    emoji: '📱',
    bgColors: ['#854d0e', '#f59e0b']
  },
  {
    id: 'gpt_025',
    grade: 'SSR',
    title: '시청자랑 국밥 먹으려다가 건물에 갇힌 지석윤',
    broadcast: '야외 식사 합방 중',
    description: '시청자와 함께 국밥 한 그릇 먹으려다 건물 출입문이 잠겨 꼼짝없이 갇혀버린 돌발 상황',
    hashtags: ['#건물감금', '#국밥실패', '#야방돌발'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22123178.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/183432861',
    emoji: '🍲',
    bgColors: ['#92400e', '#eab308']
  },
  {
    id: 'gpt_026',
    grade: 'SSR',
    title: '스팀 단츄 차단박는 지석윤',
    broadcast: '합방 게임 준비 중',
    description: '스팀 친구 목록에서 단츄를 깔끔하게 차단해버리며 쿨한 결단력을 보여준 순간',
    hashtags: ['#스팀차단', '#단츄', '#칼차단'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21607020.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/174644097',
    emoji: '🚫',
    bgColors: ['#78350f', '#f59e0b']
  },
  {
    id: 'gpt_027',
    grade: 'SSR',
    title: '섹시하게 낙사하는 지석윤',
    broadcast: '게임 플레이 방송 중',
    description: '추락하는 그 순간마저 남다른 포즈와 각도를 유지하며 우아하게 낙사한 명장면',
    hashtags: ['#섹시낙사', '#우아한추락'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21607017.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/177114223',
    emoji: '💃',
    bgColors: ['#854d0e', '#d97706']
  },
  {
    id: 'gpt_028',
    grade: 'SSR',
    title: '입수 전 타이밍 좋게 카메라 엎어지는 지석윤',
    broadcast: '야외 입수 벌칙 방송 중',
    description: '하이라이트인 입수 직전 기가 막힌 타이밍에 카메라가 엎어지며 핵심 장면을 날려버린 방송 천재',
    hashtags: ['#입수타이밍', '#카메라전복', '#결정적순간'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21607014.jpg',
    clipUrl: 'https://vod.sooplive.com/player/214446361',
    emoji: '🌊',
    bgColors: ['#92400e', '#f59e0b']
  },
  {
    id: 'gpt_029',
    grade: 'SSR',
    title: '장바구니에 담아놓고 배달은 안 시키는 지석윤',
    broadcast: '식사 주문 & 소통 중',
    description: '메뉴를 신중하게 고르고 장바구니에 다 담아둔 뒤 정작 결제 버튼을 누르지 않아 하염없이 기다린 사건',
    hashtags: ['#장바구니엔딩', '#주문미완료', '#배고픔주의'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21148529.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/172090899',
    emoji: '🛒',
    bgColors: ['#78350f', '#eab308']
  },
  {
    id: 'gpt_030',
    grade: 'SSR',
    title: '무드 잡으며 편지 쓰고 있는데 마감이라 어두컴컴해진 지석윤',
    broadcast: '야외 감성 방송 중',
    description: '진지하게 감성 잡으며 편지를 쓰는 사이 매장 마감 시간이 되어 조명이 전부 꺼져버린 암전 엔딩',
    hashtags: ['#감성파괴', '#매장마감', '#강제암전'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22263651.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/184649831',
    emoji: '🕯️',
    bgColors: ['#854d0e', '#f59e0b']
  },

  // ==========================================================================
  // 32 / 121 ~ 61 / 121 : SR 등급 (30종)
  // ==========================================================================
  {
    id: 'gpt_031',
    grade: 'SR',
    title: '여르미-빙밍 / 견자희-민결희 2연타석 지창 지석윤',
    broadcast: '스트리머 토크 방송 중',
    description: '여르미와 빙밍, 견자희와 민결희를 연속으로 헷갈리며 2연타석 이름 지창을 터뜨린 순간',
    hashtags: ['#2연타지창', '#이름착각'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21163541.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/172410603',
    emoji: '🎯',
    bgColors: ['#581c87', '#9333ea']
  },
  {
    id: 'gpt_032',
    grade: 'SR',
    title: '히든 들고 전설의 물약컨하는 지석윤',
    broadcast: 'RPG 전투 방송 중',
    description: '히든 아이템을 쥐고서도 기상천외한 물약 컨트롤로 모두를 경악하게 만든 플레이',
    hashtags: ['#물약컨', '#히든아이템'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21071771.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/170205769',
    emoji: '🧪',
    bgColors: ['#6b21a8', '#a855f7']
  },
  {
    id: 'gpt_033',
    grade: 'SR',
    title: '몬스터와 싸우다가 와르르맨션 만드는 지석윤',
    broadcast: '생존 & 건축 게임 방송 중',
    description: '몬스터와 교전하던 중 공들여 지은 건물이 순식간에 와르르 무너져 내린 대참사',
    hashtags: ['#와르르맨션', '#건물붕괴'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20297912.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/157884625',
    emoji: '🏚️',
    bgColors: ['#4c1d95', '#7c3aed']
  },
  {
    id: 'gpt_034',
    grade: 'SR',
    title: '식당에서 터미널 추다가 직원한테 걸린 지석윤',
    broadcast: '야외 식당 방송 중',
    description: '식당 안에서 흥을 주체하지 못하고 터미널 댄스를 추다가 직원과 정면으로 눈이 마주친 순간',
    hashtags: ['#터미널댄스', '#직원목격', '#현타주의'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20418878.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/163294149',
    emoji: '🕺',
    bgColors: ['#3b0764', '#9333ea']
  },
  {
    id: 'gpt_035',
    grade: 'SR',
    title: '블루아카이브와 블루점프 헷갈리고는 당당한 지석윤',
    broadcast: '게임 & 잡담 방송 중',
    description: '블루아카이브와 블루점프를 완전히 혼동하고도 끝까지 당당한 태도로 일관한 뻔뻔함의 미학',
    hashtags: ['#블루아카이브', '#블루점프', '#당당지창'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20969827.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/169099759',
    emoji: '📘',
    bgColors: ['#581c87', '#a855f7']
  },
  {
    id: 'gpt_036',
    grade: 'SR',
    title: '굶어 죽을거 같아서 급하게 집가다가 낙사해 400만원 미션 실패하는 지석윤',
    broadcast: '400만원 미션 도전 중',
    description: '배고픔 게이지를 채우려 서둘러 귀환하다 발을 헛디뎌 낙사하며 400만 원 미션이 날아간 순간',
    hashtags: ['#400만원미션', '#귀환낙사', '#아사직전'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21139352.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/171962455',
    emoji: '💸',
    bgColors: ['#6b21a8', '#7c3aed']
  },
  {
    id: 'gpt_037',
    grade: 'SR',
    title: '배그 지력VS홍신소 사설방 비번 유출하는 지석윤',
    broadcast: '배그 내전 합방 중',
    description: '지력 vs 홍신소 사설방 비밀번호를 여과 없이 노출시켜 로비 난입 사태를 부른 보안 사고',
    hashtags: ['#사설방비번유출', '#배그내전'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20865604.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/168573087',
    emoji: '🔓',
    bgColors: ['#4c1d95', '#9333ea']
  },
  {
    id: 'gpt_038',
    grade: 'SR',
    title: '물+카페인=디카페인이라는 기적의 연금술사 지석윤',
    broadcast: '솔방 토크 방송 중',
    description: '카페인 음료에 물을 타면 카페인이 사라져 디카페인이 된다는 독창적 논리를 설파한 명강의',
    hashtags: ['#디카페인연금술', '#지석윤논리'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20179235.jpg',
    clipUrl: 'https://youtu.be/YzgDs37iFqU',
    emoji: '☕',
    bgColors: ['#3b0764', '#a855f7']
  },
  {
    id: 'gpt_039',
    grade: 'SR',
    title: '러스트 후열으로 미사일 쏘려다가 한비 머리 맞추고 다같이 폭사하는 지석윤',
    broadcast: '러스트 후열 방송 중',
    description: '멋지게 미사일을 발사하려 했으나 조준이 한비 머리로 향하면서 팀 전체가 함께 폭사한 대참사',
    hashtags: ['#러스트', '#오폭참사', '#전원폭사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20297677.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162074407',
    emoji: '🚀',
    bgColors: ['#581c87', '#7c3aed']
  },
  {
    id: 'gpt_040',
    grade: 'SR',
    title: '카테고리에서 살인의 추억 못 찾아서 같이 보기 못하는 지석윤',
    broadcast: '영화 같이보기 준비 중',
    description: '같이보기 카테고리에서 살인의 추억을 찾지 못해 헤매다가 결국 상영 자체를 포기한 해프닝',
    hashtags: ['#살인의추억', '#같이보기실패'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20617163.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/165803495',
    emoji: '🎬',
    bgColors: ['#6b21a8', '#9333ea']
  },
  {
    id: 'gpt_041',
    grade: 'SR',
    title: '창내기 한문철 보내봐야 하는 황원태와 지석윤',
    broadcast: '합방 게임 중',
    description: '서로 과실 비율을 따지며 한문철 블랙박스 제보가 시급한 황원태와의 대환장 충돌 사고',
    hashtags: ['#한문철제보', '#황원태', '#과실비율'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20485621.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/164393473',
    emoji: '🚘',
    bgColors: ['#4c1d95', '#a855f7']
  },
  {
    id: 'gpt_042',
    grade: 'SR',
    title: '물통 날리고 카메라 날리는 지석윤',
    broadcast: '솔방 방송 중',
    description: '물통을 한 번 건드렸을 뿐인데 연쇄 작용으로 카메라까지 날려버린 파괴의 연쇄 반응',
    hashtags: ['#연쇄파괴', '#카메라강타'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20475896.jpg',
    clipUrl: 'https://youtu.be/Pc6gDlmih14',
    emoji: '💦',
    bgColors: ['#3b0764', '#7c3aed']
  },
  {
    id: 'gpt_043',
    grade: 'SR',
    title: '욘두 스머프 아바타 지석윤 레츠고',
    broadcast: '아바타 & 분장 방송 중',
    description: '강렬한 푸른빛 비주얼로 욘두와 스머프를 동시에 연상시키며 등장한 충격의 아바타',
    hashtags: ['#욘두스머프', '#비주얼쇼크'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20214449.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/161060583',
    emoji: '🔵',
    bgColors: ['#581c87', '#9333ea']
  },
  {
    id: 'gpt_044',
    grade: 'SR',
    title: '마이크 끈 줄 알고 여겜비들 앞에서 재롱 부리는 지석윤',
    broadcast: '합방 대기실 방송 중',
    description: '마이크가 꺼져 있다고 철석같이 믿고 혼자 신나게 재롱을 부리다 뒤늦게 송출 사실을 깨달은 순간',
    hashtags: ['#마이크ON', '#혼자재롱', '#극한현타'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19375913.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/165055561',
    emoji: '🎙️',
    bgColors: ['#6b21a8', '#a855f7']
  },
  {
    id: 'gpt_045',
    grade: 'SR',
    title: '킹덤컴 손목으로 샷건 치는 지석윤',
    broadcast: '킹덤 컴 방송 중',
    description: '게임이 뜻대로 풀리지 않자 손목 스냅을 활용해 찰진 샷건을 날리며 분노를 표출한 장면',
    hashtags: ['#킹덤컴', '#손목샷건'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19368007.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/148719879',
    emoji: '✊',
    bgColors: ['#4c1d95', '#7c3aed']
  },
  {
    id: 'gpt_046',
    grade: 'SR',
    title: '대전 피시방에서 음료 쏟고 얼음 루팅하는 지석윤',
    broadcast: '야외 PC방 방송 중',
    description: '대전 PC방에서 음료를 엎지른 뒤 당황하지 않고 바닥에 떨어진 얼음을 야무지게 수습한 장면',
    hashtags: ['#대전PC방', '#음료참사', '#얼음루팅'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19375910.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/151135657',
    emoji: '🧊',
    bgColors: ['#3b0764', '#9333ea']
  },
  {
    id: 'gpt_047',
    grade: 'SR',
    title: '마병대 1 디코 채팅 치는 방법 물으며 비디오 아트하는 지석윤',
    broadcast: '마병대 1 합방 중',
    description: '디스코드 채팅 입력법을 물어보면서 화면을 기괴한 비디오 아트로 물들인 기술적 지창',
    hashtags: ['#마병대1', '#디코초보', '#비디오아트'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343122.jpg',
    clipUrl: 'https://vod.sooplive.com/player/133879837',
    emoji: '🖥️',
    bgColors: ['#581c87', '#a855f7']
  },
  {
    id: 'gpt_048',
    grade: 'SR',
    title: '몸 만들라는 말과 함께 손수 콜라 버려주는 지석윤',
    broadcast: '운동 & 식단 관리 방송 중',
    description: '몸을 만들어야 한다며 단호한 멘트와 함께 눈앞의 콜라를 아낌없이 버려버린 결단',
    hashtags: ['#식단관리', '#콜라처분'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19375700.jpg',
    clipUrl: 'https://youtu.be/mvuU65944Ek',
    emoji: '🥤',
    bgColors: ['#6b21a8', '#7c3aed']
  },
  {
    id: 'gpt_049',
    grade: 'SR',
    title: '필리핀에서 일식당에 욕 박는 지석윤',
    broadcast: '필리핀 해외 야방 중',
    description: '필리핀 현지 일식당에서 솔직한 심정을 거침없이 내뱉으며 시청자들을 폭소케 한 해외 에피소드',
    hashtags: ['#필리핀야방', '#해외에피소드'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340213.jpg',
    clipUrl: 'https://youtu.be/tN5x2nj4ePE',
    emoji: '🍣',
    bgColors: ['#4c1d95', '#9333ea']
  },
  {
    id: 'gpt_050',
    grade: 'SR',
    title: '덤벨이 밥상 뒤엎는 지석윤',
    broadcast: '반려견 일상 방송 중',
    description: '반려견 덤벨이의 거침없는 돌진 한 번에 차려둔 밥상이 그대로 뒤엎어진 대혼란의 현장',
    hashtags: ['#덤벨이', '#밥상뒤엎기'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340159.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/137808209',
    emoji: '🐶',
    bgColors: ['#3b0764', '#a855f7']
  },
  {
    id: 'gpt_051',
    grade: 'SR',
    title: '윈도우컨하며 페이커 따라하는 지석윤',
    broadcast: '게임 & 피지컬 방송 중',
    description: '페이커 특유의 화면 전환 컨트롤을 야심 차게 흉내 내다 어지럼증만 유발한 모창 아닌 모컨',
    hashtags: ['#윈도우컨', '#페이커따라하기'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340254.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/135903919',
    emoji: '🖱️',
    bgColors: ['#581c87', '#7c3aed']
  },
  {
    id: 'gpt_052',
    grade: 'SR',
    title: '구슬요에게 아이쨩이라고 하는 지석윤',
    broadcast: '합방 토크 중',
    description: '구슬요를 향해 자연스럽게 아이쨩이라고 부르며 묘한 분위기를 형성한 토크 명장면',
    hashtags: ['#구슬요', '#아이쨩'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340140.jpg',
    clipUrl: 'https://youtu.be/IEA6lJBhH7o?t=310',
    emoji: '🔮',
    bgColors: ['#6b21a8', '#9333ea']
  },
  {
    id: 'gpt_053',
    grade: 'SR',
    title: '마병대 2 훈병 짬타수아에게 소위 대본 쥐어준 지석윤',
    broadcast: '마병대 2 진행 방송 중',
    description: '훈련병 짬타수아에게 엉뚱하게 소위용 대본을 건네주어 역할극을 대혼돈으로 만든 실수',
    hashtags: ['#마병대2', '#짬타수아', '#대본오배송'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340443.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/149165337',
    emoji: '📜',
    bgColors: ['#4c1d95', '#a855f7']
  },
  {
    id: 'gpt_054',
    grade: 'SR',
    title: '감스트와 스케쥴 잡는답시고 10개월 전 그만둔 감스트 매니저님한테 전화하는 지석윤',
    broadcast: '합방 일정 조율 중',
    description: '감스트와 일정을 조율하려고 전화를 걸었으나 10개월 전 이미 퇴사한 전 매니저님에게 연결된 사건',
    hashtags: ['#감스트', '#전화실수', '#전매니저님'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22486429.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/187341519',
    emoji: '📞',
    bgColors: ['#3b0764', '#7c3aed']
  },
  {
    id: 'gpt_055',
    grade: 'SR',
    title: 'PC방 시뮬레이터 속 유튜브에 로그인하다가 실수로 번호 유출한 지석윤',
    broadcast: 'PC방 시뮬레이터 방송 중',
    description: '게임 속 가상 PC에서 유튜브 로그인을 진행하다 실제 개인 번호가 노출되어 식은땀을 흘린 방송 사고',
    hashtags: ['#PC방시뮬레이터', '#번호유출주의'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/24862979.jpg',
    clipUrl: 'https://vod.sooplive.com/player/211590801/catch',
    emoji: '🔐',
    bgColors: ['#581c87', '#9333ea']
  },
  {
    id: 'gpt_056',
    grade: 'SR',
    title: '게임기 밖으로 농구공 방생하는 지석윤',
    broadcast: '오락실 야방 중',
    description: '오락실 농구 게임에서 의욕이 과한 나머지 농구공을 기계 밖으로 탈출시켜버린 괴력',
    hashtags: ['#농구공방생', '#오락실야방'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22263646.jpg',
    clipUrl: 'https://youtu.be/dTxykpBHf-U',
    emoji: '🏀',
    bgColors: ['#6b21a8', '#a855f7']
  },
  {
    id: 'gpt_057',
    grade: 'SR',
    title: '퇴근길 버스 기다리는 꽁트 찍다가 버스 놓친 지석윤',
    broadcast: '야외 퇴근길 방송 중',
    description: '정류장에서 감성적인 퇴근길 상황극을 촬영하는 사이 정작 타야 할 버스가 지나가버린 결말',
    hashtags: ['#버스놓침', '#꽁트엔딩'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22385817.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/185805425?change_second=30',
    emoji: '🚌',
    bgColors: ['#4c1d95', '#7c3aed']
  },
  {
    id: 'gpt_058',
    grade: 'SR',
    title: '헌옷수거함에 휴대폰 같이 넣은 지석윤',
    broadcast: '일상 썰 & 야방 중',
    description: '헌옷을 정리해서 수거함에 넣으면서 소중한 휴대폰까지 함께 기부해버린 아찔한 실수',
    hashtags: ['#헌옷수거함', '#휴대폰기부'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22061218.jpg',
    clipUrl: 'https://vod.sooplive.com/player/182969565/catch',
    emoji: '👕',
    bgColors: ['#3b0764', '#9333ea']
  },
  {
    id: 'gpt_059',
    grade: 'SR',
    title: '도로 한가운데에서 기름 앵꼬난 지석윤',
    broadcast: '야외 드라이브 방송 중',
    description: '주유 경고등을 무시하고 달리다 결국 도로 한복판에서 연료가 바닥나 멈춰 선 위기일발 상황',
    hashtags: ['#기름앵꼬', '#도로정차'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23465955.jpg',
    clipUrl: 'https://vod.sooplive.com/player/199040355',
    emoji: '⛽',
    bgColors: ['#581c87', '#a855f7']
  },
  {
    id: 'gpt_060',
    grade: 'SR',
    title: '국물 분수쇼 지석윤',
    broadcast: '먹방 방송 중',
    description: '식사 도중 예상치 못한 타이밍에 국물이 분수처럼 뿜어져 나오며 책상을 적신 명장면',
    hashtags: ['#국물분수쇼', '#먹방참사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340210.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/122851541',
    emoji: '⛲',
    bgColors: ['#6b21a8', '#7c3aed']
  },

  // ==========================================================================
  // 62 / 121 ~ 91 / 121 : R 등급 (30종)
  // ==========================================================================
  {
    id: 'gpt_061',
    grade: 'R',
    title: '지각인 줄 알고 헐레벌떡 일어나다가 안경 부셔먹은 지석윤',
    broadcast: '기상 & 소통 방송 중',
    description: '지각인 줄 착각하고 급하게 기상하다가 본인의 안경을 밟아 부러뜨린 아침 대소동',
    hashtags: ['#안경파손', '#기상참사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20355484.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162691495',
    emoji: '👓',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_062',
    grade: 'R',
    title: '한 번에 끓어오르는 지석윤',
    broadcast: '게임 & 소통 방송 중',
    description: '평온하던 표정이 단 1초 만에 급발진 모드로 끓어오르는 폭발적인 텐션 전환',
    hashtags: ['#급발진', '#순간폭발'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19368005.jpg',
    clipUrl: 'https://youtu.be/tiuTDI74xpc',
    emoji: '🌋',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_063',
    grade: 'R',
    title: '데드리뿡트 하는 지석윤',
    broadcast: '헬스 & 운동 방송 중',
    description: '무거운 바벨을 들어 올리는 결정적 순간 예상치 못한 효과음과 함께 완성된 데드리프트',
    hashtags: ['#데드리뿡트', '#운동방송'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19389582.jpg',
    clipUrl: 'https://youtu.be/KHBxy2Veu90?t=120',
    emoji: '🏋️',
    bgColors: ['#1e3a8a', '#3b82f6']
  },
  {
    id: 'gpt_064',
    grade: 'R',
    title: '종겜 핀볼하다가 핀볼 프로그램 튕긴 지석윤',
    broadcast: '종합게임 핀볼 방송 중',
    description: '긴장감 넘치는 핀볼 추첨 도중 프로그램 자체가 튕겨버리며 결과를 리셋시킨 억까',
    hashtags: ['#핀볼튕김', '#종겜억까'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22192397.jpg',
    clipUrl: 'https://vod.sooplive.com/player/183971605/catch',
    emoji: '🎰',
    bgColors: ['#075985', '#0ea5e9']
  },
  {
    id: 'gpt_065',
    grade: 'R',
    title: '자기 차문 못 열어서 결국 김민교가 열어주는 지석윤',
    broadcast: '김민교 합방 야방 중',
    description: '본인 차량 문을 열지 못해 쩔쩔매다 결국 옆에 있던 김민교가 대신 열어준 허당 모먼트',
    hashtags: ['#김민교', '#차문고장'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22263648.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/184459307',
    emoji: '🚪',
    bgColors: ['#0c4a6e', '#0284c7']
  },
  {
    id: 'gpt_066',
    grade: 'R',
    title: '무인라면가게 사장님 ㅈ되게 하려는 지석윤',
    broadcast: '무인라면가게 야방 중',
    description: '무인라면가게에서 범상치 않은 조리 스케일로 사장님을 긴장하게 만든 야방 에피소드',
    hashtags: ['#무인라면가게', '#야방먹방'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19505097.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/152150751',
    emoji: '🍥',
    bgColors: ['#1e3a8a', '#2563eb']
  },
  {
    id: 'gpt_067',
    grade: 'R',
    title: '먹스킹하다 트름해서 지딴섬되는 지석윤',
    broadcast: '버스킹 & 먹방 합방 중',
    description: '감미로운 먹스킹 도중 시원한 트림 한 방으로 순식간에 주변을 고립시킨 지딴섬 엔딩',
    hashtags: ['#먹스킹', '#지딴섬'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20316481.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162257539',
    emoji: '🏝️',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_068',
    grade: 'R',
    title: '자기 자신에게 유도탄을 쏘는 자폭테러범 지석윤',
    broadcast: '슈팅 & 액션 게임 중',
    description: '적을 향해 발사한 유도탄이 부메랑처럼 되돌아와 본인을 직격한 자폭 명장면',
    hashtags: ['#유도탄자폭', '#셀프격추'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19504547.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/152136771',
    emoji: '💣',
    bgColors: ['#0c4a6e', '#3b82f6']
  },
  {
    id: 'gpt_069',
    grade: 'R',
    title: '채팅창 내리다가 바로 죽는 지석윤',
    broadcast: '게임 플레이 방송 중',
    description: '잠시 채팅창 스크롤을 내리며 한눈판 사이 캐릭터가 즉사해버린 방심의 대가',
    hashtags: ['#채팅창보다사망', '#방심금물'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20969825.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/169663711',
    emoji: '💀',
    bgColors: ['#1e3a8a', '#0ea5e9']
  },
  {
    id: 'gpt_070',
    grade: 'R',
    title: '추격자 뒷배경 "검은화면" 검색해서 설정하는 지석윤 (유설아 시점)',
    broadcast: '합방 연출 방송 중',
    description: '분위기 있는 검은 배경을 띄우기 위해 포털에 직접 "검은화면"을 검색해 띄우는 아날로그 감성',
    hashtags: ['#검은화면검색', '#유설아시점'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340185.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/150730811',
    emoji: '⬛',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_071',
    grade: 'R',
    title: '서수길 앞에서 당구 꺼드럭대다가 삑 내는 지석윤',
    broadcast: '당구장 야방 중',
    description: '서수길 앞에서 한껏 폼을 잡으며 당구 실력을 뽐내려다 헛큐질로 삑사리를 낸 순간',
    hashtags: ['#서수길', '#당구삑사리'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20331701.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/137254811',
    emoji: '🎱',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_072',
    grade: 'R',
    title: '초벌장어 날먹하는 지석윤',
    broadcast: '장어 먹방 방송 중',
    description: '아직 덜 익은 초벌 상태의 장어를 굽기도 전에 집어 먹으려다 채팅창의 제지를 받은 먹성',
    hashtags: ['#초벌장어', '#날먹시도'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340155.jpg',
    clipUrl: 'https://youtu.be/XQTCF4T9MeE',
    emoji: '🐍',
    bgColors: ['#1e3a8a', '#3b82f6']
  },
  {
    id: 'gpt_073',
    grade: 'R',
    title: '이지상과 노래 부르다가 캠 배터리가 다 돼버린 지석윤',
    broadcast: '이지상 합방 노래방 중',
    description: '이지상과 열창을 이어가던 클라이맥스에 캠 배터리가 방전되며 화면이 꺼져버린 해프닝',
    hashtags: ['#이지상', '#캠방전'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19382064.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/141050753',
    emoji: '🔋',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_074',
    grade: 'R',
    title: '똥폼 잡으며 몰입 선언하다가 벌에 쏘여 죽는 지석윤',
    broadcast: '생존 게임 방송 중',
    description: '진지하게 게임 몰입을 선언한 직후 날아온 벌에 쏘여 어이없이 사망한 반전 엔딩',
    hashtags: ['#몰입선언', '#벌침사망'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20267904.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/161649141',
    emoji: '🐝',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_075',
    grade: 'R',
    title: '스포주의) 진격거 1기 1화 같이 보기 중 파오캐했던 추억에 신나 스포하는 지석윤',
    broadcast: '애니메이션 같이보기 중',
    description: '진격의 거인 1기 1화를 보면서 과거 파오캐 추억에 젖어 핵심 전개를 술술 스포해버린 사건',
    hashtags: ['#진격의거인', '#파오캐추억', '#스포주의'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19678097.jpg',
    clipUrl: 'https://youtu.be/om_u2pyGQm0',
    emoji: '🙊',
    bgColors: ['#1e3a8a', '#2563eb']
  },
  {
    id: 'gpt_076',
    grade: 'R',
    title: '싸다고 부산행 기차 입석으로 끊은 지석윤',
    broadcast: '부산 이동 야방 중',
    description: '가격이 저렴하다는 이유만으로 장거리 부산행 열차를 입석으로 예매해 고행길을 자처한 선택',
    hashtags: ['#부산행입석', '#가성비고행'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21607015.jpg',
    clipUrl: 'https://youtu.be/m0Ei9wuDztw',
    emoji: '🚄',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_077',
    grade: 'R',
    title: '역팬 10% 보내줘야 하는데 100%로 보낸 아낌없이 주는 지석윤',
    broadcast: '팬 소통 & 역팬 정산 중',
    description: '자릿수 계산 실수로 10% 대신 100% 전액을 통 크게 역팬으로 쏴버린 아낌없이 주는 나무',
    hashtags: ['#역팬100프로', '#자릿수실수'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23891735.jpg',
    clipUrl: 'https://vod.sooplive.com/player/203028279',
    emoji: '💝',
    bgColors: ['#0c4a6e', '#3b82f6']
  },
  {
    id: 'gpt_078',
    grade: 'R',
    title: '홍타쿠 계정으로 방송 키고 5분 동안 몰랐던 지창이또 지석윤',
    broadcast: '방송 오프닝 중',
    description: '본인 계정이 아닌 홍타쿠 계정으로 방송을 켜놓고 5분 동안 전혀 눈치채지 못한 채 오프닝 진행',
    hashtags: ['#홍타쿠계정', '#5분오프닝'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/24863371.jpg',
    clipUrl: 'https://vod.sooplive.com/player/209131843/catch',
    emoji: '🎭',
    bgColors: ['#1e3a8a', '#0ea5e9']
  },
  {
    id: 'gpt_079',
    grade: 'R',
    title: '볼링대회 2연속 거터 기록하는 거터왕 지석윤',
    broadcast: '볼링대회 야방 중',
    description: '긴장감 넘치는 볼링대회 현장에서 2연속 거터를 기록하며 거터왕 타이틀을 거머쥔 장면',
    hashtags: ['#볼링대회', '#2연속거터'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/25065127.jpg',
    clipUrl: 'https://vod.sooplive.com/player/213711873',
    emoji: '🎳',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_080',
    grade: 'R',
    title: '와이파이 안 켜놓고 와이파이 안 잡힌다고 데이트 중인 은성님 부른 지석윤',
    broadcast: '세팅 & 소통 방송 중',
    description: '기기 와이파이 버튼 자체를 꺼두고 인터넷이 안 된다며 데이트 중이던 은성님까지 호출한 사건',
    hashtags: ['#와이파이OFF', '#은성님호출'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/25077098.jpg',
    clipUrl: 'https://youtu.be/3CGo2bVsdd8',
    emoji: '📶',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_081',
    grade: 'R',
    title: '풋살장 조끼 그대로 입고 나온 지석윤 (목츄리 시점)',
    broadcast: '풋살 후 야외 방송 중',
    description: '풋살 경기를 마친 뒤 대여용 형광 조끼를 반납하지 않고 그대로 입고 귀가한 자연스러움',
    hashtags: ['#풋살조끼', '#목츄리시점'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/25133874.jpg',
    clipUrl: 'https://youtu.be/DYZAaCre8w4',
    emoji: '🦺',
    bgColors: ['#1e3a8a', '#3b82f6']
  },
  {
    id: 'gpt_082',
    grade: 'R',
    title: '배그 골짜기 사이에 껴서 죽는 지석윤',
    broadcast: '배틀그라운드 방송 중',
    description: '지형지물 틈새에 완벽하게 끼어버려 움직이지도 못 하고 자기장에 당한 지형 억까',
    hashtags: ['#배그지형억까', '#골짜기끼임'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20542632.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/165027607',
    emoji: '⛰️',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_083',
    grade: 'R',
    title: '덕몽어스 오리 걸려서 가습기 죽이고 신났다가 깔려서 납작해진 지석윤',
    broadcast: '덕몽어스 합방 중',
    description: '오리 역할로 가습기를 처치하고 기뻐하던 찰나 오브젝트에 깔려 납작해진 순식간의 인과응보',
    hashtags: ['#덕몽어스', '#가습기', '#납작엔딩'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340188.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/143616871',
    emoji: '🦆',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_084',
    grade: 'R',
    title: '냄새 날린 지석윤',
    broadcast: '솔방 소통 방송 중',
    description: '설명할 수 없는 강렬한 존재감을 화면 너머까지 전달한 전설의 짧은 클립',
    hashtags: ['#냄새날리기', '#짧은임팩트'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22092402.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/183118299',
    emoji: '💨',
    bgColors: ['#1e3a8a', '#2563eb']
  },
  {
    id: 'gpt_085',
    grade: 'R',
    title: '타 크루원들 앞에서 꺼드럭댄다고 헬기 처음 운전하다가 추락하는 지석윤',
    broadcast: '크루 합방 중',
    description: '크루원들 앞에서 자신만만하게 헬기 조종간을 잡았다가 이륙 직후 추락시킨 허세 엔딩',
    hashtags: ['#헬기추락', '#초보운전'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20297681.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162057027',
    emoji: '🚁',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_086',
    grade: 'R',
    title: '언덕에 차 세워놓고 사이드 브레이크 안 잠군 지여사 지석윤',
    broadcast: '운전 & 야방 방송 중',
    description: '경사진 언덕에 정차하면서 사이드 브레이크를 채우지 않아 식겁하게 만든 아찔한 순간',
    hashtags: ['#사이드브레이크', '#언덕주차'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22087575.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/183017491?change_second=46',
    emoji: '🚙',
    bgColors: ['#0c4a6e', '#3b82f6']
  },
  {
    id: 'gpt_087',
    grade: 'R',
    title: '묵?찌?빠 하면서 주먹/주먹 내는 파이터 지석윤',
    broadcast: '합방 미니게임 중',
    description: '묵찌빠 대결에서 주먹과 주먹을 동시에 내미는 신개념 규칙 파괴로 상대를 당황시킨 장면',
    hashtags: ['#묵찌빠', '#주먹주먹'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21776220.jpg',
    clipUrl: 'https://vod.sooplive.com/player/178969511',
    emoji: '✊',
    bgColors: ['#1e3a8a', '#0ea5e9']
  },
  {
    id: 'gpt_088',
    grade: 'R',
    title: 'VR챗 끄려다가 컴퓨터 종료하는 지석윤',
    broadcast: 'VR챗 방송 마무리 중',
    description: 'VR챗 게임만 종료하려다 PC 전원 종료 버튼을 눌러 생방송을 그대로 날려버린 마무리',
    hashtags: ['#VR챗', '#컴퓨터종료'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21148533.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/172084737',
    emoji: '🔌',
    bgColors: ['#075985', '#0284c7']
  },
  {
    id: 'gpt_089',
    grade: 'R',
    title: '기껏 몬스터 잡아서 전리품 획득하고 그거 깨뜨리는 지석윤',
    broadcast: '몬스터 사냥 게임 중',
    description: '힘겹게 몬스터를 토벌해 얻은 귀중한 전리품을 실수로 직접 부숴버린 허무함',
    hashtags: ['#전리품파괴', '#헛수고'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20212561.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/161001705',
    emoji: '💎',
    bgColors: ['#0c4a6e', '#0ea5e9']
  },
  {
    id: 'gpt_090',
    grade: 'R',
    title: '마병대 2 깨워준 박재박 번호 화양으로 저장한 지석윤',
    broadcast: '마병대 2 아침 점호 중',
    description: '아침에 잠을 깨워준 고마운 박재박의 연락처를 엉뚱하게 화양으로 저장해둔 연락처 미스터리',
    hashtags: ['#마병대2', '#박재박', '#화양저장'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340356.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/149814445',
    emoji: '📲',
    bgColors: ['#1e3a8a', '#3b82f6']
  },

  // ==========================================================================
  // 92 / 121 ~ 121 / 121 : N 등급 (30종)
  // ==========================================================================
  {
    id: 'gpt_091',
    grade: 'N',
    title: '보물섬 강민석님 강만식으로 소개하는 지석윤',
    broadcast: '합방 게스트 소개 중',
    description: '보물섬 강민석님을 당당하게 강만식님으로 개명시켜 소개한 호칭 지창',
    hashtags: ['#보물섬', '#강만식'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22095618.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/172059731',
    emoji: '🏝️',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_092',
    grade: 'N',
    title: '올드보이 보면서 산낙지 먹방하려다가 크라켄이 와서 겁 먹은 지석윤',
    broadcast: '영화 & 먹방 방송 중',
    description: '올드보이 명장면을 따라 산낙지 먹방에 도전하려다 거대한 비주얼에 겁을 집어먹은 순간',
    hashtags: ['#올드보이', '#산낙지크라켄'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20120330.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/159622155',
    emoji: '🐙',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_093',
    grade: 'N',
    title: '팬한테 사인해줘야 하는데 지피티 자신에게 싸인해주는 지석윤',
    broadcast: '오프라인 팬 소통 중',
    description: '팬의 이름을 적어야 할 사인 용지에 자연스럽게 본인 이름을 적어버린 자기애 충만 사인회',
    hashtags: ['#셀프사인', '#팬미팅해프닝'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22715081.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/190457741',
    emoji: '✍️',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_094',
    grade: 'N',
    title: '마병대 2 1차 면접 탈락한 이투 합격 기원하는 지석윤',
    broadcast: '마병대 2 면접 방송 중',
    description: '이미 1차 면접에서 탈락한 이투에게 진심을 담아 최종 합격을 기원해준 뒷북 응원',
    hashtags: ['#마병대2', '#이투', '#뒷북응원'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340368.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/148943585',
    emoji: '🙏',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_095',
    grade: 'N',
    title: '덤벨이 간식 빼앗아 먹은 지벨이 지석윤',
    broadcast: '반려견 소통 방송 중',
    description: '반려견 덤벨이의 간식을 탐내다 기어코 빼앗아 먹으며 동급이 되어버린 지벨이',
    hashtags: ['#덤벨이', '#간식강탈'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22655665.jpg',
    clipUrl: 'https://youtu.be/8xgIOOD5YKg',
    emoji: '🦴',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_096',
    grade: 'N',
    title: '격추된 헬기에 깔려죽는 지석윤',
    broadcast: '전투 게임 방송 중',
    description: '하늘에서 격추되어 떨어지는 헬기 잔해 아래에 정확히 자리 잡고 있다가 압사당한 불운',
    hashtags: ['#헬기잔해', '#불운의아이콘'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19464810.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/138255699',
    emoji: '💥',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_097',
    grade: 'N',
    title: '그 마왕이 이 마왕이 아닌데 아는 척 하는 지석윤',
    broadcast: '잡담 & 토크 방송 중',
    description: '전혀 다른 대상을 같은 마왕으로 착각하고 능청스럽게 아는 척을 이어간 토크',
    hashtags: ['#아는척', '#마왕착각'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20156329.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/159469957',
    emoji: '😈',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_098',
    grade: 'N',
    title: 'GTA 좀비서버 F로 부스터 쓰는 지석윤',
    broadcast: 'GTA 좀비서버 플레이 중',
    description: '부스터 키를 누른다는 것이 하차 키인 F를 눌러 달리는 차에서 몸을 던진 전통의 F키 참사',
    hashtags: ['#GTA좀비서버', '#F키하차'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343202.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/143386557',
    emoji: '🏎️',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_099',
    grade: 'N',
    title: '요양타운 가스통박이 지석윤',
    broadcast: '요양타운 RP 방송 중',
    description: '요양타운 한복판에서 가스통과 하나가 되어 예측 불가 웃음을 선사한 장면',
    hashtags: ['#요양타운', '#가스통'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340222.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/139543421',
    emoji: '🧯',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_100',
    grade: 'N',
    title: '석방한답시고 다시 한 번 감옥에 쳐넣는 폭군 지석윤',
    broadcast: 'RP 서버 진행 중',
    description: '석방시켜 주겠다며 호기롭게 조작하다 다시 감옥 창살 안으로 집어넣어 버린 폭군 엔딩',
    hashtags: ['#재수감', '#폭군지석윤'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22525355.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/152798099',
    emoji: '⛓️',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_101',
    grade: 'N',
    title: '소나 버리고 이브 찾는 지석윤',
    broadcast: '게임 캐릭터 선택 중',
    description: '함께하던 소나를 뒤로한 채 새로운 캐릭터 이브를 찾아 떠난 솔직한 취향 선택',
    hashtags: ['#소나', '#이브'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343349.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/187724407',
    emoji: '✨',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_102',
    grade: 'N',
    title: '술 마시고 공중제비 한 바퀴 도는 사람 싫어하는 지석윤',
    broadcast: '술먹방 & 토크 중',
    description: '음주 후 공중제비를 도는 사람을 단호하게 경계하며 웃음을 자아낸 토크 클립',
    hashtags: ['#공중제비', '#음주토크'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20212277.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/161030183',
    emoji: '🤸',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_103',
    grade: 'N',
    title: '배그에서 3cm 드랍하는 지석윤',
    broadcast: '배틀그라운드 방송 중',
    description: '전투 도중 물자를 나눈다며 코앞에 3cm 단위로 아이템을 떨어뜨리는 세심한 보급',
    hashtags: ['#배그', '#3cm드랍'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20569424.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/165336421',
    emoji: '🎒',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_104',
    grade: 'N',
    title: '여우도시 경찰과 싸우다가 번지점프하는 지석윤',
    broadcast: '여우도시 RP 방송 중',
    description: '여우도시 경찰과 치열하게 대치하던 중 난간 너머로 시원하게 번지점프를 감행한 도주극',
    hashtags: ['#여우도시', '#번지점프도주'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20969823.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/169784665',
    emoji: '🦊',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_105',
    grade: 'N',
    title: '러스트 용병 진짜 빠르게 공개한 지석윤',
    broadcast: '러스트 팀 구성 방송 중',
    description: '비밀리에 준비하던 러스트 용병 명단을 누구보다 빠르게 생방송으로 공개해버린 스포일러',
    hashtags: ['#러스트용병', '#초고속공개'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21607019.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/175359707',
    emoji: '⚡',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_106',
    grade: 'N',
    title: '노래도 안 듣고 고르는 신의 귀 지석윤',
    broadcast: '음악 & 선곡 방송 중',
    description: '전주조차 제대로 듣지 않고 단번에 곡을 골라내는 신들린 선곡 감각',
    hashtags: ['#신의귀', '#초고속선곡'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19343234.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/146971947',
    emoji: '🎧',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_107',
    grade: 'N',
    title: '대구에서 빨간색 다 쳐내버리는 레드팀 지석윤',
    broadcast: '대구 야외 방송 중',
    description: '레드팀 소속이면서 대구 한복판의 빨간색을 모조리 쳐내버리는 화끈한 팀킬 퍼포먼스',
    hashtags: ['#대구야방', '#레드팀'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19880745.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/156576815',
    emoji: '🔴',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_108',
    grade: 'N',
    title: '하이디라오 흘리는 지석윤',
    broadcast: '하이디라오 먹방 중',
    description: '맛있는 하이디라오 훠궈 먹방 도중 깔끔하게 국물을 흘리며 먹방 신고식을 치른 순간',
    hashtags: ['#하이디라오', '#훠궈먹방'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22048814.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/182661149',
    emoji: '🥘',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_109',
    grade: 'N',
    title: '이백조에게 그랜절 박는 지석윤 /w 유설아',
    broadcast: '유설아 합방 방송 중',
    description: '유설아와 함께하는 방송에서 이백조를 향해 정석 그랜절을 올린 예의 바른 퍼포먼스',
    hashtags: ['#이백조', '#그랜절', '#유설아'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19464719.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/151677301',
    emoji: '🙇',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_110',
    grade: 'N',
    title: '댐보이 립밤 빌려쓰다가 부러뜨리는 지석윤',
    broadcast: '합방 대기 중',
    description: '댐보이의 립밤을 잠시 빌려 바르다가 힘 조절 실패로 뚝 부러뜨려 버린 파괴왕 모먼트',
    hashtags: ['#댐보이', '#립밤파손'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/21071772.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/170921315',
    emoji: '💄',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_111',
    grade: 'N',
    title: '여드름 약 입술에 바르는 지석윤',
    broadcast: '솔방 소통 중',
    description: '립밤인 줄 알고 무심코 집어 든 튜브를 입술에 발랐으나 정체가 여드름 연고였던 사건',
    hashtags: ['#여드름약', '#입술도포'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/22171221.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/183957209',
    emoji: '🧴',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_112',
    grade: 'N',
    title: '고스트라이더 지자왕 지석윤',
    broadcast: '라이딩 & 게임 방송 중',
    description: '불타오르는 기세로 질주하며 고스트라이더 그 자체로 변신한 지자왕 모먼트',
    hashtags: ['#고스트라이더', '#지자왕'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19340229.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/164393709',
    emoji: '🔥',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_113',
    grade: 'N',
    title: '스팀에서 스타크래프트 찾는 지석윤',
    broadcast: '게임 설치 & 준비 중',
    description: '블리자드 배틀넷이 아닌 스팀 상점에서 진지하게 스타크래프트를 검색하던 순수함',
    hashtags: ['#스팀스타크래프트', '#플랫폼착각'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/20663503.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/166322567',
    emoji: '🛸',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_114',
    grade: 'N',
    title: '시켜줘, 무인도 명예소방관... 지석윤',
    broadcast: '무인도 생존 게임 중',
    description: '무인도 한복판에서 투철한 소방 정신을 발휘하며 명예소방관 자리를 노린 장면',
    hashtags: ['#무인도', '#명예소방관'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23080285.jpg',
    clipUrl: 'https://youtu.be/gI6Jj-KB8PU',
    emoji: '🚒',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_115',
    grade: 'N',
    title: '줄 없는 번지 게임에서 해보는 지석윤',
    broadcast: '액션 게임 방송 중',
    description: '안전줄 없이 맨몸으로 허공에 몸을 날리며 게임 속에서 대리 번지점프를 체험한 순간',
    hashtags: ['#줄없는번지', '#게임번지점프'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19894967.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/156954199',
    emoji: '🪂',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_116',
    grade: 'N',
    title: '목소리 빨간약 나온 지석윤',
    broadcast: '솔방 소통 방송 중',
    description: '평소와 다른 찐텐션 본래 목소리가 튀어나오며 채팅창을 술렁이게 만든 빨간약 순간',
    hashtags: ['#목소리빨간약', '#본캐등판'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/19610721.jpg',
    clipUrl: 'https://vod.sooplive.co.kr/player/162626899?change_second=95',
    emoji: '💊',
    bgColors: ['#0f172a', '#334155']
  },
  {
    id: 'gpt_117',
    grade: 'N',
    title: '하다하다 녹방도 지창나는 지석윤',
    broadcast: '녹화 방송 송출 중',
    description: '생방송도 아닌 미리 녹화해둔 방송 송출에서마저 지창이 발생하며 한계를 뛰어넘은 사건',
    hashtags: ['#녹방지창', '#한계돌파'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/24569881.jpg',
    clipUrl: 'https://vod.sooplive.com/player/207139555',
    emoji: '📼',
    bgColors: ['#1f2937', '#4b5563']
  },
  {
    id: 'gpt_118',
    grade: 'N',
    title: '간 안된 찜닭 좋다고 먹는 지석윤',
    broadcast: '찜닭 먹방 방송 중',
    description: '양념 간이 전혀 배지 않은 맹물 수준의 찜닭을 맛있다며 해맑게 먹어치운 순박한 미각',
    hashtags: ['#무염찜닭', '#순박한미각'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/24298350.jpg',
    clipUrl: 'https://youtu.be/oy6xu6EPQBo',
    emoji: '🍗',
    bgColors: ['#18181b', '#3f3f46']
  },
  {
    id: 'gpt_119',
    grade: 'N',
    title: '오빠 차 뽑았다며 물로 츄리 데리고 가는 지석윤',
    broadcast: '목츄리 합방 드라이브 중',
    description: '새 차를 뽑았다며 한껏 폼을 잡고 목츄리를 태운 뒤 그대로 물속으로 직행한 드라이브',
    hashtags: ['#목츄리', '#물속드라이브'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/23758185.jpg',
    clipUrl: 'https://vod.sooplive.com/player/201859189/catch',
    emoji: '🌊',
    bgColors: ['#1e293b', '#475569']
  },
  {
    id: 'gpt_120',
    grade: 'N',
    title: '빛 드랍으로 콜라 쏟아먹은 지석윤',
    broadcast: '솔방 소통 & 음료 중',
    description: '손에서 미끄러진 콜라가 빛의 속도로 낙하하며 책상을 적신 깔끔한 엔딩',
    hashtags: ['#빛드랍', '#콜라참사'],
    imageUrl: 'https://img.piku.co.kr/w/vthumb_uploads/aBpNhH/25133875.jpg',
    clipUrl: 'https://youtu.be/eUIOyKtOeHQ',
    emoji: '🥤',
    bgColors: ['#0f172a', '#334155']
  }
];



export const DEFAULT_CARDS = applyGrades(RAW_CARDS);

export const CARDS_DATA = DEFAULT_CARDS;

/**
 * 전체 카드(1/121 MUR '지고추' ~ 121/121)를 지정된 순서대로 정렬하고
 * 각 카드에 '몇번째 카드(cardIndex) / 전체 카드수(totalCards)' 정보를 부여하여 반환
 */
export function getChronologicalCards() {
  const totalCards = DEFAULT_CARDS.length;
  return DEFAULT_CARDS.map((card, idx) => ({
    ...card,
    cardIndex: idx + 1,
    totalCards
  }));
}