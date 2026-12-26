import { HistoryStore, QueueStore, BackupManager } from './store.js';
import { PlayerWrapper } from './player.js';
import { ThemeManager, renderHistory, renderQueue } from './ui.js';
import { createInterceptor } from './interceptor.js';
import { MediaParser } from './parser.js';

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

// "Tümünü oynat" butonu
document.getElementById('playAllBtn').addEventListener('click', () => {
  const list = QueueStore.getAll();
  if (!list.length) return;
  QueueStore.currentIndex = 0;
  refreshUI();
  interceptor.play(list[0].rawTarget, true);
});

// Yedekleme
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

// Toplu Yapıştırma (Bulk Paste) Kontrolleri — Tekil Video + Playlist Destekli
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
  const rawText = bulkInput.value.trim();
  if (!rawText) {
    PlayerWrapper.setStatus('Lütfen önce en az bir YouTube URL veya Video ID yapıştırın.');
    return;
  }

  // 1. Önce metindeki tekil Video ID'lerini tara
  const ids = MediaParser.extractAllVideoIds(rawText);

  // 2. Metindeki Playlist ID'lerini (list=...) tara
  const playlistIds = Array.from(
    new Set(
      [...rawText.matchAll(/[?&]list=([a-zA-Z0-9_-]+)/g)].map(m => m[1])
    )
  );

  if (!ids.length && !playlistIds.length) {
    PlayerWrapper.setStatus('Geçerli bir YouTube Video ID veya Playlist bağlantısı bulunamadı.');
    return;
  }

  const currentList = [...QueueStore.getAll()];
  const existingVideoIds = new Set(currentList.map(x => x.videoId).filter(Boolean));
  const existingPlaylistIds = new Set(currentList.map(x => x.playlistId).filter(Boolean));

  const newVideoIds = ids.filter(id => !existingVideoIds.has(id));
  const newPlaylistIds = playlistIds.filter(pid => !existingPlaylistIds.has(pid));

  if (!newVideoIds.length && !newPlaylistIds.length) {
    PlayerWrapper.setStatus('Yapıştırılan tüm video ve listeler zaten aktif kuyrukta mevcut.');
    return;
  }

  // Tekil videoları anında ekle
  newVideoIds.forEach(videoId => {
    currentList.push({
      videoId,
      playlistId: null,
      title: `Video (${videoId})`,
      author: 'Yükleniyor...',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      rawTarget: videoId
    });
  });

  // Playlist bağlantılarını anında ekle
  newPlaylistIds.forEach(playlistId => {
    currentList.push({
      videoId: null,
      playlistId,
      title: `Playlist (${playlistId.slice(0, 10)}...)`,
      author: 'YouTube Playlist',
      thumbnail: '',
      rawTarget: `https://www.youtube.com/playlist?list=${playlistId}`
    });
  });

  QueueStore.save(currentList);
  bulkInput.value = '';
  bulkPanel.hidden = true;
  refreshUI();

  const totalNew = newVideoIds.length + newPlaylistIds.length;
  PlayerWrapper.setStatus(`${totalNew} öğe eklendi. Başlıklar çekiliyor...`);

  // Arka planda 3'er 3'er oEmbed başlıklarını çöz
  let done = 0;
  const tasks = [
    ...newVideoIds.map(videoId => ({ kind: 'video', id: videoId, url: `https://www.youtube.com/watch?v=${videoId}`, fallback: `Video (${videoId})` })),
    ...newPlaylistIds.map(playlistId => ({ kind: 'playlist', id: playlistId, url: `https://www.youtube.com/playlist?list=${playlistId}`, fallback: `Playlist (${playlistId.slice(0, 10)}...)` }))
  ];

  const batchSize = 3;
  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    await Promise.all(batch.map(async (t) => {
      try {
        const cacheId = t.kind === 'playlist' ? `pl_${t.id}` : t.id;
        const meta = await MediaParser.fetchMeta(cacheId, t.url, t.fallback);
        const list = [...QueueStore.getAll()];
        const idx = t.kind === 'playlist'
          ? list.findIndex(x => x.playlistId === t.id)
          : list.findIndex(x => x.videoId === t.id);
        if (idx !== -1) {
          list[idx].title = meta.title;
          list[idx].author = meta.author || (t.kind === 'playlist' ? 'YouTube Playlist' : 'YouTube');
          if (meta.thumbnail) list[idx].thumbnail = meta.thumbnail;
          QueueStore.save(list);
        }
      } catch (_) {}
      done++;
      PlayerWrapper.setStatus(`Başlıklar çözülüyor: ${done} / ${tasks.length}`);
    }));
    refreshUI();
  }

  PlayerWrapper.setStatus(`Tamamlandı → ${totalNew} öğe listeye eklendi.`);
});

ThemeManager.init();
refreshUI();

// Sekme (Tab) Geçiş Kontrolleri
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => {
      p.hidden = p.id !== targetId;
      p.classList.toggle('active', p.id === targetId);
    });
    btn.classList.add('active');
  });
});
