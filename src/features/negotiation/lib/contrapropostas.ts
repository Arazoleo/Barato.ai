interface Enviavel {
  enviada_em: string | null;
  respondida_em: string | null;
}

/** A contraproposta que vale: a última enviada substitui as anteriores. */
export function ultimaEnviada<T extends Enviavel>(contrapropostas: T[]): T | undefined {
  return contrapropostas
    .filter((c) => c.enviada_em)
    .toSorted((a, b) => Date.parse(b.enviada_em!) - Date.parse(a.enviada_em!))[0];
}

/** O fornecedor ainda não respondeu à última contraproposta. */
export function aguardandoResposta(contrapropostas: Enviavel[]): boolean {
  const ultima = ultimaEnviada(contrapropostas);
  return ultima !== undefined && !ultima.respondida_em;
}
