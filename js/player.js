export const PlayerWrapper = {
  container: document.getElementById('player-container'),
  statusEl: document.getElementById('status'),
  closeBtn: document.getElementById('closePlayerBtn'),

  setStatus(msg) {
    this.statusEl.textContent = `Durum: ${msg}`;
  },

  openPlayer(payload) {
    this.container.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.src = payload.embedUrl;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    this.container.appendChild(iframe);
    this.closeBtn.disabled = false;
    this.setStatus(`Oynatılıyor → ${payload.title}`);
  },

  closePlayer() {
    this.container.innerHTML = "<span>Bir video URL'si veya ID'si girin</span>";
    this.closeBtn.disabled = true;
    this.setStatus('Hazır');
  }
};
