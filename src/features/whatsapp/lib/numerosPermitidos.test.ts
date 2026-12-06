import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendText } from "@/features/whatsapp/lib/evolution";
import { numeroPermitido } from "@/features/whatsapp/lib/numerosPermitidos";

const permitir = (lista: string) => vi.stubEnv("WHATSAPP_NUMEROS_PERMITIDOS", lista);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("numeroPermitido", () => {
  it.each(["", "  "])("sem lista (%j), libera todos", (lista) => {
    permitir(lista);
    expect(numeroPermitido("5521999999999")).toBe(true);
    expect(numeroPermitido(null)).toBe(true);
  });

  it.each([
    "5511987654321",
    "5511987654321@s.whatsapp.net",
    "551187654321@s.whatsapp.net",
    "5511987654321:12@s.whatsapp.net",
    "5521912345678",
  ])("libera %s", (numero) => {
    permitir("(11) 98765-4321, +55 21 91234-5678");
    expect(numeroPermitido(numero)).toBe(true);
  });

  it.each([
    "5511987654322@s.whatsapp.net",
    "5521987654321@s.whatsapp.net",
    "11987654321@s.whatsapp.net",
    "5511987654321@lid",
    "5511987654321@g.us",
    "",
    null,
  ])("bloqueia %s", (numero) => {
    permitir("(11) 98765-4321");
    expect(numeroPermitido(numero)).toBe(false);
  });

  it.each(["COLOQUE_O_NUMERO_AQUI", ",", "987654321"])("lista inválida (%s) bloqueia todos", (lista) => {
    permitir(lista);
    expect(numeroPermitido("5511987654321")).toBe(false);
    expect(numeroPermitido("")).toBe(false);
  });
});

describe("sendText com a trava", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    permitir("11987654321");
  });

  it("não chama a Evolution para outro número", async () => {
    await expect(sendText("5521999999999", "oi")).rejects.toThrow("WHATSAPP_NUMEROS_PERMITIDOS");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["5511987654321", "123@lid"])("envia para %s", async (numero) => {
    await sendText(numero, "oi");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
