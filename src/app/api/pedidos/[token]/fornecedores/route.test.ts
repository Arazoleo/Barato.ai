import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/pedidos/[token]/fornecedores/route";
import { buscarNaReceita } from "@/features/fornecedores/lib/buscarNaReceita";

const banco = vi.hoisted(() => ({ cadastrados: [] as { cnpj: string }[], status: "aberto" }));

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/features/fornecedores/lib/buscarNaReceita", () => ({ buscarNaReceita: vi.fn() }));
vi.mock("@/features/pedidos/lib/buscarPedido", () => ({
  buscarResumoDoPedido: async () => ({ id: "p1", status: banco.status, approved_offer_id: null }),
}));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServer: () => ({
    from: (tabela: string) => ({
      select: () =>
        tabela === "suppliers"
          ? { in: async () => ({ data: banco.cadastrados, error: null }) }
          : {
              eq: () => ({
                single: async () => ({
                  data: { categoria: "hortifruti", restaurants: { municipio: "Campinas", uf: "SP" } },
                  error: null,
                }),
              }),
            },
    }),
  }),
}));

const fornecedor = (n: number) => ({
  cnpj: String(n).padStart(14, "0"),
  nome: `Atacado ${n}`,
  bairro: "",
  telefone: "1133334444",
  celular: false,
});
const chamar = () => POST(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ token: "t" }) });

beforeEach(() => {
  banco.cadastrados = [];
  banco.status = "aberto";
  vi.mocked(buscarNaReceita).mockReset().mockResolvedValue(Array.from({ length: 30 }, (_, i) => fornecedor(i + 1)));
});

it("mostra até 20 e tira os já cadastrados, com ou sem máscara", async () => {
  banco.cadastrados = [{ cnpj: "00.000.000/0000-01" }, { cnpj: "00000000000002" }];
  const { fornecedores, municipio } = await (await chamar()).json();
  expect(buscarNaReceita).toHaveBeenCalledWith("Campinas", "SP", "hortifruti");
  expect(municipio).toBe("Campinas");
  expect(fornecedores).toHaveLength(20);
  expect(fornecedores[0].nome).toBe("Atacado 3");
});

it("pedido encerrado: 404, sem buscar", async () => {
  banco.status = "encerrado";
  expect((await chamar()).status).toBe(404);
  expect(buscarNaReceita).not.toHaveBeenCalled();
});

it("fonte fora do ar: 500", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(buscarNaReceita).mockRejectedValue(new Error("fora"));
  expect((await chamar()).status).toBe(500);
});
