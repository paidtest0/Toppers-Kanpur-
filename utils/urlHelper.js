function normalizeImageUrl(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';
  const driveMatch = val.match(/\/d\/([a-zA-Z0-9_-]+)/) || val.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (val.includes('drive.google.com') && driveMatch && driveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }
  if (val.includes('dropbox.com')) return val.replace('dl=0', 'raw=1');
  return val;
}

function normalizeMapUrl(input = '') {
  const val = String(input || '').trim();
  if (!val) return 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed';
  const srcMatch = val.match(/src=["']([^"']+)["']/i);
  if (srcMatch && srcMatch[1]) return srcMatch[1];
  if (val.includes('/maps/embed') || val.includes('output=embed')) return val;
  const coordMatch = val.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (coordMatch) return `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}&output=embed`;
  if (val.startsWith('http')) {
    const qMatch = val.match(/[?&]q=([^&]+)/);
    if (qMatch) return `https://www.google.com/maps?q=${qMatch[1]}&output=embed`;
    return `https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed`;
  }
  return `https://www.google.com/maps?q=${encodeURIComponent(val)}&output=embed`;
}

function normalizeVideoUrl(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';
  if (val.includes('/embed/')) return val;
  const ytMatch = val.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
  if (ytMatch && ytMatch[1]) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const driveMatch = val.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (val.includes('drive.google.com') && driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  return val;
}

module.exports = { normalizeImageUrl, normalizeMapUrl, normalizeVideoUrl };
