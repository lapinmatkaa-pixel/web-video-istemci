export const HistoryStore = {
  key: 'mv_client_history',
  getAll() {
    try { return JSON.parse(localStorage.getItem(this.key)) || []; }
    catch (_) { return []; }
  },
  setAll(list) {
    localStorage.setItem(this.key, JSON.stringify(list));
  },
  add(item) {
    const id = item.playlistId || item.videoId;
    const list = this.getAll().filter(x => (x.playlistId || x.videoId) !== id);
    list.unshift({
      videoId: item.videoId || null,
      playlistId: item.playlistId || null,
      title: item.title,
      author: item.author || '',
      thumbnail: item.thumbnail || '',
      watchedAt: new Date().toLocaleString('tr-TR')
    });
    this.setAll(list.slice(0, 50));
  },
  clear() {
    localStorage.removeItem(this.key);
  }
};

export const QueueStore = {
  key: 'mv_client_queue',
  titleKey: 'mv_client_queue_title',
  defaultTitle: 'Oynatma Kuyruğu',
  currentIndex: -1,

  getTitle() {
    return localStorage.getItem(this.titleKey) || this.defaultTitle;
  },
  setTitle(newTitle) {
    const clean = (newTitle || '').trim() || this.defaultTitle;
    localStorage.setItem(this.titleKey, clean);
    return clean;
  },
  getAll() {
    try { return JSON.parse(localStorage.getItem(this.key)) || []; }
    catch (_) { return []; }
  },
  save(list) {
    localStorage.setItem(this.key, JSON.stringify(list));
  },
  add(payload) {
    const list = this.getAll();
    list.push({
      videoId: payload.videoId || null,
      playlistId: payload.playlistId || null,
      title: payload.title,
      author: payload.author || '',
      thumbnail: payload.thumbnail || '',
      rawTarget: payload.playlistId ? `https://www.youtube.com/playlist?list=${payload.playlistId}` : payload.videoId
    });
    this.save(list);
  },
  remove(index) {
    const list = this.getAll();
    list.splice(index, 1);
    if (this.currentIndex >= list.length) this.currentIndex = list.length - 1;
    this.save(list);
  },
  clear() {
    this.currentIndex = -1;
    localStorage.removeItem(this.key);
  }
};

export const BackupManager = {
  exportJSON() {
    const data = {
      version: 2,
      queueTitle: QueueStore.getTitle(),
      exportedAt: new Date().toISOString(),
      queue: QueueStore.getAll(),
      history: HistoryStore.getAll()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = QueueStore.getTitle().toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, '-').replace(/^-|-$/g, '') || 'video-istemci';
    a.href = url;
    a.download = `${safeName}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
  importJSON(file, onSuccess, onError) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed.queue) && !Array.isArray(parsed.history)) {
          throw new Error('Geçersiz yedek formatı.');
        }
        if (typeof parsed.queueTitle === 'string') {
          QueueStore.setTitle(parsed.queueTitle);
        }
        if (Array.isArray(parsed.queue)) {
          QueueStore.currentIndex = -1;
          QueueStore.save(parsed.queue);
        }
        if (Array.isArray(parsed.history)) {
          HistoryStore.setAll(parsed.history);
        }
        if (onSuccess) onSuccess();
      } catch (err) {
        if (onError) onError(err);
      }
    };
    reader.readAsText(file);
  }
};
