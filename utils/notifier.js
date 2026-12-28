const SiteSettings = require('../models/SiteSettings');

async function sendPhoneNotification({ title, message, phone = '' }) {
  const result = { sent: false, channels: [], error: '' };
  try {
    const settings = await SiteSettings.findOne();
    const notif = settings?.notifications || {};
    if (notif.enableNotifications === false) {
      result.error = 'Notifications Admin me OFF hain';
      return result;
    }

    const ntfyTopic = (notif.ntfyTopic || process.env.NTFY_TOPIC || '').trim();
    const tgToken = (notif.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const tgChatId = (notif.telegramChatId || process.env.TELEGRAM_CHAT_ID || '').trim();

    if (!ntfyTopic && !(tgToken && tgChatId)) {
      result.error = 'Pehle Settings me ntfy Topic ya Telegram Bot Token + Chat ID daalkar Save karein!';
      return result;
    }

    if (ntfyTopic) {
      const headers = {
        'Title': String(title || 'TOPPER Alert').replace(/[^\x20-\x7E]/g, ''),
        'Priority': 'high',
        'Tags': 'bell'
      };
      if (phone) headers['Click'] = `tel:${String(phone).replace(/\s+/g, '')}`;
      const res = await fetch(`https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, {
        method: 'POST',
        headers,
        body: message
      });
      if (res.ok) {
        result.sent = true;
        result.channels.push('ntfy');
      } else {
        result.error += `ntfy error (${res.status}) `;
      }
    }

    if (tgToken && tgChatId) {
      const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: `🔔 *${title}*\n\n${message}`,
          parse_mode: 'Markdown'
        })
      });
      const tgJson = await res.json();
      if (res.ok && tgJson.ok) {
        result.sent = true;
        result.channels.push('Telegram');
      } else {
        result.error += `Telegram error: ${tgJson.description || res.status}`;
      }
    }
  } catch (err) {
    result.error = err.message;
  }
  return result;
}

module.exports = { sendPhoneNotification };
