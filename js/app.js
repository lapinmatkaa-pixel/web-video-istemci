import { HistoryStore, QueueStore, BackupManager } from './store.js';
import { PlayerWrapper } from './player.js';
import { ThemeManager, renderHistory, renderQueue } from './ui.js';
import { createInterceptor } from './interceptor.js';

function refreshUI() {
  renderQueue(
    (index) => {
      const list = QueueStore.getAll();
      if (index < 0 || index >= list.length) return;
      QueueStore.currentIndex = index;
      refreshUI();
      interceptor.play(list[index].rawTarget, true);
    },
    (index) => {
      QueueStore.remove(index);
      refreshUI();
    }
  );
  renderHistory((target, fromQueue) => interceptor.play(target, fromQueue));
}

const interceptor = createInterceptor({ onStateChange: refreshUI });

const urlInput = document.getElementById('urlInput');
document.getElementById('playBtn').addEventListener('click', () => interceptor.play(urlInput.value));
document.getElementById('addQueueBtn').addEventListener('click', async () => {
  const ok = await interceptor.addToQueue(urlInput.value);
  if (ok) urlInput.value = '';
});
document.getElementById('clearInputBtn').addEventListener('click', () => {
  urlInput.value = '';
  urlInput.focus();
});
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') interceptor.play(e.target.value);
});

document.getElementById('prevBtn').addEventListener('click', () => {
  if (QueueStore.currentIndex > 0) {
    const list = QueueStore.getAll();
    QueueStore.currentIndex -= 1;
    refreshUI();
    interceptor.play(list[QueueStore.currentIndex].rawTarget, true);
  }
});
document.getElementById('nextBtn').addEventListener('click', () => {
  const list = QueueStore.getAll();
  if (QueueStore.currentIndex + 1 < list.length) {
    QueueStore.currentIndex += 1;
    refreshUI();
    interceptor.play(list[QueueStore.currentIndex].rawTarget, true);
  }
});
document.getElementById('closePlayerBtn').addEventListener('click', () => PlayerWrapper.closePlayer());

// Çoklu oynatma listesi yönetimi
document.getElementById('playlistSelect').addEventListener('change', (e) => {
  QueueStore.setActivePlaylist(e.target.value);
  refreshUI();
  PlayerWrapper.setStatus(`Aktif liste → ${QueueStore.getTitle()}`);
});

document.getElementById('newPlaylistBtn').addEventListener('click', () => {
  const name = prompt('Yeni oynatma listesi adı:', 'Yeni Liste');
  if (name && name.trim()) {
    const created = QueueStore.createPlaylist(name);
    if (created) {
      refreshUI();
      PlayerWrapper.setStatus(`Yeni liste oluşturuldu → ${created.title}`);
    }
  }
});

document.getElementById('editQueueTitleBtn').addEventListener('click', () => {
  const current = QueueStore.getTitle();
  const updated = prompt('Oynatma listesi başlığını girin:', current);
  if (updated !== null) {
    QueueStore.setTitle(updated);
    refreshUI();
    PlayerWrapper.setStatus(`Liste başlığı güncellendi → ${QueueStore.getTitle()}`);
  }
});

document.getElementById('deletePlaylistBtn').addEventListener('click', () => {
  const title = QueueStore.getTitle();
  if (confirm(`"${title}" listesini silmek istediğinize emin misiniz?`)) {
    if (QueueStore.deleteActivePlaylist()) {
      refreshUI();
      PlayerWrapper.setStatus(`Liste silindi. Aktif → ${QueueStore.getTitle()}`);
    }
  }
});

document.getElementById('clearQueueBtn').addEventListener('click', () => {
  QueueStore.clear();
  refreshUI();
});
document.getElementById('clearHistoryBtn').addEventListener('click', () => {
  HistoryStore.clear();
  refreshUI();
});

document.getElementById('exportBtn').addEventListener('click', () => {
  BackupManager.exportJSON();
  PlayerWrapper.setStatus('Tüm listeler ve geçmiş JSON olarak dışa aktarıldı.');
});
const importFile = document.getElementById('importFile');
document.getElementById('importBtn').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', (e) => {
  BackupManager.importJSON(
    e.target.files[0],
    () => {
      refreshUI();
      PlayerWrapper.setStatus('Yedek başarıyla içe aktarıldı.');
    },
    (err) => PlayerWrapper.setStatus(`İçe aktarma hatası: ${err.message}`)
  );
  e.target.value = '';
});

ThemeManager.init();
refreshUI();

// "Tümünü oynat" butonu (listenin ilk videosundan başlatır)
document.getElementById('playAllBtn').addEventListener('click', () => {
  const list = QueueStore.getAll();
  if (!list.length) return;
  QueueStore.currentIndex = 0;
  refreshUI();
  interceptor.play(list[0].rawTarget, true);
});
