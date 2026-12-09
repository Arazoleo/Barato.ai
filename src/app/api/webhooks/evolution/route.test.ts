import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { after, NextRequest } from "next/server";
import { POST } from "@/app/api/webhooks/evolution/route";
import { handleMessage } from "@/features/whatsapp/lib/handle-message";

vi.mock("@/features/whatsapp/lib/handle-message", () => ({ handleMessage: vi.fn() }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));

const SECRET = "segredo-de-teste";

const mensagem = {
  key: { id: "MSG1", remoteJid: "5511987654321@s.whatsapp.net", fromMe: false },
  messageType: "conversation",
  message: { conversation: "Olá" },
};

function post(body: unknown, secret: string | null = SECRET) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) {
    headers["x-webhook-secret"] = secret;
  }
  return POST(
    new NextRequest("http://localhost/api/webhooks/evolution", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/webhooks/evolution", () => {
  beforeEach(() => {
    vi.stubEnv("EVOLUTION_WEBHOOK_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it.each([
    ["sem header", null],
    ["secret errado, mesmo tamanho", "x".repeat(SECRET.length)],
    ["secret de outro tamanho", "curto"],
  ])("%s → 401", async (_caso, secret) => {
    const res = await post({ event: "messages.upsert", data: mensagem }, secret);
    expect(res.status).toBe(401);
    expect(after).not.toHaveBeenCalled();
  });

  it("recusa tudo quando o secret não está configurado no servidor", async () => {
    vi.stubEnv("EVOLUTION_WEBHOOK_SECRET", "");
    expect((await post({ event: "messages.upsert", data: mensagem }, "")).status).toBe(401);
  });

  it.each([
    ["evento diferente", { event: "connection.update", data: mensagem }],
    ["sem data.key", { event: "messages.upsert", data: {} }],
    ["mensagem própria (fromMe)", { event: "messages.upsert", data: { ...mensagem, key: { ...mensagem.key, fromMe: true } } }],
    ["grupo", { event: "messages.upsert", data: { ...mensagem, key: { ...mensagem.key, remoteJid: "123@g.us" } } }],
    ["status", { event: "messages.upsert", data: { ...mensagem, key: { ...mensagem.key, remoteJid: "status@broadcast" } } }],
  ])("ignora %s → 200 sem processar", async (_caso, body) => {
    const res = await post(body);
    expect(res.status).toBe(200);
    expect(after).not.toHaveBeenCalled();
  });

  it.each(["messages.upsert", "MESSAGES_UPSERT"])("evento %s → 200 e processa depois da resposta", async (event) => {
    const res = await post({ event, data: mensagem });
    expect(res.status).toBe(200);
    expect(after).toHaveBeenCalledTimes(1);

    const tarefa = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await tarefa();
    expect(handleMessage).toHaveBeenCalledWith(mensagem);
  });

  it("falha no processamento é registrada, sem propagar", async () => {
    vi.mocked(handleMessage).mockRejectedValue(new Error("falhou"));
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    await post({ event: "messages.upsert", data: mensagem });

    const tarefa = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await expect(tarefa()).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalled();
  });
});
