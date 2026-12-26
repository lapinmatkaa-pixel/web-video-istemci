import { HistoryStore, QueueStore } from './store.js';

export const ThemeManager = {
  key: 'mv_client_theme',
  btn: document.getElementById('themeBtn'),
  init() {
    const saved = localStorage.getItem(this.key) || 'dark';
    this.apply(saved);
    this.btn.addEventListener('click', () => {
      const next = document.body.classList.contains('light') ? 'dark' : 'light';
      this.apply(next);
    });
  },
  apply(theme) {
    if (theme === 'light') {
      document.body.classList.add('light');
      this.btn.textContent = '🌙 Koyu Tema';
    } else {
      document.body.classList.remove('light');
      this.btn.textContent = '☀ Açık Tema';
    }
    localStorage.setItem(this.key, theme);
  }
};

function getThumbUrl(item) {
  if (item.thumbnail) return item.thumbnail;
  if (item.videoId) return `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
  return '';
}

export function renderHistory(onPlay) {
  const ul = document.getElementById('historyList');
  const items = HistoryStore.getAll();
  ul.innerHTML = '';
  if (!items.length) {
    ul.innerHTML = '<li class="empty-msg">Henüz izleme geçmişi yok.</li>';
    return;
  }
  items.forEach(item => {
    const li = document.createElement('li');
    li.className = 'video-row';
    const target = item.playlistId ? `https://www.youtube.com/playlist?list=${item.playlistId}` : item.videoId;
    li.onclick = () => onPlay(target, false);

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'video-thumb-wrap';
    const thumbUrl = getThumbUrl(item);
    if (thumbUrl) {
      const img = document.createElement('img');
      img.className = 'video-thumb';
      img.src = thumbUrl;
      img.loading = 'lazy';
      img.alt = '';
      thumbWrap.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'video-info';
    const title = document.createElement('span');
    title.className = 'video-title';
    title.textContent = item.title;
    const meta = document.createElement('span');
    meta.className = 'video-meta';
    meta.textContent = [item.author, item.watchedAt].filter(Boolean).join(' • ');
    info.appendChild(title);
    info.appendChild(meta);

    li.appendChild(thumbWrap);
    li.appendChild(info);
    ul.appendChild(li);
  });
}

export function renderQueue(onPlayAt, onRemove) {
  const ul = document.getElementById('queueList');
  const selectEl = document.getElementById('playlistSelect');
  const deleteBtn = document.getElementById('deletePlaylistBtn');
  const playAllBtn = document.getElementById('playAllBtn');
  const heroBg = document.getElementById('heroBg');
  const heroCover = document.getElementById('heroCover');
  const heroPlaceholder = document.getElementById('heroCoverPlaceholder');
  const descEl = document.getElementById('queueDescText');

  const playlists = QueueStore.getPlaylists();
  const activePl = QueueStore.getActivePlaylist();
  const items = activePl.items || [];

  const titleEl = document.getElementById('queueTitleText');
  if (titleEl) titleEl.textContent = activePl.title;

  if (descEl) {
    if (activePl.description) {
      descEl.textContent = activePl.description;
      descEl.hidden = false;
    } else {
      descEl.hidden = true;
    }
  }

  // Hero kapak görseli (listenin ilk videosunun kapak resmi)
  const firstThumb = items.length ? getThumbUrl(items[0]) : '';
  if (firstThumb) {
    heroBg.style.backgroundImage = `url('${firstThumb}')`;
    heroCover.src = firstThumb;
    heroCover.hidden = false;
    heroPlaceholder.hidden = true;
  } else {
    heroBg.style.backgroundImage = 'none';
    heroCover.hidden = true;
    heroPlaceholder.hidden = false;
  }

  if (selectEl) {
    selectEl.innerHTML = '';
    playlists.forEach(pl => {
      const opt = document.createElement('option');
      opt.value = pl.id;
      opt.textContent = `${pl.title} (${(pl.items || []).length})`;
      if (pl.id === activePl.id) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  if (deleteBtn) deleteBtn.disabled = playlists.length <= 1;
  if (playAllBtn) playAllBtn.disabled = items.length === 0;

  const heroEl = document.getElementById('playlistHero');
  if (heroEl) heroEl.hidden = items.length === 0;
  const tabCountEl = document.getElementById('tabQueueCount');
  if (tabCountEl) tabCountEl.textContent = items.length;
  document.getElementById('queueCount').textContent = items.length;
  document.getElementById('prevBtn').disabled = QueueStore.currentIndex <= 0;
  document.getElementById('nextBtn').disabled = QueueStore.currentIndex + 1 >= items.length;

  ul.innerHTML = '';
  if (!items.length) {
    ul.innerHTML = '<li class="empty-msg">Bu liste boş. URL girip "+ Kuyruğa" butonuna basın.</li>';
    return;
  }

  items.forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = 'video-row' + (idx === QueueStore.currentIndex ? ' active' : '');

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'video-thumb-wrap';
    thumbWrap.onclick = () => onPlayAt(idx);
    const thumbUrl = getThumbUrl(item);
    if (thumbUrl) {
      const img = document.createElement('img');
      img.className = 'video-thumb';
      img.src = thumbUrl;
      img.loading = 'lazy';
      img.alt = '';
      thumbWrap.appendChild(img);
    }
    const badge = document.createElement('span');
    badge.className = 'video-index-badge';
    badge.textContent = `#${idx + 1}`;
    thumbWrap.appendChild(badge);

    const info = document.createElement('div');
    info.className = 'video-info';
    info.onclick = () => onPlayAt(idx);
    const title = document.createElement('span');
    title.className = 'video-title';
    title.textContent = item.title;
    const meta = document.createElement('span');
    meta.className = 'video-meta';
    meta.textContent = item.author || 'YouTube';
    info.appendChild(title);
    info.appendChild(meta);

    const del = document.createElement('button');
    del.className = 'remove-btn';
    del.textContent = '✕';
    del.onclick = (e) => {
      e.stopPropagation();
      onRemove(idx);
    };

    li.appendChild(thumbWrap);
    li.appendChild(info);
    li.appendChild(del);
    ul.appendChild(li);
  });
}
