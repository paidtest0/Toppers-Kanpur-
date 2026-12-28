const SiteSettings = require('../models/SiteSettings');

async function sendPhoneNotification({ title, message, phone = '' }) {
  try {
    const settings = await SiteSettings.findOne();
    const notif = settings?.notifications || {};
    if (notif.enableNotifications === false) return;

    const ntfyTopic = (notif.ntfyTopic || process.env.NTFY_TOPIC || '').trim();
    const tgToken = (notif.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const tgChatId = (notif.telegramChatId || process.env.TELEGRAM_CHAT_ID || '').trim();

    // 1. Free ntfy.sh Phone Push Notification
    if (ntfyTopic) {
      const headers = {
        'Title': String(title || 'TOPPER Alert').replace(/[^\x20-\x7E]/g, ''),
        'Priority': 'high',
        'Tags': 'bell,loudspeaker'
      };
      if (phone) {
        headers['Click'] = `tel:${String(phone).replace(/\s+/g, '')}`;
      }
      await fetch(`https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, {
        method: 'POST',
        headers,
        body: message
      });
    }

    // 2. Free Telegram Bot Notification
    if (tgToken && tgChatId) {
      await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: `🔔 *${title}*\n\n${message}`,
          parse_mode: 'Markdown'
        })
      });
    }
  } catch (err) {
    console.error('Notification Error:', err.message);
  }
}

module.exports = { sendPhoneNotification };
