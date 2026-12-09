import { expect, it } from "vitest";
import { destinoSeguro, linkDeEntrada } from "@/features/account/lib/destino";

it.each(["/orders/abc", "/orders/new?repetir=1", "/"])("aceita %s", (volta) => {
  expect(destinoSeguro(volta)).toBe(volta);
});

it.each(["//golpe.com", "/\\golpe.com", "/\t/golpe.com", "/a\\b", "https://golpe.com", "javascript:alert(1)", "", undefined, ["/a"]])(
  "recusa %j",
  (volta) => {
    expect(destinoSeguro(volta)).toBe("/dashboard");
  },
);

it("monta o link de entrada", () => {
  expect(linkDeEntrada("/orders/new?repetir=1")).toBe("/login?volta=%2Forders%2Fnew%3Frepetir%3D1");
});
