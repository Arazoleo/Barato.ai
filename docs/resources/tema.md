# Modo claro e escuro

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo (pedido em 08/12/2026); Ana revisa no PR |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front) |
| Branch | `feat/conta-painel-mapa` |
| sql_path | (sem banco) |
| Status | aprovado |

## Regras

1. Na primeira visita, o site segue o tema do aparelho.
2. O botão de sol e lua, no cabeçalho de todas as páginas, troca o tema. A escolha fica salva no
   navegador (`localStorage`, chave `barato.tema`) e passa a valer no lugar da do aparelho.
3. A página já abre no tema certo, sem piscar no outro.
4. A troca se abre em círculo a partir do botão. Sem suporte do navegador, ou com "reduzir
   movimento" ligado no aparelho, ela é imediata.
5. O modo claro não muda de aparência.
6. Texto e links atendem à WCAG AA nos dois modos: 4,5:1, ou 3:1 em texto grande. As exceções do
   modo claro anteriores a esta mudança ficam como estão.

## Implementação

| Arquivo | Papel |
| :--- | :--- |
| `src/app/globals.css` | Cores dos dois modos. O escuro vale com `data-theme="dark"` no `<html>` |
| `src/lib/tema.ts` | Script que aplica o tema antes da primeira pintura, e a troca |
| `src/components/layout/BotaoTema.tsx` | Botão do cabeçalho |

As telas não usam `dark:`. No escuro, o `globals.css` troca o valor das cores, e as classes
continuam as mesmas. Algumas cores ganharam nome próprio porque a antiga tinha dois usos que
precisam se separar no escuro:

| Classe | No lugar de | Motivo |
| :--- | :--- | :--- |
| `bg-superficie` | `bg-white` | O card escurece, mas o texto branco dos botões continua branco |
| `text-titulo` | `text-navy-900` | O título clareia, mas o cabeçalho continua azul-marinho |
| `text-link`, `text-link-forte` | `text-brand-600`, `text-brand-700` | O link clareia, mas o fundo dos botões não muda |

Tela nova deve usar essas classes, e não `bg-white`, `text-navy-900` ou `text-brand-600`.
