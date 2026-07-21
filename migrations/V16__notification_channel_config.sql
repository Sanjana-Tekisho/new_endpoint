-- Org-level notification channel configuration (which provider/settings per channel)
CREATE TABLE IF NOT EXISTS notification_channel_config (
  id               UUID         PRIMARY KEY,
  organisation_id  UUID         NOT NULL REFERENCES organisation(id),
  channel          VARCHAR(20)  NOT NULL,   -- email | sms | whatsapp
  is_enabled       BOOLEAN      NOT NULL DEFAULT FALSE,
  provider_type    VARCHAR(30),             -- sendgrid | twilio | meta_cloud | custom
  provider_config  JSONB,                   -- non-secret settings (sender IDs, from-addresses)
  created_at       TIMESTAMPTZ  NOT NULL,
  created_by       UUID         NOT NULL,
  updated_at       TIMESTAMPTZ,
  updated_by       UUID,
  UNIQUE (organisation_id, channel)
);

-- Which notification events are routed to which channels
CREATE TABLE IF NOT EXISTS notification_event_rule (
  id               UUID         PRIMARY KEY,
  organisation_id  UUID         NOT NULL REFERENCES organisation(id),
  event_type       VARCHAR(40)  NOT NULL,   -- booking_confirmation | booking_cancellation | booking_reminder | no_show_alert
  channel          VARCHAR(20)  NOT NULL,   -- email | sms | whatsapp
  is_enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
  delay_minutes    INTEGER      NOT NULL DEFAULT 0,   -- offset from event time (useful for reminders)
  template_id      UUID         REFERENCES template(id),
  created_at       TIMESTAMPTZ  NOT NULL,
  created_by       UUID         NOT NULL,
  updated_at       TIMESTAMPTZ,
  updated_by       UUID,
  UNIQUE (organisation_id, event_type, channel)
);

CREATE INDEX IF NOT EXISTS notif_channel_config_org_idx ON notification_channel_config(organisation_id);
CREATE INDEX IF NOT EXISTS notif_event_rule_org_idx     ON notification_event_rule(organisation_id);
