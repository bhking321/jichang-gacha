/**
 * [store.js]
 * 애플리케이션 전역 상태(개봉 횟수, 도감 보유 수량, 다크/라이트 테마) 관리
 */
import { getChronologicalCards } from '../data/cardsData.js';

const STORAGE_KEY = 'jichang_gacha_save_v4';

class GachaStore {
  constructor() {
    this.state = {
      theme: 'dark',
      packsOpened: 0,
      ownedCounts: {}
    };
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);

      if (parsed.theme === 'light' || parsed.theme === 'dark') {
        this.state.theme = parsed.theme;
      }
      this.state.packsOpened = Number(parsed.packsOpened) || 0;
      this.state.ownedCounts = parsed.ownedCounts || {};
    } catch (err) {
      console.warn('저장 데이터 로드 실패:', err);
    }
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  setTheme(theme) {
    this.state.theme = theme === 'light' ? 'light' : 'dark';
    this.save();
  }

  /**
   * 날짜순 번호(cardIndex / totalCards)가 계산된 전체 카드 풀 반환
   */
  getAllCards() {
    return getChronologicalCards();
  }

  recordPull(cards) {
    this.state.packsOpened += 1;
    const results = cards.map((card) => {
      const prev = this.state.ownedCounts[card.id] || 0;
      this.state.ownedCounts[card.id] = prev + 1;
      return {
        card,
        isNew: prev === 0
      };
    });
    this.save();
    return results;
  }
}

export const store = new GachaStore();