import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseServer } from "@/lib/supabase/server";
import { conversar } from "@/features/conversation/lib/conversar";
import { getMediaBase64, sendText } from "@/features/whatsapp/lib/evolution";
import { handleMessage, type EvolutionMessageData } from "@/features/whatsapp/lib/handle-message";

vi.mock("@/lib/supabase/server", () => ({ getSupabaseServer: vi.fn() }));
vi.mock("@/features/conversation/lib/conversar", () => ({ conversar: vi.fn() }));
vi.mock("@/features/whatsapp/lib/evolution", () => ({ getMediaBase64: vi.fn(), sendText: vi.fn() }));

const PHONE = "5511987654321@s.whatsapp.net";

/** Supabase falso com cada operação usada por handleMessage substituível por teste. */
function fakeSupabase() {
  const db = {
    rpc: vi.fn().mockResolvedValue({ data: [{ supplier_id: "sup-1", restaurant_id: null }], error: null }),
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
      expect(conversar).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
    },
  );

  it("com a trava, atende quem está na lista", async () => {
    vi.stubEnv("WHATSAPP_NUMEROS_PERMITIDOS", "(11) 98765-4321");
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid", senderPn: PHONE } }));
    expect(conversar).toHaveBeenCalledOnce();
  });

  it.each([
    ["restaurante", [{ supplier_id: null, restaurant_id: "rest-1" }]],
    ["número sem cadastro ou em mais de um", []],
  ])("%s: não grava nem responde", async (_caso, data) => {
    db.rpc.mockResolvedValue({ data, error: null });
    await handleMessage(message());
    await handleMessage(message({ messageType: "imageMessage", message: { imageMessage: {} } }));
    expect(db.upsert).not.toHaveBeenCalled();
    expect(getMediaBase64).not.toHaveBeenCalled();
    expect(conversar).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
  });

  it("grava o texto ligado ao fornecedor", async () => {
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
    });
    expect(db.upsert.mock.calls[0][1]).toEqual({ onConflict: "message_id", ignoreDuplicates: true });
  });

  it("remoteJid @lid usa o telefone de senderPn para achar o remetente", async () => {
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid", senderPn: PHONE } }));
    expect(db.rpc).toHaveBeenCalledWith("find_whatsapp_sender", { phone: PHONE });
    expect(gravado(db).phone_jid).toBe(PHONE);
  });

  it("sem JID de telefone não busca nem grava", async () => {
    await handleMessage(message({ key: { id: "MSG1", remoteJid: "123@lid" } }));
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("falha na busca do remetente é propagada, sem gravar nem responder", async () => {
    db.rpc.mockResolvedValue({ data: null, error: new Error("rpc falhou") });
    await expect(handleMessage(message())).rejects.toThrow("rpc falhou");
    expect(db.upsert).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
  });

  it("mensagem repetida (upsert sem linha nova) não responde de novo", async () => {
    db.upsertResult = { data: [], error: null };
    await handleMessage(message());
    expect(conversar).not.toHaveBeenCalled();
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
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ media_path: "MSG1.ogg", media_mime_type: mimetype }));
    expect(db.eq).toHaveBeenCalledWith("id", "row-1");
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

  it("falha na mídia pede para reenviar e não entra na conversa", async () => {
    vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype: "image/jpeg" });
    db.upload.mockResolvedValue({ error: new Error("upload falhou") });
    await handleMessage(message({ messageType: "imageMessage", message: { imageMessage: {} } }));
    expect(sendText).toHaveBeenCalledExactlyOnceWith(PHONE, "Não consegui abrir o arquivo. Pode enviar de novo?");
    expect(conversar).not.toHaveBeenCalled();
  });

  describe("fornecedor", () => {
    const pendente = { atendimento: "pendente", atendimento_em: expect.any(String) };

    it("texto entra na conversa, sem resposta imediata", async () => {
      await handleMessage(message());
      expect(gravado(db)).toMatchObject(pendente);
      expect(conversar).toHaveBeenCalledExactlyOnceWith({ supplierId: "sup-1", messageId: "row-1", destino: PHONE });
      expect(sendText).not.toHaveBeenCalled();
    });

    it("mídia só entra na conversa depois de salva", async () => {
      vi.mocked(getMediaBase64).mockResolvedValue({ buffer: Buffer.from("x"), mimetype: "image/jpeg" });
      await handleMessage(message({ messageType: "imageMessage", message: { imageMessage: { caption: "Tabela" } } }));
      expect(gravado(db)).not.toHaveProperty("atendimento");
      expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ media_path: "MSG1.jpeg", ...pendente }));
      expect(conversar).toHaveBeenCalledOnce();
    });

    it.each(["stickerMessage", "reactionMessage"])("%s é ignorada", async (messageType) => {
      await handleMessage(message({ messageType, message: {} }));
      expect(conversar).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
    });

    it("vídeo recebe o aviso dos formatos aceitos", async () => {
      await handleMessage(message({ messageType: "videoMessage", message: {} }));
      expect(sendText).toHaveBeenCalledExactlyOnceWith(PHONE, expect.stringContaining("texto, áudio, foto ou PDF"));
    });
  });
});
