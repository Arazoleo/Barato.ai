import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { extrairOferta } from "@/features/extracao/lib/extrairOferta";
import { negociar } from "@/features/negociacao/lib/negociar";
import { getMediaBase64, sendText } from "@/features/whatsapp/lib/evolution";
import { handleMessage, type EvolutionMessageData } from "@/features/whatsapp/lib/handle-message";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/extracao/lib/extrairOferta", () => ({ extrairOferta: vi.fn() }));
vi.mock("@/features/negociacao/lib/negociar", () => ({ negociar: vi.fn() }));
vi.mock("@/features/whatsapp/lib/evolution", () => ({ getMediaBase64: vi.fn(), sendText: vi.fn() }));

const PHONE = "5511987654321@s.whatsapp.net";

/** Supabase falso com cada operação usada por handleMessage substituível por teste. */
function fakeSupabase() {
  const db = {
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    upsert: vi.fn(),
    upsertResult: { data: [{ id: "row-1" }], error: null } as { data: unknown; error: unknown },
    update: vi.fn(),
    eq: vi.fn().mockResolvedValue({ error: null }),
    upload: vi.fn().mockResolvedValue({ error: null }),
    storageBucket: vi.fn(),
  };
  const client = {
    rpc: db.rpc,
    from: () => ({
      upsert: (...args: unknown[]) => {
        db.upsert(...args);
        return { select: async () => db.upsertResult };
      },
      update: (...args: unknown[]) => {
        db.update(...args);
        return { eq: db.eq };
      },
    }),
    storage: {
      from: (bucket: string) => {
        db.storageBucket(bucket);
        return { upload: db.upload };
      },
    },
  };
  vi.mocked(getSupabaseServer).mockReturnValue(client as unknown as ReturnType<typeof getSupabaseServer>);
  return db;
}

function message(overrides: Partial<EvolutionMessageData> = {}): EvolutionMessageData {
  return {
    key: { id: "MSG1", remoteJid: PHONE },
    pushName: "Maria",
    messageType: "conversation",
    message: { conversation: "Olá" },
    ...overrides,
  };
}

const gravado = (db: ReturnType<typeof fakeSupabase>) => db.upsert.mock.calls[0][0];

describe("handleMessage", () => {
  let db: ReturnType<typeof fakeSupabase>;

  beforeEach(() => {
    db = fakeSupabase();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([{ remoteJid: PHONE }, { remoteJid: "123@lid" }, { remoteJid: "123@lid", senderPn: PHONE }])(
    "com a trava, ignora quem está fora da lista: %j",
    async (key) => {
      vi.stubEnv("WHATSAPP_NUMEROS_PERMITIDOS", "21999999999");
      await handleMessage(message({ key: { id: "MSG1", ...key } }));
      expect(getSupabaseServer).not.toHaveBeenCalled();
      expect(extrairOferta).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
    },
  );

  it("com a trava, atende quem está na lista", async () => {
    vi.stubEnv("WHATSAPP_NUMEROS_PERMITIDOS", "(11) 98765-4321");
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid", senderPn: PHONE } }));
    expect(sendText).toHaveBeenCalledOnce();
  });

  it("grava texto ligado ao remetente e responde", async () => {
    db.rpc.mockResolvedValue({ data: [{ supplier_id: "sup-1", restaurant_id: null }], error: null });
    await handleMessage(message());

    expect(db.rpc).toHaveBeenCalledWith("find_whatsapp_sender", { phone: PHONE });
    expect(gravado(db)).toMatchObject({
      message_id: "MSG1",
      remote_jid: PHONE,
      phone_jid: null,
      push_name: "Maria",
      type: "conversation",
      text_content: "Olá",
      media_mime_type: null,
      supplier_id: "sup-1",
      restaurant_id: null,
    });
    expect(db.upsert.mock.calls[0][1]).toEqual({ onConflict: "message_id", ignoreDuplicates: true });
    expect(sendText).toHaveBeenCalledWith(PHONE, "Recebi sua mensagem de texto");
  });

  it("remoteJid @lid usa o telefone de senderPn para achar o remetente", async () => {
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid", senderPn: PHONE } }));
    expect(db.rpc).toHaveBeenCalledWith("find_whatsapp_sender", { phone: PHONE });
    expect(gravado(db).phone_jid).toBe(PHONE);
  });

  it("sem JID de telefone não busca remetente e grava sem vínculo", async () => {
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid" } }));
    expect(db.rpc).not.toHaveBeenCalled();
    expect(gravado(db)).toMatchObject({ supplier_id: null, restaurant_id: null });
  });

  it("falha na busca do remetente não impede a gravação", async () => {
    db.rpc.mockResolvedValue({ data: null, error: { message: "rpc falhou" } });
    await handleMessage(message());
    expect(gravado(db)).toMatchObject({ supplier_id: null, restaurant_id: null });
    expect(sendText).toHaveBeenCalled();
  });

  it("mensagem repetida (upsert sem linha nova) não responde de novo", async () => {
    db.upsertResult = { data: [], error: null };
    await handleMessage(message());
    expect(sendText).not.toHaveBeenCalled();
  });

  it("erro ao gravar é propagado", async () => {
    db.upsertResult = { data: null, error: new Error("insert falhou") };
    await expect(handleMessage(message())).rejects.toThrow("insert falhou");
    expect(sendText).not.toHaveBeenCalled();
  });

  it("áudio: baixa a mídia, sobe com a extensão do mimetype e atualiza a linha", async () => {
    const mimetype = "audio/ogg; codecs=opus";
    vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype });
    await handleMessage(message({ messageType: "audioMessage", message: { audioMessage: { mimetype } } }));

    expect(gravado(db)).toMatchObject({ text_content: null, media_mime_type: mimetype });
    expect(db.storageBucket).toHaveBeenCalledWith("whatsapp-media");
    expect(db.upload).toHaveBeenCalledWith("MSG1.ogg", expect.any(Buffer), { contentType: mimetype, upsert: true });
    expect(db.update).toHaveBeenCalledWith({ media_path: "MSG1.ogg", media_mime_type: mimetype });
    expect(db.eq).toHaveBeenCalledWith("id", "row-1");
    expect(sendText).toHaveBeenCalledWith(PHONE, "Recebi sua mensagem de áudio");
  });

  it("mimetype sem subtipo vira extensão .bin", async () => {
    vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype: "application" });
    await handleMessage(message({ messageType: "documentMessage", message: { documentMessage: {} } }));
    expect(db.upload.mock.calls[0][0]).toBe("MSG1.bin");
  });

  it("legenda de imagem e de documento vira o texto da mensagem", async () => {
    vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype: "image/jpeg" });
    await handleMessage(
      message({ messageType: "imageMessage", message: { imageMessage: { mimetype: "image/jpeg", caption: "Tabela" } } }),
    );
    expect(gravado(db).text_content).toBe("Tabela");

    db.upsert.mockClear();
    await handleMessage(
      message({
        messageType: "documentWithCaptionMessage",
        message: { documentWithCaptionMessage: { message: { documentMessage: { caption: "Cotação" } } } },
      }),
    );
    expect(gravado(db).text_content).toBe("Cotação");
  });

  it("falha na mídia pede para reenviar e não extrai oferta", async () => {
    db.rpc.mockResolvedValue({ data: [{ supplier_id: "sup-1", restaurant_id: null }], error: null });
    vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype: "image/jpeg" });
    db.upload.mockResolvedValue({ error: new Error("upload falhou") });
    await handleMessage(message({ messageType: "imageMessage", message: { imageMessage: {} } }));
    expect(sendText).toHaveBeenCalledExactlyOnceWith(PHONE, "Não consegui abrir o arquivo. Pode enviar de novo?");
    expect(extrairOferta).not.toHaveBeenCalled();
  });

  describe("oferta de fornecedor", () => {
    const recebida = { requestId: "req-1", quoteId: "quote-1", offerId: "offer-1" };

    beforeEach(() => {
      db.rpc.mockResolvedValue({ data: [{ supplier_id: "sup-1", restaurant_id: null }], error: null });
    });

    it("pergunta o que faltou", async () => {
      vi.mocked(extrairOferta).mockResolvedValue({
        tipo: "oferta",
        faltando: ["valor do frete", "data de entrega"],
        recebida,
      });
      await handleMessage(message());
      expect(extrairOferta).toHaveBeenCalledWith({ id: "row-1", supplierId: "sup-1", texto: "Olá", midia: null });
      expect(sendText).toHaveBeenCalledWith(
        PHONE,
        "Recebi sua oferta, obrigado! Para completar, me informe: valor do frete, data de entrega.",
      );
      expect(negociar).not.toHaveBeenCalled();
    });

    it("confirma a oferta completa e negocia", async () => {
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "oferta", faltando: [], recebida });
      await handleMessage(message());
      expect(sendText).toHaveBeenCalledWith(PHONE, "Recebi sua oferta completa, obrigado!");
      expect(negociar).toHaveBeenCalledWith(recebida, PHONE);
    });

    it("recusa recebe só um agradecimento", async () => {
      vi.mocked(extrairOferta).mockResolvedValue({ tipo: "recusa" });
      await handleMessage(message());
      expect(sendText).toHaveBeenCalledExactlyOnceWith(PHONE, "Tudo bem, obrigado pela resposta!");
      expect(negociar).not.toHaveBeenCalled();
    });

    it("erro na extração não impede a resposta", async () => {
      vi.mocked(extrairOferta).mockRejectedValue(new Error("falhou"));
      await handleMessage(message());
      expect(sendText).toHaveBeenCalledWith(PHONE, "Recebi sua mensagem de texto");
    });
  });

  it("restaurante ou número desconhecido não passa pela extração", async () => {
    await handleMessage(message());
    expect(extrairOferta).not.toHaveBeenCalled();
  });

  it("tipo sem rótulo conhecido responde com o nome do tipo", async () => {
    await handleMessage(message({ messageType: "stickerMessage", message: {} }));
    expect(sendText).toHaveBeenCalledWith(PHONE, "Recebi sua mensagem de stickerMessage");
  });
});
