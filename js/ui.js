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
    li.className = 'list-item';

    const main = document.createElement('div');
    main.className = 'item-main';
    const target = item.playlistId ? `https://www.youtube.com/playlist?list=${item.playlistId}` : item.videoId;
    main.onclick = () => onPlay(target, false);

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = item.title;
    main.appendChild(title);

    if (item.author) {
      const sub = document.createElement('span');
      sub.className = 'item-sub';
      sub.textContent = item.author;
      main.appendChild(sub);
    }

    const time = document.createElement('small');
    time.textContent = item.watchedAt;

    li.appendChild(main);
    li.appendChild(time);
    ul.appendChild(li);
  });
}

export function renderQueue(onPlayAt, onRemove) {
  const ul = document.getElementById('queueList');
  const selectEl = document.getElementById('playlistSelect');
  const deleteBtn = document.getElementById('deletePlaylistBtn');
  const playlists = QueueStore.getPlaylists();
  const activeId = QueueStore.getActiveId();
  const items = QueueStore.getAll();

  const titleEl = document.getElementById('queueTitleText');
  if (titleEl) titleEl.textContent = QueueStore.getTitle();

  if (selectEl) {
    selectEl.innerHTML = '';
    playlists.forEach(pl => {
      const opt = document.createElement('option');
      opt.value = pl.id;
      opt.textContent = `${pl.title} (${(pl.items || []).length})`;
      if (pl.id === activeId) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  if (deleteBtn) deleteBtn.disabled = playlists.length <= 1;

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
    li.className = 'list-item' + (idx === QueueStore.currentIndex ? ' active' : '');

    const main = document.createElement('div');
    main.className = 'item-main';
    main.onclick = () => onPlayAt(idx);

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = `${idx + 1}. ${item.title}`;
    main.appendChild(title);

    if (item.author) {
      const sub = document.createElement('span');
      sub.className = 'item-sub';
      sub.textContent = item.author;
      main.appendChild(sub);
    }

    const del = document.createElement('button');
    del.className = 'remove-btn';
    del.textContent = '✕';
    del.onclick = () => onRemove(idx);

    li.appendChild(main);
    li.appendChild(del);
    ul.appendChild(li);
  });
}
