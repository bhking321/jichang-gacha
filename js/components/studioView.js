/**
 * [studioView.js]
 * '확률 & 설정' 탭에서 카드 스탯 이름 변경 및 수집 데이터 초기화를 담당
 * (커스텀 카드 제작 기능 제거됨)
 */
import { store } from '../state/store.js';
import { showToast } from '../utils/helpers.js';

export class StudioView {
  constructor({ onDataChanged }) {
    this.onDataChanged = onDataChanged;

    this.statInputs = [
      document.getElementById('statName1'),
      document.getElementById('statName2'),
      document.getElementById('statName3')
    ];

    this.syncStatInputs();
    this.bindEvents();
  }

  /**
   * 스토어에 저장된 현재 스탯명을 입력창에 동기화
   */
  syncStatInputs() {
    const labels = store.state.statLabels;
    labels.forEach((label, i) => {
      this.statInputs[i].value = label;
    });
  }

  bindEvents() {
    // 1. 카드 스탯 이름 저장
    document.getElementById('btnSaveStatNames').addEventListener('click', () => {
      const nextLabels = this.statInputs.map((inp) => inp.value);
      store.setStatLabels(nextLabels);
      this.syncStatInputs();
      if (this.onDataChanged) this.onDataChanged();
      showToast('카드 스탯 이름이 변경되었습니다!');
    });

    // 2. 카드 스탯 이름 기본값(임팩트/민망지수/박제각) 복원
    document.getElementById('btnResetStatNames').addEventListener('click', () => {
      store.resetStatLabels();
      this.syncStatInputs();
      if (this.onDataChanged) this.onDataChanged();
      showToast('스탯 이름이 기본값(임팩트/민망지수/박제각)으로 복원되었습니다.');
    });

    // 3. 수집 데이터 초기화
    document.getElementById('btnResetAllData').addEventListener('click', () => {
      if (!confirm('수집한 도감 기록을 모두 초기화할까요?')) return;
      store.resetAll();
      this.syncStatInputs();
      if (this.onDataChanged) this.onDataChanged();
      showToast('수집 데이터가 초기화되었습니다.');
    });
  }
}