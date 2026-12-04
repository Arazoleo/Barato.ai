import {
  Banknote,
  Beef,
  Building2,
  CakeSlice,
  Coffee,
  CreditCard,
  Fish,
  Hotel,
  Leaf,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Package,
  Pizza,
  QrCode,
  Sandwich,
  Snowflake,
  Store,
  Truck,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import type { Answers, Question, StepDefinition } from "@/features/onboarding/types";

/**
 * Fonte única de verdade do fluxo de credenciamento.
 * A ordem neste array é a ordem em que as perguntas são feitas.
 * Perguntas com `when` só aparecem conforme o tipo de conta e respostas anteriores.
 */
export const onboardingSteps: StepDefinition[] = [
  { id: "conta", label: "Tipo de conta" },
  { id: "empresa", label: "Dados" },
  { id: "operacao", label: "Operação" },
  { id: "revisao", label: "Revisão" },
];

export const REVIEW_STEP_ID = "revisao";

function ehFornecedor(answers: Answers): boolean {
  return answers.tipoConta === "fornecedor";
}

function ehRestaurante(answers: Answers): boolean {
  return answers.tipoConta === "restaurante";
}

function termoNegocio(answers: Answers): string {
  return ehFornecedor(answers) ? "fornecedor" : "restaurante";
}

const weekDays = [
  { value: "seg", label: "Seg" },
  { value: "ter", label: "Ter" },
  { value: "qua", label: "Qua" },
  { value: "qui", label: "Qui" },
  { value: "sex", label: "Sex" },
  { value: "sab", label: "Sáb" },
  { value: "dom", label: "Dom" },
];

const simNao = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

/**
 * As 27 UFs agrupadas por região (apenas para organização visual).
 * O valor gravado continua sendo a sigla da UF.
 */
const ufsPorRegiao: { regiao: string; ufs: string[] }[] = [
  { regiao: "Norte", ufs: ["AC", "AP", "AM", "PA", "RO", "RR", "TO"] },
  { regiao: "Nordeste", ufs: ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"] },
  { regiao: "Centro-Oeste", ufs: ["DF", "GO", "MT", "MS"] },
  { regiao: "Sudeste", ufs: ["ES", "MG", "RJ", "SP"] },
  { regiao: "Sul", ufs: ["PR", "RS", "SC"] },
];

const ufOptions = ufsPorRegiao.flatMap(({ regiao, ufs }) =>
  ufs.map((uf) => ({ value: uf, label: uf, group: regiao })),
);

export const onboardingQuestions: Question[] = [
  // ───────────────────────── Tipo de conta ─────────────────────────
  {
    id: "tipoConta",
    stepId: "conta",
    type: "single",
    prompt:
      "Olá! Sou o assistente do Grupo Barato.ai 👋 Para começar, você está cadastrando um restaurante ou um fornecedor?",
    reviewLabel: "Tipo de conta",
    options: [
      { value: "restaurante", label: "Sou um restaurante", icon: Store },
      { value: "fornecedor", label: "Sou um fornecedor", icon: Truck },
    ],
  },

  // ───────────────────────── Dados da empresa ─────────────────────────
  {
    id: "nomeFantasia",
    stepId: "empresa",
    type: "input",
    format: "textoCurto",
    prompt: (a) =>
      ehFornecedor(a)
        ? "Perfeito! Qual é o nome da empresa (fornecedor)?"
        : "Perfeito! Qual é o nome do restaurante?",
    placeholder: "Ex: Cantina da Vila",
    reviewLabel: "Nome",
  },
  {
    id: "cnpj",
    stepId: "empresa",
    type: "input",
    format: "cnpj",
    prompt: "Qual é o CNPJ?",
    helper: "Confira os dados preenchidos e ajuste se necessário.",
    placeholder: "00.000.000/0000-00",
    reviewLabel: "CNPJ",
  },
  // Razão social e endereço (logradouro, número, complemento, bairro, município, UF)
  // vêm da BrasilAPI pelo CNPJ e são confirmados/editados no card, não como perguntas do chat.
  {
    id: "nomeResponsavel",
    stepId: "empresa",
    type: "input",
    format: "text",
    prompt: (a) =>
      ehFornecedor(a)
        ? "Qual é o nome do responsável pelo cadastro?"
        : "Quem é o responsável pelas compras?",
    placeholder: "Nome completo",
    reviewLabel: "Responsável",
  },
  {
    id: "telefone",
    stepId: "empresa",
    type: "input",
    format: "phone",
    prompt: "Qual é o telefone/WhatsApp comercial?",
    placeholder: "(11) 90000-0000",
    reviewLabel: "Telefone / WhatsApp",
  },
  {
    id: "email",
    stepId: "empresa",
    type: "input",
    format: "email",
    prompt: "Qual é o e-mail comercial?",
    placeholder: "comercial@empresa.com.br",
    reviewLabel: "E-mail",
  },

  // Tipo de estabelecimento (somente restaurante)
  {
    id: "tipoEstabelecimento",
    stepId: "empresa",
    type: "single",
    prompt: "Qual é o tipo de estabelecimento?",
    reviewLabel: "Tipo de estabelecimento",
    when: ehRestaurante,
    options: [
      { value: "a_la_carte", label: "Restaurante à la carte", icon: UtensilsCrossed },
      { value: "self_service", label: "Self-service", icon: UtensilsCrossed },
      { value: "pizzaria", label: "Pizzaria", icon: Pizza },
      { value: "hamburgueria", label: "Hamburgueria", icon: Sandwich },
      { value: "bar", label: "Bar", icon: Wine },
      { value: "cafeteria", label: "Cafeteria", icon: Coffee },
      { value: "padaria", label: "Padaria", icon: CakeSlice },
      { value: "hotel", label: "Hotel", icon: Hotel },
      { value: "outros", label: "Outros", icon: MoreHorizontal },
    ],
  },

  // Filiais / unidades
  // ───────────────────────── Operação ─────────────────────────

  // Fornecedor: categorias de produtos
  {
    id: "categorias",
    stepId: "operacao",
    type: "multi",
    prompt: "Quais categorias de produtos você fornece?",
    helper: "Selecione todas que se aplicam.",
    reviewLabel: "Categorias de produtos",
    when: ehFornecedor,
    minSelections: 1,
    options: [
      { value: "hortifruti", label: "Hortifruti", icon: Leaf },
      { value: "carnes_aves", label: "Carnes e aves", icon: Beef },
      { value: "peixes_frutos_mar", label: "Peixes e frutos do mar", icon: Fish },
      { value: "laticinios", label: "Laticínios", icon: Package },
      { value: "bebidas", label: "Bebidas", icon: Wine },
      { value: "graos_cereais", label: "Grãos e cereais", icon: Package },
      { value: "congelados", label: "Congelados", icon: Snowflake },
      { value: "mercearia", label: "Mercearia e alimentos secos", icon: Package },
      { value: "embalagens", label: "Embalagens e descartáveis", icon: Package },
      { value: "outros", label: "Outros", icon: MoreHorizontal },
    ],
  },
  {
    id: "produtos",
    stepId: "operacao",
    type: "input",
    format: "text",
    prompt: "Liste os produtos que você fornece.",
    helper: "Campo livre. Pode escrever um produto por linha.",
    placeholder: "Ex: Tomate, Alface, Cebola, Picanha, Frango...",
    reviewLabel: "Produtos fornecidos",
    when: ehFornecedor,
  },

  // Fornecedor: condições comerciais
  {
    id: "pedidoMinimo",
    stepId: "operacao",
    type: "input",
    format: "integer",
    prompt: "Qual é o valor do pedido mínimo? (em reais)",
    helper: "Apenas o valor, sem centavos.",
    placeholder: "Ex: 200",
    min: 0,
    max: 1000000,
    reviewLabel: "Pedido mínimo (R$)",
    when: ehFornecedor,
  },
  {
    id: "formasPagamento",
    stepId: "operacao",
    type: "multi",
    prompt: "Quais formas de pagamento você aceita?",
    helper: "Selecione todas que se aplicam.",
    reviewLabel: "Formas de pagamento",
    when: ehFornecedor,
    minSelections: 1,
    options: [
      { value: "pix", label: "Pix", icon: QrCode },
      { value: "boleto", label: "Boleto", icon: Banknote },
      { value: "cartao", label: "Cartão", icon: CreditCard },
      { value: "dinheiro", label: "Dinheiro", icon: Banknote },
      { value: "prazo", label: "A prazo", icon: Banknote },
    ],
  },

  // Fornecedor: entrega e logística
  {
    id: "regioesAtende",
    stepId: "operacao",
    type: "multi",
    prompt: "Quais estados você atende?",
    helper: "Selecione um ou mais estados.",
    reviewLabel: "Estados atendidos",
    when: ehFornecedor,
    minSelections: 1,
    options: ufOptions,
  },
  {
    id: "tipoEntrega",
    stepId: "operacao",
    type: "single",
    prompt: "Você realiza entrega própria ou utiliza transportadora?",
    reviewLabel: "Tipo de entrega",
    when: ehFornecedor,
    options: [
      { value: "propria", label: "Entrega própria", icon: Truck },
      { value: "transportadora", label: "Transportadora", icon: Building2 },
      { value: "ambas", label: "Ambas", icon: Truck },
    ],
  },
  {
    id: "diasEntrega",
    stepId: "operacao",
    type: "multi",
    prompt: "Em quais dias da semana você realiza entregas?",
    helper: "Selecione um ou mais dias.",
    reviewLabel: "Dias de entrega",
    when: ehFornecedor,
    minSelections: 1,
    options: weekDays,
  },

  // Restaurante: condições de recebimento
  {
    id: "diasRecebimento",
    stepId: "operacao",
    type: "multi",
    prompt: "Em quais dias da semana você recebe mercadorias?",
    helper: "Selecione um ou mais dias.",
    reviewLabel: "Dias de recebimento",
    when: ehRestaurante,
    minSelections: 1,
    options: weekDays,
  },
  {
    id: "horarioInicio",
    stepId: "operacao",
    type: "input",
    format: "time",
    prompt: "A partir de que horário você recebe mercadorias?",
    helper: "Selecione o horário.",
    reviewLabel: "Recebe a partir de",
    when: ehRestaurante,
  },
  {
    id: "horarioFim",
    stepId: "operacao",
    type: "input",
    format: "time",
    prompt: "Até que horário você recebe mercadorias?",
    helper: "Selecione o horário.",
    reviewLabel: "Recebe até",
    when: ehRestaurante,
  },
  {
    id: "restricaoCaminhoes",
    stepId: "operacao",
    type: "single",
    prompt: "Existe restrição de acesso para caminhões?",
    reviewLabel: "Restrição para caminhões",
    when: ehRestaurante,
    options: simNao,
  },
  {
    id: "restricaoCaminhoesDetalhe",
    stepId: "operacao",
    type: "input",
    format: "textoCurto",
    prompt: "Qual é a restrição de acesso para caminhões?",
    placeholder: "Ex: Rua estreita, só caminhão pequeno até 14h",
    reviewLabel: "Detalhe da restrição",
    when: (a) => ehRestaurante(a) && a.restricaoCaminhoes === "sim",
  },
  {
    id: "receberOfertas",
    stepId: "operacao",
    type: "single",
    prompt: "Gostaria de receber ofertas e promoções?",
    reviewLabel: "Receber ofertas e promoções",
    when: ehRestaurante,
    options: simNao,
  },

  // Canais de contato (ambos)
  {
    id: "canais",
    stepId: "operacao",
    type: "multi",
    prompt: (a) =>
      `Por quais canais você prefere receber as atualizações como ${termoNegocio(a)}?`,
    reviewLabel: "Canais de contato",
    minSelections: 1,
    options: [
      { value: "whatsapp", label: "WhatsApp", icon: MessageCircle },
      { value: "email", label: "E-mail", icon: Mail },
    ],
  },
];
