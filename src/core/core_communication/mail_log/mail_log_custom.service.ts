import { MailerService } from '@nestjs-modules/mailer';
import { Injectable, Logger } from '@nestjs/common';
import { MessageEvent, MessagePurpose } from '@prisma/client';

export const MAIL_PROVIDER_TYPE = {
  SMTP: 'SMTP',
} as const;

export type MailProviderType =
  (typeof MAIL_PROVIDER_TYPE)[keyof typeof MAIL_PROVIDER_TYPE];

export type TestMailOptions = {
  provider_type?: MailProviderType;
  purpose?: MessagePurpose;
  event?: MessageEvent;
};

@Injectable()
export class MailLogCustomService {
  private readonly logger = new Logger(MailLogCustomService.name);

  constructor(private readonly mailer: MailerService) {}

  async send_test_text_mail(emailId: string, options: TestMailOptions = {}) {
    const { provider_type, purpose, event } =
      this.resolveTestMailOptions(options);

    try {
      const time = new Date().toISOString();
      const subject = 'Test Text Mail - UTrack';

      const text = [
        'Test Mail',
        '',
        'If you are seeing this, text mail service is working.',
        `Time: ${time}`,
      ].join('\n');

      await this.send_via_provider(
        provider_type,
        'text',
        [emailId],
        [],
        subject,
        text,
      );

      this.logger.log(
        `Test text mail sent successfully to ${emailId} via ${provider_type}`,
      );

      return {
        status: true,
        message: 'Test text mail sent successfully.',
        error: '',
        data: {
          email_id: emailId,
          subject,
          time,
          mail_type: 'text',
          provider_type,
          purpose,
          event,
        },
      };
    } catch (error: any) {
      this.logger.error('Test text mail failed', error?.stack || error);

      return {
        status: false,
        message: 'Test text mail failed.',
        error: error?.message || 'Unknown error',
        data: {
          email_id: emailId,
          mail_type: 'text',
          provider_type,
          purpose,
          event,
        },
      };
    }
  }

  async send_test_html_mail(emailId: string, options: TestMailOptions = {}) {
    const { provider_type, purpose, event } =
      this.resolveTestMailOptions(options);

    try {
      const time = new Date().toISOString();
      const subject = 'Test HTML Mail - UTrack';

      const html = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2>Test Mail ✅</h2>
          <p>If you are seeing this, HTML mail service is working.</p>
          <p><strong>Time:</strong> ${time}</p>
        </div>
      `;

      await this.send_via_provider(
        provider_type,
        'html',
        [emailId],
        [],
        subject,
        html,
      );

      this.logger.log(
        `Test HTML mail sent successfully to ${emailId} via ${provider_type}`,
      );

      return {
        status: true,
        message: 'Test HTML mail sent successfully.',
        error: '',
        data: {
          email_id: emailId,
          subject,
          time,
          mail_type: 'html',
          provider_type,
          purpose,
          event,
        },
      };
    } catch (error: any) {
      this.logger.error('Test HTML mail failed', error?.stack || error);

      return {
        status: false,
        message: 'Test HTML mail failed.',
        error: error?.message || 'Unknown error',
        data: {
          email_id: emailId,
          mail_type: 'html',
          provider_type,
          purpose,
          event,
        },
      };
    }
  }

  // Provider routing
  private resolveTestMailOptions(options: TestMailOptions = {}) {
    return {
      provider_type: options.provider_type ?? MAIL_PROVIDER_TYPE.SMTP,
      purpose: options.purpose ?? MessagePurpose.SYSTEM,
      event: options.event ?? MessageEvent.SYSTEM_ALERT,
    };
  }

  private async send_via_provider(
    provider_type: MailProviderType,
    content_type: 'text' | 'html',
    toList: string[],
    ccList: string[],
    subject: string,
    body: string,
  ) {
    switch (provider_type) {
      case MAIL_PROVIDER_TYPE.SMTP:
        return content_type === 'html'
          ? this.send_smtp_html_mail(toList, ccList, subject, body)
          : this.send_smtp_text_mail(toList, ccList, subject, body);

      default:
        throw new Error(
          `Mail provider "${provider_type as string}" is not integrated yet.`,
        );
    }
  }

  // SMTP Helpers
  private prepareRecipients(toList: string[] = [], ccList: string[] = []) {
    const to = [
      ...new Set((toList || []).map((e) => e?.trim()).filter(Boolean)),
    ];

    const cc = [
      ...new Set((ccList || []).map((e) => e?.trim()).filter(Boolean)),
    ].filter((e) => !to.includes(e));

    return { to, cc };
  }

  async send_smtp_text_mail(
    toList: string[],
    ccList: string[] = [],
    subject: string,
    text: string,
  ) {
    const { to, cc } = this.prepareRecipients(toList, ccList);

    if (to.length === 0 && cc.length === 0) {
      this.logger.warn('Text mail not sent because to and cc are empty.');
      return;
    }

    const finalText = text?.trim();

    if (!finalText) {
      this.logger.warn('Text mail not sent because text is empty.');
      return;
    }

    await this.mailer.sendMail({
      to: to.length ? to : undefined,
      cc: cc.length ? cc : undefined,
      subject,
      text: finalText,
    });

    this.logger.log(`Text mail sent successfully. subject="${subject}"`);
  }

  async send_smtp_html_mail(
    toList: string[],
    ccList: string[] = [],
    subject: string,
    html: string,
  ) {
    const { to, cc } = this.prepareRecipients(toList, ccList);

    if (to.length === 0 && cc.length === 0) {
      this.logger.warn('HTML mail not sent because to and cc are empty.');
      return;
    }

    const finalHtml = html?.trim();

    if (!finalHtml) {
      this.logger.warn('HTML mail not sent because html is empty.');
      return;
    }

    await this.mailer.sendMail({
      to: to.length ? to : undefined,
      cc: cc.length ? cc : undefined,
      subject,
      html: finalHtml,
    });

    this.logger.log(`HTML mail sent successfully. subject="${subject}"`);
  }
}
