const META_CACHE_KEY = 'mv_client_meta_cache';

function getMetaCache() {
  try { return JSON.parse(localStorage.getItem(META_CACHE_KEY)) || {}; }
  catch (_) { return {}; }
}

function setMetaCache(id, meta) {
  try {
    const cache = getMetaCache();
    cache[id] = meta;
    localStorage.setItem(META_CACHE_KEY, JSON.stringify(cache));
  } catch (_) {}
}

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

  async fetchMeta(cacheId, canonicalUrl, fallbackTitle) {
    // 1. Önbellekte varsa ağa çıkmadan anında döndür
    const cache = getMetaCache();
    if (cache[cacheId] && cache[cacheId].title) {
      return cache[cacheId];
    }

    // 2. Birincil: YouTube resmi oEmbed (API anahtarsız)
    const endpoints = [
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      `https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.title) {
          const meta = {
            title: data.title,
            author: data.author_name || '',
            thumbnail: data.thumbnail_url || ''
          };
          setMetaCache(cacheId, meta);
          return meta;
        }
      } catch (_) {
        // Bir sonraki yedeğe geç
      }
    }

    return { title: fallbackTitle, author: '', thumbnail: '' };
  },

  async parse(input) {
    const playlistId = this.extractPlaylistId(input);
    const videoId = this.extractVideoId(input);

    if (playlistId && !videoId) {
      const canonical = `https://www.youtube.com/playlist?list=${playlistId}`;
      const meta = await this.fetchMeta(`pl_${playlistId}`, canonical, `Playlist (${playlistId.slice(0, 10)}...)`);
      return {
        playlistId,
        title: meta.title,
        author: meta.author,
        thumbnail: meta.thumbnail,
        type: 'embed',
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${playlistId}&autoplay=1`
      };
    }

    if (videoId) {
      const canonical = `https://www.youtube.com/watch?v=${videoId}`;
      const meta = await this.fetchMeta(videoId, canonical, `Video (${videoId})`);
      return {
        videoId,
        playlistId: playlistId || null,
        title: meta.title,
        author: meta.author,
        thumbnail: meta.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        type: 'embed',
        embedUrl: playlistId
          ? `https://www.youtube-nocookie.com/embed/${videoId}?list=${playlistId}&autoplay=1&rel=0`
          : `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
      };
    }

    throw new Error('Geçerli bir YouTube URL, Playlist veya 11 haneli Video ID bulunamadı.');
  }
};

// Metin içindeki tüm benzersiz YouTube Video ID'lerini ayıklar
MediaParser.extractAllVideoIds = function (rawText) {
  if (!rawText) return [];
  const found = new Set();
  const patterns = [
    /(?:youtube\.com\/watch\?[^\s]*v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/g,
    /\b([a-zA-Z0-9_-]{11})\b/g
  ];

  // Önce URL kalıplarını tara
  let match;
  while ((match = patterns[0].exec(rawText)) !== null) {
    found.add(match[1]);
  }

  // Eğer hiç URL bulunmadıysa satır bazlı çıplak 11 haneli ID'leri kontrol et
  if (found.size === 0) {
    rawText.split(/[\s,;]+/).forEach(token => {
      const clean = token.trim();
      if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) found.add(clean);
    });
  }

  return Array.from(found);
};
