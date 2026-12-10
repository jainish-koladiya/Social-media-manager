export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Implemented in integrations/email. Business modules depend on this port only. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
