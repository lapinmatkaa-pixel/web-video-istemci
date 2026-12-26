const LEGACY_QUEUE_KEY = 'mv_client_queue';
const LEGACY_TITLE_KEY = 'mv_client_queue_title';

function makeId() {
  return 'pl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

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
  playlistsKey: 'mv_client_playlists',
  activeIdKey: 'mv_client_active_playlist_id',
  defaultTitle: 'Oynatma Kuyruğu',
  currentIndex: -1,

  _loadPlaylists() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.playlistsKey));
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch (_) {}

    // Eski tekli kuyruk verisini otomatik taşı
    let legacyItems = [];
    try { legacyItems = JSON.parse(localStorage.getItem(LEGACY_QUEUE_KEY)) || []; }
    catch (_) {}
    const legacyTitle = localStorage.getItem(LEGACY_TITLE_KEY) || this.defaultTitle;

    const initial = [{ id: 'pl_default', title: legacyTitle, items: legacyItems }];
    this._savePlaylists(initial);
    localStorage.setItem(this.activeIdKey, 'pl_default');
    return initial;
  },

  _savePlaylists(playlists) {
    localStorage.setItem(this.playlistsKey, JSON.stringify(playlists));
  },

  getPlaylists() {
    return this._loadPlaylists();
  },

  getActiveId() {
    const playlists = this._loadPlaylists();
    const savedId = localStorage.getItem(this.activeIdKey);
    const exists = playlists.some(p => p.id === savedId);
    if (exists) return savedId;
    const fallback = playlists[0].id;
    localStorage.setItem(this.activeIdKey, fallback);
    return fallback;
  },

  getActivePlaylist() {
    const playlists = this._loadPlaylists();
    const activeId = this.getActiveId();
    return playlists.find(p => p.id === activeId) || playlists[0];
  },

  setActivePlaylist(id) {
    const playlists = this._loadPlaylists();
    if (!playlists.some(p => p.id === id)) return false;
    localStorage.setItem(this.activeIdKey, id);
    this.currentIndex = -1;
    return true;
  },

  createPlaylist(title) {
    const clean = (title || '').trim();
    if (!clean) return null;
    const playlists = this._loadPlaylists();
    const newPl = { id: makeId(), title: clean, items: [] };
    playlists.push(newPl);
    this._savePlaylists(playlists);
    localStorage.setItem(this.activeIdKey, newPl.id);
    this.currentIndex = -1;
    return newPl;
  },

  deleteActivePlaylist() {
    const playlists = this._loadPlaylists();
    if (playlists.length <= 1) return false;
    const activeId = this.getActiveId();
    const remaining = playlists.filter(p => p.id !== activeId);
    this._savePlaylists(remaining);
    localStorage.setItem(this.activeIdKey, remaining[0].id);
    this.currentIndex = -1;
    return true;
  },

  getTitle() {
    return this.getActivePlaylist().title;
  },

  setTitle(newTitle) {
    const clean = (newTitle || '').trim() || this.defaultTitle;
    const playlists = this._loadPlaylists();
    const activeId = this.getActiveId();
    const target = playlists.find(p => p.id === activeId);
    if (target) {
      target.title = clean;
      this._savePlaylists(playlists);
    }
    return clean;
  },

  getAll() {
    return this.getActivePlaylist().items || [];
  },

  save(list) {
    const playlists = this._loadPlaylists();
    const activeId = this.getActiveId();
    const target = playlists.find(p => p.id === activeId);
    if (target) {
      target.items = list;
      this._savePlaylists(playlists);
    }
  },

  add(payload) {
    const list = [...this.getAll()];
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
    const list = [...this.getAll()];
    list.splice(index, 1);
    if (this.currentIndex >= list.length) this.currentIndex = list.length - 1;
    this.save(list);
  },

  clear() {
    this.currentIndex = -1;
    this.save([]);
  },

  replaceAllPlaylists(playlists, activeId) {
    if (!Array.isArray(playlists) || !playlists.length) return;
    this._savePlaylists(playlists);
    const validId = playlists.some(p => p.id === activeId) ? activeId : playlists[0].id;
    localStorage.setItem(this.activeIdKey, validId);
    this.currentIndex = -1;
  }
};

export const BackupManager = {
  exportJSON() {
    const data = {
      version: 3,
      exportedAt: new Date().toISOString(),
      activePlaylistId: QueueStore.getActiveId(),
      playlists: QueueStore.getPlaylists(),
      history: HistoryStore.getAll()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `video-istemci-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
  importJSON(file, onSuccess, onError) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (Array.isArray(parsed.playlists) && parsed.playlists.length) {
          QueueStore.replaceAllPlaylists(parsed.playlists, parsed.activePlaylistId);
        } else if (Array.isArray(parsed.queue)) {
          // v1 ve v2 yedeklerle geriye dönük uyumluluk
          if (typeof parsed.queueTitle === 'string') QueueStore.setTitle(parsed.queueTitle);
          QueueStore.currentIndex = -1;
          QueueStore.save(parsed.queue);
        } else if (!Array.isArray(parsed.history)) {
          throw new Error('Geçersiz yedek formatı.');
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
