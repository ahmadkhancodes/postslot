import { describe, expect, it, vi } from "vitest";
import { gatewayTransport } from "@/lib/mail/transports";
import { transportFromEnv } from "@/lib/mail";

type Call = [string, RequestInit & { headers: Record<string, string> }];
const asFetch = (f: unknown) => f as typeof fetch;
const calls = (f: ReturnType<typeof vi.fn>) => f.mock.calls as unknown as Call[];
const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const msg = { to: "a@example.com", subject: "Sign in", text: "t", html: "<p>h</p>", from: "Postslot <x@y.test>" };

describe("mail gateway transport", () => {
  it("posts to /v1/send with bearer, metadata record, transactional category and no from", async () => {
    const f = vi.fn().mockResolvedValue(res(200, { ok: true, id: "i1", messageId: "m1" }));
    const r = await gatewayTransport({ url: "https://gw.example/", key: "k_test" }, asFetch(f)).send(msg);
    expect(r).toMatchObject({ id: "m1", provider: "gateway", accepted: true });
    const [url, init] = calls(f)[0]!;
    expect(url).toBe("https://gw.example/v1/send");
    expect(init.headers.authorization).toBe("Bearer k_test");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ to: "a@example.com", record: "metadata", category: "transactional" });
    expect(body.from).toBeUndefined();
  });

  it("retries 503 with the same idempotency key, then succeeds", async () => {
    const f = vi.fn().mockResolvedValueOnce(res(503, {})).mockResolvedValueOnce(res(200, { id: "i" }));
    await gatewayTransport({ url: "https://gw.example", key: "k" }, asFetch(f)).send(msg);
    expect(calls(f)[0]![1].headers["idempotency-key"]).toBe(calls(f)[1]![1].headers["idempotency-key"]);
  });

  it("does not retry 401 and reports the status", async () => {
    const f = vi.fn().mockResolvedValue(res(401, {}));
    await expect(gatewayTransport({ url: "https://gw.example", key: "k" }, asFetch(f)).send(msg)).rejects.toThrow("mail_gateway_failed_401");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("fails clearly when the URL is set but the key is missing, with no fetch", async () => {
    const f = vi.fn();
    await expect(gatewayTransport({ url: "https://gw.example" }, asFetch(f)).send(msg)).rejects.toThrow("mail_gateway_key_missing");
    expect(f).not.toHaveBeenCalled();
  });

  it("transportFromEnv prefers the gateway only when MAIL_GATEWAY_URL is set", () => {
    expect(transportFromEnv().name).not.toBe("gateway");
    process.env.MAIL_GATEWAY_URL = "https://gw.example";
    try { expect(transportFromEnv().name).toBe("gateway"); } finally { delete process.env.MAIL_GATEWAY_URL; }
  });
});
