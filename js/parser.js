export const MediaParser = {
  extractPlaylistId(input) {
    try { return new URL(input.trim()).searchParams.get('list'); }
    catch (_) { return null; }
  },

  extractVideoId(input) {
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    try {
      const url = new URL(trimmed);
      if (url.hostname.includes('youtu.be')) return url.pathname.slice(1).split('/')[0];
      if (url.searchParams.has('v')) return url.searchParams.get('v');
      const shortsMatch = url.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (shortsMatch) return shortsMatch[1];
    } catch (_) {}
    return null;
  },

  async fetchMeta(canonicalUrl, fallbackTitle) {
    try {
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`);
      if (!res.ok) throw new Error('oEmbed yanıt vermedi');
      const data = await res.json();
      return { title: data.title || fallbackTitle, author: data.author_name || '' };
    } catch (_) {
      return { title: fallbackTitle, author: '' };
    }
  },

  async parse(input) {
    const playlistId = this.extractPlaylistId(input);
    const videoId = this.extractVideoId(input);

    if (playlistId && !videoId) {
      const canonical = `https://www.youtube.com/playlist?list=${playlistId}`;
      const meta = await this.fetchMeta(canonical, `Playlist (${playlistId.slice(0, 10)}...)`);
      return {
        playlistId,
        title: meta.title,
        author: meta.author,
        type: 'embed',
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${playlistId}&autoplay=1`
      };
    }

    if (videoId) {
      const canonical = `https://www.youtube.com/watch?v=${videoId}`;
      const meta = await this.fetchMeta(canonical, `Video (${videoId})`);
      return {
        videoId,
        playlistId: playlistId || null,
        title: meta.title,
        author: meta.author,
        type: 'embed',
        embedUrl: playlistId
          ? `https://www.youtube-nocookie.com/embed/${videoId}?list=${playlistId}&autoplay=1&rel=0`
          : `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
      };
    }

    throw new Error('Geçerli bir YouTube URL, Playlist veya 11 haneli Video ID bulunamadı.');
  }
};
