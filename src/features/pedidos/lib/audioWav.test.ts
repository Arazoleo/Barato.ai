import { expect, it } from "vitest";
import { codificarWav } from "@/features/pedidos/lib/audioWav";

it("gera um WAV mono de 16 bits e limita o volume", () => {
  const wav = new DataView(codificarWav(new Float32Array([0, 1, -2]), 16_000));
  const texto = (inicio: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => wav.getUint8(inicio + i)));
  expect([texto(0), texto(8), texto(12), texto(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
  expect([wav.getUint16(22, true), wav.getUint32(24, true), wav.getUint32(40, true)]).toEqual([1, 16_000, 6]);
  expect([44, 46, 48].map((i) => wav.getInt16(i, true))).toEqual([0, 32_767, -32_767]);
});
