const Imap = require('imap');
const { simpleParser } = require('mailparser');

/**
 * Email service that connects to an IMAP mailbox and fetches new messages.
 * Requires IMAP configuration via environment variables.
 */
class EmailService {
  constructor(config) {
    this.config = {
      user: config.IMAP_USER,
      password: config.IMAP_PASSWORD,
      host: config.IMAP_HOST,
      port: parseInt(config.IMAP_PORT || '993'),
      tls: config.IMAP_TLS !== 'false',
      tlsOptions: { rejectUnauthorized: false },
      authTimeout: 10000,
      connTimeout: 10000,
    };
    this.mailbox = config.IMAP_MAILBOX || 'INBOX';
    this.enabled = !!(config.IMAP_USER && config.IMAP_PASSWORD && config.IMAP_HOST);
  }

  isEnabled() {
    return this.enabled;
  }

  /**
   * Fetch all unseen messages from the configured mailbox.
   * Returns array of { uid, from, subject, date, attachments }
   */
  fetchNewMessages() {
    return new Promise((resolve, reject) => {
      if (!this.enabled) {
        return resolve([]);
      }

      const imap = new Imap(this.config);
      const messages = [];

      imap.once('ready', () => {
        imap.openBox(this.mailbox, false, (err, box) => {
          if (err) { imap.end(); return reject(err); }

          imap.search(['UNSEEN'], (err, uids) => {
            if (err) { imap.end(); return reject(err); }
            if (!uids || uids.length === 0) {
              imap.end();
              return resolve([]);
            }

            const fetch = imap.fetch(uids, {
              bodies: '',
              struct: true,
              markSeen: true
            });

            let pending = uids.length;

            fetch.on('message', (msg, seqno) => {
              let uid = null;
              const chunks = [];

              msg.on('attributes', (attrs) => {
                uid = attrs.uid;
              });

              msg.on('body', (stream) => {
                stream.on('data', (chunk) => chunks.push(chunk));
              });

              msg.once('end', async () => {
                try {
                  const buffer = Buffer.concat(chunks);
                  const parsed = await simpleParser(buffer);

                  const attachments = (parsed.attachments || [])
                    .filter(att => att.size > 0)
                    .map(att => ({
                      filename: att.filename || 'unnamed',
                      contentType: att.contentType,
                      size: att.size,
                      content: att.content // Buffer
                    }));

                  messages.push({
                    uid: String(uid),
                    from: parsed.from ? parsed.from.text : '',
                    subject: parsed.subject || '(no subject)',
                    date: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
                    text: parsed.text || '',
                    attachments
                  });
                } catch (parseErr) {
                  console.error('Failed to parse message:', parseErr.message);
                }

                pending--;
                if (pending === 0) {
                  imap.end();
                }
              });
            });

            fetch.once('error', (err) => {
              console.error('Fetch error:', err);
              imap.end();
            });

            fetch.once('end', () => {
              // Wait for all message processing to complete
              const check = setInterval(() => {
                if (pending === 0) {
                  clearInterval(check);
                  resolve(messages);
                }
              }, 100);
              // Timeout after 30s
              setTimeout(() => {
                clearInterval(check);
                resolve(messages);
              }, 30000);
            });
          });
        });
      });

      imap.once('error', (err) => {
        console.error('IMAP connection error:', err.message);
        reject(err);
      });

      imap.connect();
    });
  }
}

module.exports = EmailService;
