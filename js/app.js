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

// Toplu Yapıştırma (Bulk Paste) Kontrolleri
const bulkPanel = document.getElementById('bulkPanel');
const bulkInput = document.getElementById('bulkInput');
const toggleBulkBtn = document.getElementById('toggleBulkBtn');
const closeBulkBtn = document.getElementById('closeBulkBtn');
const bulkAddBtn = document.getElementById('bulkAddBtn');

toggleBulkBtn.addEventListener('click', () => {
  bulkPanel.hidden = !bulkPanel.hidden;
  if (!bulkPanel.hidden) bulkInput.focus();
});

closeBulkBtn.addEventListener('click', () => {
  bulkPanel.hidden = true;
});

bulkAddBtn.addEventListener('click', async () => {
  const { MediaParser } = await import('./parser.js');
  const ids = MediaParser.extractAllVideoIds(bulkInput.value);
  if (!ids.length) {
    PlayerWrapper.setStatus('Metin içinde geçerli bir YouTube URL veya Video ID bulunamadı.');
    return;
  }

  const currentList = [...QueueStore.getAll()];
  const existingIds = new Set(currentList.map(x => x.videoId).filter(Boolean));
  const newIds = ids.filter(id => !existingIds.has(id));

  if (!newIds.length) {
    PlayerWrapper.setStatus('Bu videoların tamamı zaten aktif listede mevcut.');
    return;
  }

  // 1. Önce kapak görseli ve ID ile anında listeye ekle
  newIds.forEach(videoId => {
    currentList.push({
      videoId,
      playlistId: null,
      title: `Video (${videoId})`,
      author: 'Yükleniyor...',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      rawTarget: videoId
    });
  });

  QueueStore.save(currentList);
  bulkInput.value = '';
  bulkPanel.hidden = true;
  refreshUI();
  PlayerWrapper.setStatus(`${newIds.length} video eklendi. Başlıklar çekiliyor...`);

  // 2. Arka planda küçük gruplar halinde (3'er 3'er) oEmbed başlıklarını çöz
  let done = 0;
  const batchSize = 3;
  for (let i = 0; i < newIds.length; i += batchSize) {
    const batch = newIds.slice(i, i + batchSize);
    await Promise.all(batch.map(async (videoId) => {
      try {
        const meta = await MediaParser.fetchMeta(
          videoId,
          `https://www.youtube.com/watch?v=${videoId}`,
          `Video (${videoId})`
        );
        const list = [...QueueStore.getAll()];
        const idx = list.findIndex(x => x.videoId === videoId);
        if (idx !== -1) {
          list[idx].title = meta.title;
          list[idx].author = meta.author || 'YouTube';
          if (meta.thumbnail) list[idx].thumbnail = meta.thumbnail;
          QueueStore.save(list);
        }
      } catch (_) {}
      done++;
      PlayerWrapper.setStatus(`Başlıklar çözülüyor: ${done} / ${newIds.length}`);
    }));
    refreshUI();
  }

  PlayerWrapper.setStatus(`Tamamlandı → ${newIds.length} video listeye eklendi.`);
});
