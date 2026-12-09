import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/email/[email]/route";
import { emailJaCadastrado } from "@/features/onboarding/lib/cnpj/service";

vi.mock("@/features/onboarding/lib/cnpj/service", () => ({ emailJaCadastrado: vi.fn() }));

const get = (email: string) =>
  GET(new Request(`http://localhost/api/email/${encodeURIComponent(email)}`), {
    params: Promise.resolve({ email: encodeURIComponent(email) }),
  });

describe("GET /api/email/[email]", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("e-mail livre → 200 { disponivel: true }", async () => {
    vi.mocked(emailJaCadastrado).mockResolvedValue(false);
    const res = await get("novo@exemplo.com");

    expect(emailJaCadastrado).toHaveBeenCalledWith("novo@exemplo.com");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ disponivel: true });
  });

  it("e-mail em uso → 409 com a mensagem", async () => {
    vi.mocked(emailJaCadastrado).mockResolvedValue(true);
    const res = await get("usado@exemplo.com");

    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("já está cadastrado");
  });

  it("falha ao consultar → 502", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(emailJaCadastrado).mockRejectedValue(new Error("db fora do ar"));
    const res = await get("erro@exemplo.com");

    expect(res.status).toBe(502);
  });
});
