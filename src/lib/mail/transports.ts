import { uuidv7 } from "@/lib/ids";
import { log } from "@/lib/logger";
import type { MailMessage, MailTransport, SendResult } from "./types";

/** Dev/test/stub transport: keeps messages in memory and logs the subject (never the body). */
type OutboxItem = MailMessage & { from: string; id: string; at: Date };
// Kept on globalThis: the bundler may give the mailer and the /api/dev/outbox route separate copies of this module.
const g = globalThis as { __postslotOutbox?: OutboxItem[] };
export const outbox: OutboxItem[] = (g.__postslotOutbox ??= []);

export function consoleTransport(): MailTransport {
  return {
    name: "console",
    async send(msg) {
      const id = uuidv7();
      outbox.push({ ...msg, id, at: new Date() });
      if (outbox.length > 200) outbox.shift();
      log.info("mail_console", { subject: msg.subject, id });
      // Stub mode only (no mail provider yet): MAIL_CONSOLE_PRINT=1 prints the body so magic links can be used from logs.
      if ((process.env.NODE_ENV === "development" || process.env.MAIL_CONSOLE_PRINT === "1") && process.env.NODE_ENV !== "test")
        console.log(`\n--- mail ${id} ---\n${msg.text}\n---\n`);
      return { id, provider: "console", accepted: true };
    },
  };
}

/** Transactional provider adapter (Resend REST over fetch, no SDK). */
export function resendTransport(apiKey: string, fetchFn: typeof fetch = fetch): MailTransport {
  return {
    name: "resend",
    async send(msg): Promise<SendResult> {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from: msg.from, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html,
          reply_to: msg.replyTo, headers: msg.headers,
          tags: msg.tags ? Object.entries(msg.tags).map(([name, value]) => ({ name, value })) : undefined,
        }),
      });
      if (!res.ok) throw new Error(`mail_send_failed_${res.status}`);
      const body = (await res.json().catch(() => ({}))) as { id?: string };
      return { id: body.id ?? uuidv7(), provider: "resend", accepted: true };
    },
  };
}

const GATEWAY_RETRY = new Set([429, 502, 503]);

/**
 * BufferSol mail gateway (POST {url}/v1/send, Bearer key). The gateway forces this app's From, so no `from` is sent,
 * and `record: "metadata"` keeps sign-in links out of its log. One Idempotency-Key covers every attempt.
 */
export function gatewayTransport(
  opts: { url: string; key?: string },
  fetchFn: typeof fetch = fetch,
  attempts = 2,
): MailTransport {
  return {
    name: "gateway",
    async send(msg): Promise<SendResult> {
      // URL set but no key: fail loudly rather than quietly sending through another provider.
      if (!opts.key) throw new Error("mail_gateway_key_missing");
      const idempotencyKey = `ps-${uuidv7()}`;
      const body = JSON.stringify({
        to: msg.to, subject: msg.subject, text: msg.text, html: msg.html, replyTo: msg.replyTo,
        record: "metadata", category: "transactional",
      });
      let status = 0;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          const res = await fetchFn(`${opts.url.replace(/\/+$/, "")}/v1/send`, {
            method: "POST",
            signal: AbortSignal.timeout(10_000),
            headers: { authorization: `Bearer ${opts.key}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
            body,
          });
          if (res.ok) {
            const j = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string };
            return { id: j.messageId ?? j.id ?? uuidv7(), provider: "gateway", accepted: true };
          }
          status = res.status;
          if (!GATEWAY_RETRY.has(res.status)) break;
        } catch (e) {
          status = 0;
          if (attempt === attempts) throw new Error(`mail_gateway_failed_${(e as Error).name}`);
        }
        if (attempt < attempts) await new Promise((r) => setTimeout(r, 300));
      }
      throw new Error(`mail_gateway_failed_${status}`);
    },
  };
}
