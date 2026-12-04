import type { Answers } from "@/features/onboarding/types";

/** Endereço como vem da BrasilAPI e é confirmado no card do CNPJ. */
const endereco = {
  razaoSocial: "Boa Safra Comercio de Alimentos LTDA",
  logradouro: "Rua das Flores",
  numero: "100",
  complemento: "",
  bairro: "Centro",
  municipio: "São Paulo",
  uf: "SP",
};

/** Onboarding de fornecedor completo e válido. */
export const fornecedorAnswers: Answers = {
  tipoConta: "fornecedor",
  nomeFantasia: "Hortifruti Boa Safra",
  cnpj: "12.345.678/0001-90",
  ...endereco,
  nomeResponsavel: "Maria Souza",
  telefone: "(11) 98765-4321",
  email: "comercial@boasafra.com.br",
  categorias: ["hortifruti", "laticinios"],
  produtos: "Tomate, Alface, Queijo",
  pedidoMinimo: "200",
  formasPagamento: ["pix", "boleto"],
  regioesAtende: ["SP", "RJ"],
  tipoEntrega: "propria",
  diasEntrega: ["seg", "qua"],
  canais: ["whatsapp"],
};

/** Onboarding de restaurante completo e válido, sem restrição para caminhões. */
export const restauranteAnswers: Answers = {
  tipoConta: "restaurante",
  nomeFantasia: "Cantina da Vila",
  cnpj: "98.765.432/0001-10",
  ...endereco,
  razaoSocial: "Cantina da Vila LTDA",
  nomeResponsavel: "João Lima",
  telefone: "(11) 3456-7890",
  email: "compras@cantinadavila.com.br",
  tipoEstabelecimento: "a_la_carte",
  diasRecebimento: ["ter", "sex"],
  horarioInicio: "08:00",
  horarioFim: "14:00",
  restricaoCaminhoes: "nao",
  receberOfertas: "sim",
  canais: ["email"],
};
