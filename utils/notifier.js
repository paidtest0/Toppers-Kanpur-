const webpush = require('web-push');
const SiteSettings = require('../models/SiteSettings');
const PushSubscription = require('../models/PushSubscription');

async function sendPhoneNotification({ title, message, phone = '', url = '/admin' }) {
  const result = { sent: false, channels: [], error: '' };
  try {
    const settings = await SiteSettings.findOne();
    const notif = settings?.notifications || {};
    if (notif.enableNotifications === false) {
      result.error = 'Notifications Admin me OFF hain';
      return result;
    }

    // 1. Direct Chrome Web Push Notification (Bina kisi extra app ke!)
    if (settings?.vapidPublicKey && settings?.vapidPrivateKey) {
      const subs = await PushSubscription.find();
      if (subs.length > 0) {
        webpush.setVapidDetails(
          `mailto:${settings.email || 'admin@topperkanpur.com'}`,
          settings.vapidPublicKey,
          settings.vapidPrivateKey
        );
        const payload = JSON.stringify({
          title: title || 'TOPPER Alert',
          body: message,
          url,
          icon: settings.logoUrl || ''
        });

        for (const sub of subs) {
          try {
            await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload);
            result.sent = true;
            if (!result.channels.includes('Chrome Push')) result.channels.push('Chrome Push');
          } catch (pushErr) {
            if (pushErr.statusCode === 410 || pushErr.statusCode === 404) {
              await PushSubscription.findByIdAndDelete(sub._id);
            }
          }
        }
      }
    }

    // 2. Optional ntfy.sh
    const ntfyTopic = (notif.ntfyTopic || process.env.NTFY_TOPIC || '').trim();
    if (ntfyTopic) {
      const headers = { 'Title': String(title || 'TOPPER Alert').replace(/[^\x20-\x7E]/g, ''), 'Priority': 'high' };
      if (phone) headers['Click'] = `tel:${String(phone).replace(/\s+/g, '')}`;
      const res = await fetch(`https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, { method: 'POST', headers, body: message });
      if (res.ok) { result.sent = true; result.channels.push('ntfy'); }
    }

    // 3. Optional Telegram Bot
    const tgToken = (notif.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const tgChatId = (notif.telegramChatId || process.env.TELEGRAM_CHAT_ID || '').trim();
    if (tgToken && tgChatId) {
      const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text: `🔔 *${title}*\n\n${message}`, parse_mode: 'Markdown' })
      });
      const tgJson = await res.json();
      if (res.ok && tgJson.ok) { result.sent = true; result.channels.push('Telegram'); }
    }

    if (!result.sent && !result.error) {
      result.error = 'Koi notification device connect nahi hai! Admin me "Allow Phone Push" button dabayein.';
    }
  } catch (err) {
    result.error = err.message;
  }
  return result;
}

module.exports = { sendPhoneNotification };
