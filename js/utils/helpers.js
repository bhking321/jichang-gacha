/**
 * [helpers.js]
 * 확률 가중치 추첨, HTML 보안 이스케이프, SVG 폴백 일러스트 생성, 이미지 압축 등 공통 유틸리티
 */
import { GRADE_WEIGHTS } from '../data/cardsData.js';

/**
 * 사용자 입력 문자열의 HTML 특수문자를 치환하여 XSS 공격 방지
 */
export function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * GRADE_WEIGHTS 비율에 따라 가챠 풀에서 무작위 카드 1장 추첨
 */
export function drawWeightedCard(cardPool) {
  const availableGrades = Object.keys(GRADE_WEIGHTS).filter((g) =>
    cardPool.some((c) => c.grade === g)
  );
  const totalWeight = availableGrades.reduce((sum, g) => sum + GRADE_WEIGHTS[g], 0);
  let rand = Math.random() * totalWeight;
  let pickedGrade = availableGrades[availableGrades.length - 1];

  for (const grade of availableGrades) {
    if (rand < GRADE_WEIGHTS[grade]) {
      pickedGrade = grade;
      break;
    }
    rand -= GRADE_WEIGHTS[grade];
  }

  const candidates = cardPool.filter((c) => c.grade === pickedGrade);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * 이미지가 없거나 외부 썸네일 로딩에 실패했을 때 사용할 SVG 데이터 URL 생성
 */
export function createFallbackCardArt(card = {}) {
  const [c1, c2] = card.bgColors || ['#1e293b', '#475569'];
  const emoji = card.emoji || '🎴';
  const grade = card.grade || 'N';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="100%" stop-color="${c2}" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#bg)" />
      <circle cx="200" cy="115" r="68" fill="rgba(255,255,255,0.12)" />
      <text x="200" y="138" font-size="76" text-anchor="middle">${emoji}</text>
      <text x="382" y="28" font-family="sans-serif" font-weight="900" font-size="18" fill="rgba(255,255,255,0.45)" text-anchor="end">${grade}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * 카드 썸네일 소스 URL 반환 (imageUrl이 없으면 폴백 SVG 반환)
 */
export function getCardArtSrc(card = {}) {
  if (card && typeof card.imageUrl === 'string' && card.imageUrl.trim()) {
    return card.imageUrl.trim();
  }
  return createFallbackCardArt(card);
}

/**
 * 업로드한 로컬 이미지를 Canvas로 리사이징하여 localStorage 저장 용량 절약
 */
export function resizeImageFile(file, maxWidth = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 화면 우측 하단에 2.8초간 안내 메시지 토스트 표시
 */
export function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
