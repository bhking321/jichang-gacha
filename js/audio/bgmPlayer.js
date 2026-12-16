/**
 * [bgmPlayer.js]
 * 상단 헤더 유튜브 플레이리스트 BGM 플레이어
 * - 플레이리스트 ID 하나로 목록 전체 재생 (이전/다음/재생/일시정지/음량/음소거)
 * - 사이트를 열면 음소거 상태로 자동 재생을 시작하고, 첫 클릭/터치/키 입력 때 소리를 켬
 * - 카드 클립 영상 모달 오픈 시 자동 일시정지, 모달 닫을 때 재생 상태 복원
 */
const PLAYLIST_ID = 'PLk9j0uzZUHJgiHQ6ALo1NRb-xxdbVK3qn';
const VOLUME_KEY = 'jichang_bgm_volume_v1';

// 슬라이더 100%일 때 실제 유튜브 플레이어에 전달할 최대 음량 기준점 (0~100)
const BGM_MAX_VOLUME = 45;

class BgmPlayer {
  constructor() {
    this.player = null;
    this.ready = false;
    this.playing = false;
    this.muted = false;
    this.autoMuted = false;
    this.pausedByVideoModal = false;
    this.consecutiveErrors = 0;
    this.volume = 35;
    this.titleTimer = null;
  }

  /**
   * UI 슬라이더 값(0~100)을 실제 유튜브 출력 음량으로 변환
   */
  getActualVolume() {
    if (this.volume <= 0) return 0;
    const normalized = this.volume / 100;
    return Math.max(1, Math.round(Math.pow(normalized, 1.5) * BGM_MAX_VOLUME));
  }

  init() {
    this.rootEl = document.getElementById('bgmPlayer');
    this.boxEl = document.getElementById('bgmTrackBox');
    this.marqueeEl = document.getElementById('bgmTrackMarquee');
    this.titleEl = document.getElementById('bgmTrackTitle');
    this.cloneEl = document.getElementById('bgmTrackTitleClone');
    this.btnPrev = document.getElementById('btnBgmPrev');
    this.btnPlay = document.getElementById('btnBgmPlayPause');
    this.btnNext = document.getElementById('btnBgmNext');
    this.btnMute = document.getElementById('btnBgmMute');
    this.slider = document.getElementById('bgmVolumeSlider');
    if (!this.rootEl) return;

    try {
      const raw = localStorage.getItem(VOLUME_KEY);
      if (raw !== null && !Number.isNaN(Number(raw))) this.volume = Number(raw);
    } catch {
      // 무시
    }
    if (this.slider) this.slider.value = this.volume;
    this.updateSliderFill();

    this.bindEvents();
    this.setTitle('지피티 팬송 플레이리스트');
    this.loadApi();
  }

  loadApi() {
    let host = document.getElementById('ytBgmHost');
    if (!host) {
      const wrap = document.createElement('div');
      wrap.className = 'yt-bgm-hidden-host';
      host = document.createElement('div');
      host.id = 'ytBgmHost';
      wrap.appendChild(host);
      document.body.appendChild(wrap);
    }

    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      this.createPlayer();
    };

    if (window.YT && window.YT.Player) {
      this.createPlayer();
    } else if (!document.getElementById('ytIframeApiScript')) {
      const s = document.createElement('script');
      s.id = 'ytIframeApiScript';
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => {
        this.setTitle('BGM 로드 실패 (네트워크/차단기 확인)');
      };
      document.head.appendChild(s);
    }
  }

  createPlayer() {
    if (this.player) return;
    this.player = new window.YT.Player('ytBgmHost', {
      height: '200',
      width: '200',
      playerVars: {
        listType: 'playlist',
        list: PLAYLIST_ID,
        autoplay: 1,
        mute: 1,
        controls: 0,
        loop: 1,
        playsinline: 1,
        rel: 0
      },
      events: {
        onReady: () => {
          this.ready = true;
          this.player.setVolume(this.getActualVolume());
          this.player.setLoop(true);
          this.player.setShuffle(false);
          this.refreshTitleSoon();

          // 열자마자 음소거로 재생 시작 -> 첫 사용자 입력 때 소리 켜기
          this.autoMuted = true;
          this.muted = true;
          this.player.mute();
          this.player.playVideo();
          this.updateSliderFill();
          this.armFirstGesture();
        },
        onStateChange: (e) => this.onStateChange(e),
        onError: () => {
          this.consecutiveErrors += 1;
          if (this.consecutiveErrors <= 10 && this.player) {
            this.player.nextVideo();
          } else {
            this.setPlaying(false);
            this.setTitle('재생 가능한 BGM이 없습니다');
          }
        }
      }
    });
  }

  armFirstGesture() {
    const events = ['pointerdown', 'keydown'];
    const unlock = () => {
      if (!this.autoMuted || !this.ready) return;
      this.autoMuted = false;
      this.muted = false;
      this.player.unMute();
      this.player.setVolume(this.getActualVolume());
      if (!this.playing && !this.pausedByVideoModal) this.player.playVideo();
      this.updateSliderFill();
      events.forEach((e) => window.removeEventListener(e, unlock, true));
    };
    events.forEach((e) => window.addEventListener(e, unlock, true));
  }

  onStateChange(e) {
    const S = window.YT.PlayerState;
    if (e.data === S.PLAYING) {
      this.consecutiveErrors = 0;
      this.setPlaying(true);
      this.refreshTitleSoon();
    } else if (e.data === S.PAUSED || e.data === S.ENDED) {
      this.setPlaying(false);
    } else if (e.data === S.CUED) {
      this.refreshTitleSoon();
    }
  }

  /** 클립 영상 모달이 열릴 때 BGM 일시정지 */
  pauseForVideoModal() {
    if (!this.ready || !this.player) return;
    if (this.playing) {
      this.pausedByVideoModal = true;
      this.player.pauseVideo();
    }
  }

  /** 클립 영상 모달이 닫힐 때 BGM 재개 */
  resumeAfterVideoModal() {
    if (!this.ready || !this.player) return;
    if (this.pausedByVideoModal) {
      this.pausedByVideoModal = false;
      this.player.playVideo();
    }
  }

  setPlaying(on) {
    this.playing = on;
    this.rootEl.classList.toggle('is-playing', on);
    if (this.btnPlay) {
      const label = on ? '팬송 BGM 일시정지' : '팬송 BGM 재생';
      this.btnPlay.title = label;
      this.btnPlay.setAttribute('aria-label', label);
    }
  }

  refreshTitleSoon() {
    clearTimeout(this.titleTimer);
    this.titleTimer = setTimeout(() => {
      try {
        const data = this.player.getVideoData();
        if (data && data.title) this.setTitle(data.title);
      } catch {
        // 아직 준비되지 않음
      }
    }, 600);
  }

  setTitle(text) {
    if (!this.titleEl) return;
    this.titleEl.textContent = text;
    if (this.cloneEl) this.cloneEl.textContent = text;

    requestAnimationFrame(() => {
      if (!this.boxEl) return;
      const overflow = this.titleEl.scrollWidth > this.boxEl.clientWidth;
      this.boxEl.classList.toggle('is-overflow', overflow);
      if (overflow && this.marqueeEl) {
        const sec = Math.max(7, Math.round(this.titleEl.scrollWidth / 28));
        this.marqueeEl.style.setProperty('--marquee-duration', `${sec}s`);
      }
    });
  }

  updateSliderFill() {
    if (this.slider) this.slider.style.setProperty('--vol-percent', `${this.volume}%`);
    if (this.btnMute) {
      const silent = this.muted || this.volume === 0;
      this.btnMute.textContent = silent ? '🔇' : this.volume < 40 ? '🔉' : '🔊';
    }
  }

  bindEvents() {
    if (this.btnPlay) {
      this.btnPlay.addEventListener('click', () => {
        if (!this.ready) return;
        this.pausedByVideoModal = false;
        if (this.playing) this.player.pauseVideo();
        else this.player.playVideo();
      });
    }
    if (this.btnNext) {
      this.btnNext.addEventListener('click', () => {
        if (!this.ready) return;
        this.pausedByVideoModal = false;
        this.player.nextVideo();
      });
    }
    if (this.btnPrev) {
      this.btnPrev.addEventListener('click', () => {
        if (!this.ready) return;
        this.pausedByVideoModal = false;
        this.player.previousVideo();
      });
    }
    if (this.btnMute) {
      this.btnMute.addEventListener('click', () => {
        if (!this.ready) return;
        this.autoMuted = false;
        this.muted = !this.muted;
        if (this.muted) this.player.mute();
        else {
          this.player.unMute();
          this.player.setVolume(this.getActualVolume());
        }
        this.updateSliderFill();
      });
    }
    if (this.slider) {
      this.slider.addEventListener('input', (e) => {
        this.volume = Number(e.target.value);
        if (this.muted && this.volume > 0) {
          this.muted = false;
          if (this.ready) this.player.unMute();
        }
        if (this.ready) this.player.setVolume(this.getActualVolume());
        this.updateSliderFill();
        try {
          localStorage.setItem(VOLUME_KEY, String(this.volume));
        } catch {
          // 무시
        }
      });
    }
  }
}

export const bgmPlayer = new BgmPlayer();