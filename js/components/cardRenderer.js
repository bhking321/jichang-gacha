/**
 * [cardRenderer.js]
 * 카드 DOM 생성(제목 · 해시태그 · 스탯), YouTube & SOOP 클립 썸네일 처리·캐싱,
 * 썸네일 클릭 시 중앙 영상 모달 재생(BGM 자동 일시정지/복원 연동),
 * 뒷면 우선 표시 -> 뒤집기 시 SSR/UR/MUR 차등 시각효과 연동
 */
import { escapeHtml, getCardArtSrc } from '../utils/helpers.js';
import { soundEngine } from '../audio/soundEngine.js';
import { bgmPlayer } from '../audio/bgmPlayer.js';
import { revealEffects } from '../effects/revealEffects.js';
import { STAT_LABELS } from '../data/cardsData.js';
import { SOOP_THUMBS } from '../data/soopThumbs.js';

const SOOP_THUMB_STORAGE_PREFIX = 'jichang_soop_thumb_v2_';
const soopThumbMemoryCache = new Map();
const soopThumbInflight = new Map();
const soopThumbFailed = new Set();

const SOOP_IMG_HOST_RE =
  /^https:\/\/(?:videoimg|stimg|img|liveimg)\.(?:sooplive\.(?:co\.kr|com)|afreecatv\.com)\//i;
const SOOP_URL_RE =
  /(?:vod\.sooplive\.(?:co\.kr|com)|vod\.afreecatv\.com)\/player\/(\d+)/i;
const YT_URL_RE =
  /(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;

/** 카드 객체에서 영상 링크 추출 */
function getCardClipUrl(card) {
  if (!card || typeof card !== 'object') return '';
  const raw = card.clipUrl || card.videoUrl || card.clip || card.url || card.link || '';
  return typeof raw === 'string' ? raw.trim() : '';
}

function getYoutubeThumbUrl(rawUrl) {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const match = url.match(YT_URL_RE);
  return match ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : '';
}

function getSoopVodId(rawUrl) {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const match = url.match(SOOP_URL_RE);
  return match ? match[1] : '';
}

/** 핫링크(Referer) 차단 우회용 이미지 프록시 URL (weserv) */
function toProxiedImageUrl(rawUrl) {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return '';
  const withoutProtocol = url.replace(/^https?:\/\//i, '');
  return `https://images.weserv.nl/?url=${encodeURIComponent(withoutProtocol)}&w=480&output=jpg`;
}

/** 핫링크 차단 우회용 이미지 프록시 URL (wsrv, weserv 대체) */
function toWsrvUrl(rawUrl) {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return '';
  const withoutProtocol = url.replace(/^https?:\/\//i, '');
  return `https://wsrv.nl/?url=${encodeURIComponent(withoutProtocol)}&w=480&output=jpg`;
}

/** 확장자가 없는 SOOP CDN 주소(SnapshotLoad 등)도 허용 */
function normalizeThumbUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
  if (cleaned.startsWith('//')) cleaned = `https:${cleaned}`;
  else if (cleaned.startsWith('http://')) cleaned = cleaned.replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\//i.test(cleaned)) return '';
  if (SOOP_IMG_HOST_RE.test(cleaned)) return cleaned;
  return /\.(?:jpg|jpeg|png|webp)(?:\?.*)?$/i.test(cleaned) ? cleaned : '';
}

function readSoopThumbCache(vodId) {
  if (soopThumbMemoryCache.has(vodId)) return soopThumbMemoryCache.get(vodId);
  try {
    const saved = localStorage.getItem(`${SOOP_THUMB_STORAGE_PREFIX}${vodId}`);
    if (saved) {
      soopThumbMemoryCache.set(vodId, saved);
      return saved;
    }
  } catch {
    // localStorage 접근 불가 환경 무시
  }
  return '';
}

function writeSoopThumbCache(vodId, thumbUrl) {
  if (!vodId || !thumbUrl) return;
  soopThumbMemoryCache.set(vodId, thumbUrl);
  try {
    localStorage.setItem(`${SOOP_THUMB_STORAGE_PREFIX}${vodId}`, thumbUrl);
  } catch {
    // 저장 용량 초과 등 무시
  }
}

function extractSoopThumbFromPayload(payload) {
  if (!payload) return '';
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);

  const jsonFieldMatch = text.match(
    /"(?:titleImage|thumb|thumbnail|thumb_list|img_url|image_url)"\s*:\s*"?\[?"?((?:https?:)?\\?\/\\?\/[^"\]]+)"/i
  );
  if (jsonFieldMatch) {
    const n = normalizeThumbUrl(jsonFieldMatch[1]);
    if (n) return n;
  }

  const ogMatch =
    text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogMatch) {
    const n = normalizeThumbUrl(ogMatch[1]);
    if (n) return n;
  }

  const cdnMatch = text.match(
    /(?:https?:\\?\/\\?\/|\\?\/\\?\/)(?:videoimg|stimg|img|liveimg)\.(?:sooplive\.(?:co\.kr|com)|afreecatv\.com)\\?\/[^"'\s\\<>]+/i
  );
  if (cdnMatch) {
    const n = normalizeThumbUrl(cdnMatch[0]);
    if (n) return n;
  }
  return '';
}

async function fetchTextWithTimeout(url, options = {}, ms = 3500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    return res.ok ? await res.text() : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

const CORS_PROXIES = [
  (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`
];

/** SOOP 클립/VOD 번호로 썸네일 URL 비동기 조회 (캐시 -> CORS 프록시) */
async function resolveSoopThumbUrl(vodId) {
  if (!vodId || soopThumbFailed.has(vodId)) return '';

  const cached = readSoopThumbCache(vodId);
  if (cached) return cached;
  if (soopThumbInflight.has(vodId)) return soopThumbInflight.get(vodId);

  const task = (async () => {
    const id = encodeURIComponent(vodId);
    const targets = [
      `https://api.m.sooplive.co.kr/station/video/a/view?nTitleNo=${id}`,
      `https://vod.sooplive.co.kr/player/${id}`
    ];

    for (const target of targets) {
      for (const makeProxy of CORS_PROXIES) {
        const text = await fetchTextWithTimeout(makeProxy(target));
        const found = extractSoopThumbFromPayload(text);
        if (found) {
          writeSoopThumbCache(vodId, found);
          return found;
        }
      }
    }

    soopThumbFailed.add(vodId);
    return '';
  })().finally(() => {
    soopThumbInflight.delete(vodId);
  });

  soopThumbInflight.set(vodId, task);
  return task;
}

/** 순차 이미지 후보 로더. 모두 실패하면 SVG 표시 후 onExhausted 호출 */
function loadImageCandidates(imgEl, urls, fallbackSvg, onExhausted) {
  const queue = urls.filter((src, idx, arr) => Boolean(src) && arr.indexOf(src) === idx);
  let step = 0;

  const tryNext = () => {
    if (step >= queue.length) {
      imgEl.onerror = null;
      imgEl.onload = null;
      if (fallbackSvg && imgEl.src !== fallbackSvg) imgEl.src = fallbackSvg;
      if (typeof onExhausted === 'function') onExhausted();
      return;
    }
    imgEl.referrerPolicy = 'no-referrer';
    imgEl.src = queue[step++];
  };

  imgEl.onerror = tryNext;
  imgEl.onload = () => {
    if (
      !imgEl.src.startsWith('data:') &&
      (imgEl.naturalWidth <= 1 || imgEl.naturalHeight <= 1)
    ) {
      tryNext();
    }
  };

  tryNext();
}

/** 카드 썸네일 바인딩 */
function bindCardThumbnail(imgEl, card) {
  if (!imgEl) return;

  const fallbackSvg = getCardArtSrc({ ...card, imageUrl: '' });
  const manualThumb = card?.thumbUrl ? String(card.thumbUrl).trim() : '';
  const rawImageUrl = card?.imageUrl ? String(card.imageUrl).trim() : '';
  const clipUrl = getCardClipUrl(card);
  const ytThumbUrl = getYoutubeThumbUrl(clipUrl);
  const soopVodId = getSoopVodId(clipUrl);

  const staticCandidates = [
    manualThumb,
    rawImageUrl,
    toProxiedImageUrl(rawImageUrl),
    toWsrvUrl(rawImageUrl)
  ];

  if (ytThumbUrl) {
    loadImageCandidates(imgEl, [...staticCandidates, ytThumbUrl, fallbackSvg], fallbackSvg);
    return;
  }

  if (soopVodId) {
    const cachedThumb = readSoopThumbCache(soopVodId);
    const applyResolved = async () => {
      const resolved = await resolveSoopThumbUrl(soopVodId);
      if (resolved) {
        loadImageCandidates(
          imgEl,
          [resolved, toProxiedImageUrl(resolved), toWsrvUrl(resolved), fallbackSvg],
          fallbackSvg
        );
      }
    };
    loadImageCandidates(
      imgEl,
      [SOOP_THUMBS[soopVodId], ...staticCandidates, cachedThumb, fallbackSvg],
      fallbackSvg,
      applyResolved
    );
    return;
  }

  loadImageCandidates(imgEl, [...staticCandidates, fallbackSvg], fallbackSvg);
}

/** 영상 URL 분석 -> 모달 임베드 URL / 원본 바로가기 URL */
function parseVideoUrls(rawUrl) {
  const directUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!directUrl) return { platform: 'EMPTY', embedUrl: '', directUrl: '' };

  const ytMatch = directUrl.match(YT_URL_RE);
  if (ytMatch) {
    const timeMatch = directUrl.match(/[?&](?:t|start)=(\d+)/);
    const startSec = timeMatch && timeMatch[1] !== '0' ? timeMatch[1] : '';
    const embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0${
      startSec ? `&start=${startSec}` : ''
    }`;
    return { platform: 'YouTube', embedUrl, directUrl };
  }

  const soopMatch = directUrl.match(SOOP_URL_RE);
  if (soopMatch) {
    const vodId = soopMatch[1];
    const secMatch = directUrl.match(/change_second=(\d+)/);
    const changeSec = secMatch && secMatch[1] !== '0' ? secMatch[1] : '';
    const embedUrl = `https://vod.sooplive.com/player/${vodId}/embed?type=station&isAfreeca=false&autoPlay=true&showChat=false&mutePlay=false${
      changeSec ? `&change_second=${changeSec}` : ''
    }`;
    return { platform: 'SOOP', embedUrl, directUrl };
  }

  return { platform: 'EXTERNAL', embedUrl: '', directUrl };
}

let isVideoModalBound = false;

export function closeVideoModal() {
  const modal = document.getElementById('videoPlayerModal');
  const container = document.getElementById('videoEmbedContainer');
  if (modal) modal.classList.add('hidden');
  if (container) container.innerHTML = '';
  bgmPlayer.resumeAfterVideoModal();
}

function bindVideoModalEvents() {
  if (isVideoModalBound) return;
  const modal = document.getElementById('videoPlayerModal');
  const closeBtn = document.getElementById('btnCloseVideoModal');
  if (!modal) return;

  if (closeBtn) closeBtn.addEventListener('click', closeVideoModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeVideoModal();
  });

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        e.stopImmediatePropagation();
        closeVideoModal();
      }
    },
    true
  );

  isVideoModalBound = true;
}

/** 화면 중앙 영상 모달 열기 */
export function openCardVideoModal(card) {
  const rawClipUrl = getCardClipUrl(card);
  const parsed = parseVideoUrls(rawClipUrl);

  bindVideoModalEvents();

  const modal = document.getElementById('videoPlayerModal');
  const container = document.getElementById('videoEmbedContainer');
  const titleEl = document.getElementById('videoModalTitle');
  const gradeEl = document.getElementById('videoModalGrade');
  const fallbackLink = document.getElementById('videoFallbackLink');
  const footerEl = modal?.querySelector('.video-modal-footer');

  if (!modal || !container) {
    if (parsed.directUrl) window.open(parsed.directUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (titleEl) titleEl.textContent = card.title || '지창 모먼트 영상';
  if (gradeEl) {
    gradeEl.className = `grade-tag ${card.grade || 'N'}`;
    gradeEl.textContent = card.grade || 'N';
  }

  if (parsed.platform === 'EMPTY') {
    if (footerEl) footerEl.style.display = 'none';
    container.innerHTML = `
      <div class="video-embed-fallback-box">
        <p style="font-size:1.05rem;font-weight:800;color:#f8fafc;">🎬 영상 링크가 아직 연결되지 않은 카드입니다</p>
        <p style="font-size:0.86rem;color:#94a3b8;line-height:1.5;">
          <code>js/data/cardsData.js</code>의 해당 카드 항목에 <code>clipUrl</code>을 등록하면<br />
          이 창에서 바로 영상을 재생할 수 있습니다.
        </p>
      </div>
    `;
  } else if (parsed.embedUrl) {
    bgmPlayer.pauseForVideoModal();
    if (footerEl) footerEl.style.display = '';
    if (fallbackLink) fallbackLink.href = parsed.directUrl;
    container.innerHTML = `
      <iframe
        src="${escapeHtml(parsed.embedUrl)}"
        title="${escapeHtml(card.title || '지창 모먼트 영상')}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
    `;
  } else {
    if (footerEl) footerEl.style.display = '';
    if (fallbackLink) fallbackLink.href = parsed.directUrl;
    container.innerHTML = `
      <div class="video-embed-fallback-box">
        <p style="font-size:1rem;font-weight:700;color:#f8fafc;">이 링크는 사이트 내 직접 재생을 지원하지 않습니다.</p>
        <p style="font-size:0.84rem;color:#94a3b8;">아래 버튼을 눌러 원본 사이트에서 바로 시청해 주세요.</p>
        <a
          href="${escapeHtml(parsed.directUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          class="primary-btn video-direct-btn"
        >↗ 원본 사이트에서 바로가기</a>
      </div>
    `;
  }

  modal.classList.remove('hidden');
}

/** 스탯 3종 HTML */
function buildStatsHtml(card) {
  const stats = Array.isArray(card.stats) ? card.stats : [];
  return STAT_LABELS.map((label, i) => {
    const v = Math.max(0, Math.min(100, Number(stats[i]) || 0));
    return `
      <div class="card-stat-row" data-stat="${i}">
        <span class="card-stat-name">${escapeHtml(label)}</span>
        <span class="card-stat-bar"><i style="width:${v}%"></i></span>
        <span class="card-stat-val">${v}</span>
      </div>`;
  }).join('');
}

export function createCardElement(card, options = {}) {
  const { isNew = false, faceDown = false, interactive = true } = options;

  const wrap = document.createElement('div');
  wrap.className = 'tcg-card-wrap';

  const raysEl = document.createElement('div');
  raysEl.className = 'card-reveal-rays';

  const wave1El = document.createElement('div');
  wave1El.className = 'card-shockwave';

  const wave2El = document.createElement('div');
  wave2El.className = 'card-shockwave-secondary';

  const cardEl = document.createElement('div');
  cardEl.className = `tcg-card ${faceDown ? 'face-down' : ''}`;
  cardEl.dataset.grade = card.grade;

  const validTags = Array.isArray(card.hashtags)
    ? card.hashtags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const hashtagsHtml = validTags.length
    ? `<div class="card-hashtags">${validTags
        .map(
          (tag) =>
            `<span class="card-hashtag-pill">${escapeHtml(
              tag.startsWith('#') ? tag : `#${tag}`
            )}</span>`
        )
        .join('')}</div>`
    : '';

  const hasClip = Boolean(getCardClipUrl(card));
  const indexText = `${card.cardIndex || 1} / ${card.totalCards || 121}`;
  const statsHtml = buildStatsHtml(card);

  cardEl.innerHTML = `
    <div class="card-face-front">
      <div class="card-foil"></div>
      <div class="card-sparkle"></div>
      <div class="card-glare"></div>

      <div class="card-top-bar">
        <span class="grade-tag ${card.grade}">${card.grade}</span>
        <span class="card-broadcast-chip">📡 ${escapeHtml(card.broadcast || '라이브 방송 중')}</span>
      </div>

      <div class="card-art-frame has-clip" title="${hasClip ? '클릭하여 영상 재생' : '클릭하여 영상 정보 확인'}">
        ${isNew ? '<span class="new-badge">NEW!</span>' : ''}
        <img alt="${escapeHtml(card.title)}" decoding="async" />
        <div class="card-art-play-overlay" aria-hidden="true">
          <span class="card-art-play-circle">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <polygon points="8,5.5 19,12 8,18.5" />
            </svg>
          </span>
        </div>
      </div>

      <div class="card-title">${escapeHtml(card.title)}</div>
      ${hashtagsHtml}
      <div class="card-stats">${statsHtml}</div>

      <div class="card-bottom-footer">
        <span class="card-date">${escapeHtml(card.date || '')}</span>
        <span class="card-index-counter">${indexText}</span>
      </div>
    </div>

    <div class="card-face-back">
      <img
        class="back-logo-img"
        src="./assets/images/logo-back.png"
        alt="JICHANG"
        onerror="if(!this.dataset.f){this.dataset.f='1';this.src='./assets/pack/logo-back.png';}else if(this.dataset.f==='1'){this.dataset.f='2';this.src='./assets/logo-back.png';}else if(this.dataset.f==='2'){this.dataset.f='3';this.src='./logo-back.png';}"
      />
    </div>
  `;

  const imgEl = cardEl.querySelector('.card-art-frame img');
  bindCardThumbnail(imgEl, card);

  const artFrame = cardEl.querySelector('.card-art-frame');
  if (artFrame) {
    artFrame.addEventListener('click', (e) => {
      if (cardEl.classList.contains('face-down')) return;
      e.stopPropagation();
      openCardVideoModal(card);
    });
  }

  if (interactive) attachHoloTilt(wrap, cardEl);

  wrap.appendChild(raysEl);
  wrap.appendChild(wave1El);
  wrap.appendChild(wave2El);
  wrap.appendChild(cardEl);
  return { wrap, cardEl };
}

function attachHoloTilt(wrap, cardEl) {
  const grade = cardEl.dataset.grade || 'N';
  const tiltPower = grade === 'MUR' ? 28 : grade === 'UR' ? 28 : grade === 'SSR' ? 24 : 20;

  const updateTilt = (clientX, clientY) => {
    if (cardEl.classList.contains('face-down')) return;
    const rect = wrap.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    const ry = (x - 0.5) * tiltPower;
    const rx = (0.5 - y) * tiltPower;
    const bgX = 15 + x * 70;
    const bgY = 15 + y * 70;
    const sx = (x - 0.5) * 30;
    const sy = (y - 0.5) * 30;

    cardEl.classList.add('is-interactive');
    cardEl.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
    cardEl.style.setProperty('--ry', `${ry.toFixed(1)}deg`);
    cardEl.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--bg-x', `${bgX.toFixed(1)}%`);
    cardEl.style.setProperty('--bg-y', `${bgY.toFixed(1)}%`);
    cardEl.style.setProperty('--sx', `${sx.toFixed(1)}px`);
    cardEl.style.setProperty('--sy', `${sy.toFixed(1)}px`);
  };

  const resetTilt = () => {
    cardEl.classList.remove('is-interactive');
    cardEl.style.setProperty('--rx', '0deg');
    cardEl.style.setProperty('--ry', '0deg');
    cardEl.style.setProperty('--mx', '50%');
    cardEl.style.setProperty('--my', '50%');
    cardEl.style.setProperty('--bg-x', '50%');
    cardEl.style.setProperty('--bg-y', '50%');
    cardEl.style.setProperty('--sx', '0px');
    cardEl.style.setProperty('--sy', '0px');
  };

  wrap.addEventListener('mousemove', (e) => updateTilt(e.clientX, e.clientY));
  wrap.addEventListener('mouseleave', resetTilt);

  wrap.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches[0]) updateTilt(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  wrap.addEventListener('touchend', resetTilt);
  wrap.addEventListener('touchcancel', resetTilt);
}

/** 카드를 앞면으로 뒤집을 때 등급별 사운드 & 시각효과 */
export function triggerCardCelebration(grade, wrapEl) {
  soundEngine.playGradeFanfare(grade);
  if (grade === 'SSR' || grade === 'UR' || grade === 'MUR') {
    revealEffects.playCardReveal(grade, wrapEl);
  }
}

export function renderRevealCards(pullResults, onAllFlipped) {
  const grid = document.getElementById('revealCardsGrid');
  const btnFlipAll = document.getElementById('btnFlipAllReveal');
  grid.innerHTML = '';

  const isMulti = pullResults.length > 1;
  grid.classList.toggle('is-single', !isMulti);

  if (isMulti) {
    btnFlipAll.textContent = '모두 뒤집기';
    btnFlipAll.classList.remove('hidden');
  } else {
    btnFlipAll.classList.add('hidden');
  }

  const cardInstances = [];

  pullResults.forEach(({ card, isNew }) => {
    const { wrap, cardEl } = createCardElement(card, {
      isNew,
      faceDown: true,
      interactive: true
    });

    const revealSingle = () => {
      if (!cardEl.classList.contains('face-down')) return;
      cardEl.classList.remove('face-down');
      triggerCardCelebration(card.grade, wrap);

      if (cardInstances.every((c) => !c.cardEl.classList.contains('face-down'))) {
        btnFlipAll.classList.add('hidden');
        if (onAllFlipped) onAllFlipped();
      }
    };

    wrap.addEventListener('click', revealSingle);

    cardInstances.push({ wrap, cardEl });
    grid.appendChild(wrap);
  });

  if (isMulti) {
    btnFlipAll.onclick = () => {
      cardInstances.forEach(({ wrap, cardEl }, idx) => {
        setTimeout(() => {
          if (cardEl.classList.contains('face-down')) {
            cardEl.classList.remove('face-down');
            triggerCardCelebration(pullResults[idx].card.grade, wrap);
          }
        }, idx * 130);
      });
      btnFlipAll.classList.add('hidden');
      if (onAllFlipped) onAllFlipped();
    };
  } else {
    btnFlipAll.onclick = null;
  }
}