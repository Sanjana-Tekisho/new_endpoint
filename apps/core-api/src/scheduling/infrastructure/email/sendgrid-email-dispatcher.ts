import { Injectable, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sgMail from '@sendgrid/mail';
import type { EmailDispatcherPort, EmailPayload } from '../../domain/ports/outbound/email-dispatcher.port.js';
import { EMAIL_DISPATCHER_PORT } from '../../domain/ports/outbound/email-dispatcher.port.js';
import { renderTemplate } from './email-templates.js';

@Injectable()
export class SendGridEmailDispatcher implements EmailDispatcherPort {
  private readonly logger  = new Logger(SendGridEmailDispatcher.name);
  private readonly apiKey:   string | undefined;
  private readonly fromEmail: string;
  private readonly fromName:  string;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.apiKey    = this.config.get<string>('SENDGRID_API_KEY');
    this.fromEmail = this.config.get<string>('EMAIL_FROM')      ?? 'noreply@example.com';
    this.fromName  = this.config.get<string>('EMAIL_FROM_NAME') ?? 'Clinic';

    if (this.apiKey) {
      sgMail.setApiKey(this.apiKey);
      this.logger.log('SendGrid email dispatcher initialised');
    } else {
      this.logger.warn('SENDGRID_API_KEY not set — emails will be logged only');
    }
  }

  async send(payload: EmailPayload): Promise<void> {
    const rendered = renderTemplate(payload.templateName, payload.variables);

    if (!this.apiKey) {
      this.logger.log(
        `[EMAIL-STUB] to=${payload.to} subject="${rendered.subject}" template=${payload.templateName}`,
      );
      return;
    }

    const msg: Parameters<typeof sgMail.send>[0] = {
      to:      payload.to,
      from:    { email: this.fromEmail, name: this.fromName },
      subject: rendered.subject,
      html:    rendered.html,
      text:    rendered.text,
    };

    if (payload.icsAttachment) {
      msg.attachments = [
        {
          content:     Buffer.from(payload.icsAttachment).toString('base64'),
          filename:    'appointment.ics',
          type:        'text/calendar',
          disposition: 'attachment',
        },
      ];
    }

    try {
      await sgMail.send(msg);
      this.logger.debug(`Email sent to ${payload.to} (${payload.templateName})`);
    } catch (err: unknown) {
      // Log and swallow — email failure must never break the booking flow
      this.logger.error(`Failed to send email to ${payload.to}: ${String(err)}`);
    }
  }
}

export { EMAIL_DISPATCHER_PORT };
