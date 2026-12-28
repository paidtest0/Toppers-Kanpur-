function normalizeImageUrl(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';

  // Google Drive links -> direct working image URL
  const driveMatch = val.match(/\/d\/([a-zA-Z0-9_-]+)/) || val.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (val.includes('drive.google.com') && driveMatch && driveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }

  // Dropbox links
  if (val.includes('dropbox.com')) {
    return val.replace('dl=0', 'raw=1');
  }

  return val;
}

function normalizeMapUrl(input = '') {
  const val = String(input || '').trim();
  if (!val) return 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed';

  // Agar user ne poora <iframe src="..."> paste kar diya ho
  const srcMatch = val.match(/src=["']([^"']+)["']/i);
  if (srcMatch && srcMatch[1]) {
    return srcMatch[1];
  }

  // Agar pehle se embed link hai
  if (val.includes('/maps/embed') || val.includes('output=embed')) {
    return val;
  }

  // Agar normal Google Maps URL hai jisme @lat,lng hai
  const coordMatch = val.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (coordMatch) {
    return `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}&output=embed`;
  }

  // Agar plain URL hai to query extract karein ya direct address samjhein
  if (val.startsWith('http')) {
    const qMatch = val.match(/[?&]q=([^&]+)/);
    if (qMatch) return `https://www.google.com/maps?q=${qMatch[1]}&output=embed`;
    return `https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed`;
  }

  return `https://www.google.com/maps?q=${encodeURIComponent(val)}&output=embed`;
}

function normalizeYoutubeUrl(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';
  if (val.includes('/embed/')) return val;

  const match = val.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}`;
  }
  return val;
}

module.exports = { normalizeImageUrl, normalizeMapUrl, normalizeYoutubeUrl };
