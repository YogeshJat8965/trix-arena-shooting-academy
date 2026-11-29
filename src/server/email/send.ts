import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../env";

export type Email = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: string; contentType: string }[];
};

/**
 * Resend's REST API when RESEND_API_KEY is set. Locally without it, each email is
 * written to .data/outbox/ as an .html file (open it in a browser to see it).
 */
export async function sendEmail(mail: Email): Promise<void> {
  const { resend, local, demo } = env();
  const to = Array.isArray(mail.to) ? mail.to : [mail.to];

  if (resend) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${resend.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: resend.from,
        to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        reply_to: mail.replyTo,
        attachments: mail.attachments?.map((a) => ({
          filename: a.filename,
          content: Buffer.from(a.content).toString("base64"),
          content_type: a.contentType,
        })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`);
    return;
  }

  if (!local || demo) {
    console.warn(`[email] RESEND_API_KEY not set; not sent: "${mail.subject}" → ${to.join(", ")}`);
    return;
  }

  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  const slug = `${new Date().toISOString().replace(/[:.]/g, "-")}-${to[0].replace(/[^a-z0-9]+/gi, "_")}`;
  const meta = `<!-- To: ${to.join(", ")} | Subject: ${mail.subject} -->\n`;
  await writeFile(path.join(dir, `${slug}.html`), meta + mail.html);
  for (const a of mail.attachments ?? []) await writeFile(path.join(dir, `${slug}-${a.filename}`), a.content);
  console.log(`[email] outbox: "${mail.subject}" → ${to.join(", ")} (.data/outbox/${slug}.html)`);
}
