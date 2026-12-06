import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getMediaBase64, sendText } from "@/features/whatsapp/lib/evolution";

const fetchMock = vi.fn();

const respond = (status: number, body: string) => fetchMock.mockResolvedValueOnce(new Response(body, { status }));

const PHONE = "5511987654321@s.whatsapp.net";

describe("cliente da Evolution API", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("EVOLUTION_API_URL", "https://evolution.test");
    vi.stubEnv("EVOLUTION_INSTANCE", "barato");
    vi.stubEnv("EVOLUTION_API_KEY", "chave-teste");
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sendText faz POST na instância com a apikey e o corpo da mensagem", async () => {
    respond(201, JSON.stringify({ key: { id: "OUT1" } }));

    expect(await sendText(PHONE, "Olá")).toEqual({ key: { id: "OUT1" } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://evolution.test/message/sendText/barato");
    expect(init).toMatchObject({
      method: "POST",
      headers: { apikey: "chave-teste", "Content-Type": "application/json" },
      body: JSON.stringify({ number: PHONE, text: "Olá" }),
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("getMediaBase64 pede a mídia pelo id e devolve Buffer e mimetype", async () => {
    respond(200, JSON.stringify({ base64: Buffer.from("conteúdo").toString("base64"), mimetype: "image/jpeg" }));

    const media = await getMediaBase64("MSG1");
    expect(media.mimetype).toBe("image/jpeg");
    expect(media.buffer.toString()).toBe("conteúdo");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://evolution.test/chat/getBase64FromMediaMessage/barato");
    expect(JSON.parse(init.body)).toEqual({ message: { key: { id: "MSG1" } }, convertToMp4: false });
  });

  it("resposta de erro → lança com status e texto da Evolution", async () => {
    respond(401, "Unauthorized");
    await expect(sendText(PHONE, "Olá")).rejects.toThrow("Evolution API error 401: Unauthorized");
  });

  it("sem variáveis de ambiente, chama uma URL com 'undefined' (comportamento atual, TD-25)", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("EVOLUTION_API_URL", undefined);
    vi.stubEnv("EVOLUTION_INSTANCE", undefined);
    respond(200, "{}");

    await sendText(PHONE, "Olá");
    expect(fetchMock.mock.calls[0][0]).toBe("undefined/message/sendText/undefined");
  });
});
