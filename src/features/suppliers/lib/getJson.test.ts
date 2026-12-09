import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getJson } from "@/features/suppliers/lib/getJson";

const fetchMock = vi.fn();
const demora = () => Promise.reject(Object.assign(new Error("demorou"), { name: "TimeoutError" }));
const status = (codigo: number) => async () => new Response("{}", { status: codigo });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function chamar() {
  const resultado = getJson("https://exemplo.com/dados").catch((error: Error) => error.message);
  await vi.runAllTimersAsync();
  return resultado;
}

it("tenta de novo depois de demora e de 429", async () => {
  fetchMock.mockImplementationOnce(demora).mockImplementationOnce(status(429)).mockImplementationOnce(status(200));
  expect(await chamar()).toEqual({});
});

it.each([
  ["429 sempre", status(429), "exemplo.com respondeu 429", 3],
  ["demora sempre", demora, "exemplo.com não respondeu a tempo", 3],
  ["erro 500", status(500), "exemplo.com respondeu 500", 1],
  ["sem rede", () => Promise.reject(new Error("sem rede")), "sem rede", 1],
])("desiste com %s", async (_caso, resposta, mensagem, vezes) => {
  fetchMock.mockImplementation(resposta);
  expect(await chamar()).toBe(mensagem);
  expect(fetchMock).toHaveBeenCalledTimes(vezes);
});
