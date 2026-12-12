/**
 * WhatsApp Alert Builder & Sender:
 * - Always builds a 1-tap `wa.me` deep link (free, works on every mobile browser & WhatsApp app).
 * - Optionally sends directly via Meta WhatsApp Business Cloud API when configured.
 */

export function sanitizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '');
}

export function buildReminderMessage(member, type = 'fee_due', { gymName = 'IronPulse Fitness', currency = '₹' } = {}) {
  const first = member.name.split(' ')[0];

  if (type === 'fee_overdue') {
    return (
      `Hi ${first}! Reminder from *${gymName}*: Your *${member.plan}* membership fee of *${currency}${member.monthlyFee}* ` +
      `was due on *${member.dueDate}* (${member.overdueDays || 1} day(s) overdue). Please renew via UPI/Cash on your next visit to keep your access active!`
    );
  }

  if (type === 'absent_streak') {
    return (
      `Hey ${first}! We missed you at *${gymName}* — it has been *${member.daysSinceVisit} days* since your last workout. ` +
      `Drop by today's session and keep your momentum going!`
    );
  }

  if (type === 'payment_receipt') {
    return (
      `Thank you ${first}! Payment of *${currency}${member.monthlyFee}* for *${member.plan}* at *${gymName}* is confirmed. ` +
      `Your next due date is *${member.dueDate}*. See you on the floor!`
    );
  }

  return (
    `Hi ${first}! Friendly reminder from *${gymName}*: Your *${member.plan}* fee (*${currency}${member.monthlyFee}*) ` +
    `is due on *${member.dueDate}*. Reply or pay at the desk/UPI anytime!`
  );
}

export function buildWhatsAppDeepLink(phone, message) {
  const digits = sanitizePhone(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export async function dispatchWhatsAppAlert({ member, type, settings }) {
  const message = buildReminderMessage(member, type, {
    gymName: settings.gymName,
    currency: settings.currency
  });
  const waLink = buildWhatsAppDeepLink(member.phone, message);
  const digits = sanitizePhone(member.phone);

  let mode = 'wa_link';
  let status = 'ready_wa_link';
  let cloudError = null;

  if (settings.whatsappCloudEnabled && settings.whatsappPhoneNumberId && settings.whatsappAccessToken) {
    try {
      const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        settings.whatsappPhoneNumberId
      )}/messages`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${settings.whatsappAccessToken}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'text',
          text: { body: message }
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Cloud API HTTP ${res.status}: ${errBody.slice(0, 140)}`);
      }
      mode = 'cloud_api';
      status = 'sent_cloud_api';
    } catch (err) {
      cloudError = err.message;
    }
  }

  return {
    id: `WA-${Date.now().toString().slice(-6)}`,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    type,
    message,
    waLink,
    mode,
    status,
    cloudError,
    timestamp: new Date().toISOString()
  };
}
