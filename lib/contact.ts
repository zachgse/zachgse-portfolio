import "server-only";

type Message = { name: string; email: string; message: string };

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const hits = new Map<string, number[]>();

/**
 * Best-effort per-IP limit (3 messages / 10 min). In-memory, so each serverless instance
 * counts separately; it stops casual spam, not a determined attacker.
 */
export const isRateLimited = (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) {
        hits.set(key, recent);
        return true;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 1000) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    return false;
};

/** Sends the visitor's message to the owner's Telegram chat. Plain text (no parse mode), so nothing is interpreted. */
export const sendTelegramMessage = async ({ name, email, message }: Message): Promise<boolean> => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return false;

    const text = `New portfolio message\n\nFrom: ${name}\nEmail: ${email}\n\n${message}`;
    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
            signal: AbortSignal.timeout(10_000),
            cache: "no-store",
        });
        return res.ok;
    } catch {
        return false;
    }
};
