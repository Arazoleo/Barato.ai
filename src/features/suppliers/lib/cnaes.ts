import type { z } from "zod";
import type { categoriaSchema } from "@/features/onboarding/lib/onboardingSchema";

const ALIMENTOS_EM_GERAL = ["4639701", "4639702", "4691500"];

/** Comércio atacadista de cada categoria, na CNAE 2.3 do IBGE. */
export const CNAES: Record<z.infer<typeof categoriaSchema>, string[]> = {
  hortifruti: ["4633801"],
  carnes_aves: ["4634601", "4634602", "4634699"],
  peixes_frutos_mar: ["4634603"],
  laticinios: ["4631100"],
  bebidas: ["4635401", "4635402", "4635403", "4635499"],
  graos_cereais: ["4632001", "4632002", "4632003"],
  embalagens: ["4686902"],
  congelados: ALIMENTOS_EM_GERAL,
  mercearia: ALIMENTOS_EM_GERAL,
  outros: ALIMENTOS_EM_GERAL,
};

/** Restaurantes, bares com comida, lanchonetes e serviço de alimentação (CNAE 5611-2). */
export const CNAES_RESTAURANTES = ["5611201", "5611203", "5611204", "5611205"];
