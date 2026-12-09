const TAXA = 16_000;

/** WAV mono de 16 bits. */
export function codificarWav(amostras: Float32Array, taxa: number): ArrayBuffer {
  const bytes = amostras.length * 2;
  const wav = new DataView(new ArrayBuffer(44 + bytes));
  const texto = (posicao: number, valor: string) =>
    [...valor].forEach((letra, i) => wav.setUint8(posicao + i, letra.charCodeAt(0)));

  texto(0, "RIFF");
  wav.setUint32(4, 36 + bytes, true);
  texto(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // PCM
  wav.setUint16(22, 1, true); // mono
  wav.setUint32(24, taxa, true);
  wav.setUint32(28, taxa * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  texto(36, "data");
  wav.setUint32(40, bytes, true);
  amostras.forEach((amostra, i) => {
    wav.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, amostra)) * 0x7fff), true);
  });
  return wav.buffer as ArrayBuffer;
}

/** O navegador grava em formatos que o Gemini nem sempre aceita, como WebM. */
export async function paraWav(audio: Blob): Promise<File> {
  // O contexto offline já converte para a taxa pedida ao decodificar.
  const decodificado = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(await audio.arrayBuffer());
  const contexto = new OfflineAudioContext(1, decodificado.length, TAXA);
  const fonte = contexto.createBufferSource();
  fonte.buffer = decodificado;
  fonte.connect(contexto.destination);
  fonte.start();
  const mono = await contexto.startRendering();
  return new File([codificarWav(mono.getChannelData(0), TAXA)], "audio.wav", { type: "audio/wav" });
}
