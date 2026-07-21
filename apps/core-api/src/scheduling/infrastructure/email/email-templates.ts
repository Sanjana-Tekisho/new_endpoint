export interface RenderedEmail {
  subject: string;
  html:    string;
  text:    string;
}

// ─── Simple variable interpolation: {{key}} ──────────────────────────────────

function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

// ─── Templates ───────────────────────────────────────────────────────────────

const TEMPLATES: Record<string, { subject: string; html: string; text: string }> = {
  booking_confirmation: {
    subject: 'Appointment Confirmed — {{clinic_name}}',
    html: `
<div style="font-family:sans-serif;max-width:560px;margin:auto">
  <h2 style="color:#1a7f5a">Appointment Confirmed</h2>
  <p>Dear {{guest_name}},</p>
  <p>Your appointment at <strong>{{clinic_name}}</strong> has been confirmed.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr><td style="padding:6px 0;color:#666">Date &amp; Time</td><td><strong>{{starts_at}}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#666">Booking ID</td><td>{{booking_id}}</td></tr>
  </table>
  <p>Please arrive 10 minutes early. Contact us if you need to reschedule.</p>
  <p style="color:#888;font-size:12px">{{clinic_name}} · {{clinic_address}}</p>
</div>`,
    text: `Appointment Confirmed\n\nDear {{guest_name}},\n\nYour appointment at {{clinic_name}} has been confirmed.\nDate & Time: {{starts_at}}\nBooking ID: {{booking_id}}\n\nPlease arrive 10 minutes early.`,
  },

  booking_cancellation: {
    subject: 'Appointment Cancelled — {{clinic_name}}',
    html: `
<div style="font-family:sans-serif;max-width:560px;margin:auto">
  <h2 style="color:#c0392b">Appointment Cancelled</h2>
  <p>Dear {{guest_name}},</p>
  <p>Your appointment (ID: <strong>{{booking_id}}</strong>) at <strong>{{clinic_name}}</strong> has been cancelled.</p>
  <p>If this was unexpected, please contact us to reschedule.</p>
  <p style="color:#888;font-size:12px">{{clinic_name}} · {{clinic_address}}</p>
</div>`,
    text: `Appointment Cancelled\n\nDear {{guest_name}},\n\nYour appointment (ID: {{booking_id}}) at {{clinic_name}} has been cancelled.\n\nContact us to reschedule.`,
  },

  booking_reminder: {
    subject: 'Reminder: Appointment Tomorrow — {{clinic_name}}',
    html: `
<div style="font-family:sans-serif;max-width:560px;margin:auto">
  <h2 style="color:#1a7f5a">Appointment Reminder</h2>
  <p>Dear {{guest_name}},</p>
  <p>This is a reminder that you have an appointment at <strong>{{clinic_name}}</strong> tomorrow.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr><td style="padding:6px 0;color:#666">Date &amp; Time</td><td><strong>{{starts_at}}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#666">Booking ID</td><td>{{booking_id}}</td></tr>
  </table>
  <p>Please arrive 10 minutes early.</p>
  <p style="color:#888;font-size:12px">{{clinic_name}} · {{clinic_address}}</p>
</div>`,
    text: `Appointment Reminder\n\nDear {{guest_name}},\n\nReminder: appointment at {{clinic_name}} tomorrow.\nDate & Time: {{starts_at}}\nBooking ID: {{booking_id}}`,
  },
};

export function renderTemplate(templateName: string, variables: Record<string, string>): RenderedEmail {
  const tpl = TEMPLATES[templateName];
  if (!tpl) {
    // Unknown template — send a generic plain-text fallback
    return {
      subject: `Notification from {{clinic_name}}`.replace(/\{\{(\w+)\}\}/g, (_, k) => variables[k] ?? ''),
      html:    `<pre>${JSON.stringify(variables, null, 2)}</pre>`,
      text:    JSON.stringify(variables),
    };
  }
  return {
    subject: render(tpl.subject, variables),
    html:    render(tpl.html,    variables),
    text:    render(tpl.text,    variables),
  };
}
