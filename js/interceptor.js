import { MediaParser } from './parser.js';
import { PlayerWrapper } from './player.js';
import { HistoryStore, QueueStore } from './store.js';

const ActionManager = {
  activeRequestId: 0,
  newRequest() { return ++this.activeRequestId; },
  isCurrent(requestId) { return requestId === this.activeRequestId; }
};

export function createInterceptor({ onStateChange }) {
  async function play(rawInput, fromQueue = false) {
    const requestId = ActionManager.newRequest();
    PlayerWrapper.setStatus('Bilgiler çekiliyor...');
    try {
      const payload = await MediaParser.parse(rawInput);
      if (!ActionManager.isCurrent(requestId)) return;
      if (!fromQueue) QueueStore.currentIndex = -1;
      PlayerWrapper.openPlayer(payload);
      HistoryStore.add(payload);
      onStateChange();
    } catch (err) {
      if (!ActionManager.isCurrent(requestId)) return;
      PlayerWrapper.setStatus(`Hata: ${err.message}`);
    }
  }

  async function addToQueue(rawInput) {
    PlayerWrapper.setStatus('Kuyruk için video bilgisi çekiliyor...');
    try {
      const payload = await MediaParser.parse(rawInput);
      QueueStore.add(payload);
      PlayerWrapper.setStatus(`Kuyruğa eklendi → ${payload.title}`);
      onStateChange();
      return true;
    } catch (err) {
      PlayerWrapper.setStatus(`Hata: ${err.message}`);
      return false;
    }
  }

  return { play, addToQueue };
}
