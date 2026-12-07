# Banco Prático — formato dos arquivos de questões

Este documento é a referência para gerar lotes de questões (cole-o nas instruções do projeto do Claude).

## Arquivo

- Um `.json` por fonte e capítulo, nome `FONTE_assunto.json` (ex.: `RIP_regras_01-19.json`, `CRE_cap02.json`).
- Codificação UTF-8. Estrutura:

```json
{
  "banco": "RIPEAM – Regras 1 a 19",
  "versao": 1,
  "gerado": "2026-12-07",
  "questoes": [ { ...questão... } ]
}
```

## Questão

| Campo | Obrigatório | Descrição |
|---|---|---|
| `id` | sim | Código único e estável: `FONTE-TOPICO-NNNN` (ex.: `RIP-R13-0001`, `CRE-C02-0015`). Nunca reutilizar. |
| `materia` | sim | Ex.: `Regulamentos`, `Manobra`, `Arte Naval`, `Meteorologia e Oceanografia`. |
| `fonte` | sim | Ex.: `RIPEAM`, `Crenshaw`, `Arte Naval vol. 1`, `Valgas`. |
| `topico` | sim | Ex.: `Regra 13`, `Cap. 2 – Forças`. |
| `nivel` | sim | `1` básico (definição), `2` aplicação, `3` avançado (exceções, situações ambíguas). |
| `tipo` | sim | `direta`, `vf` ou `quais`. |
| `enunciado` | sim | Texto da pergunta. `\n` vira quebra de linha. |
| `afirmacoes` | em `vf` e `quais` | Lista de 3 a 5 itens `{ "texto", "certa": true/false, "porque" }`. O app numera I, II, III… |
| `alternativas` | sim | **5** textos (padrão PSCPP). O app também aceita 4. |
| `correta` | sim | Posição da alternativa certa: `0` a `4`. |
| `motivos` | recomendado | Um texto por alternativa, na mesma ordem: por que está certa/errada. O app mostra embaixo de cada alternativa depois da resposta. Nunca citar letras. |
| `peso` | opcional | Pontos da questão (0,8 a 2,0 no PSCPP). Sem peso = 1. O simulado calcula a nota em pontos. |
| `explicacao` | sim | Por que a certa está certa; cite a regra/página e o termo em inglês entre parênteses. |
| `resumo` | recomendado | Uma linha com o ponto cobrado (vai para o índice). |
| `figura` | opcional | Desenho SVG (ver abaixo). |
| `termos` | opcional | Lista `[{"pt": "cintado", "en": "sheer strake"}]` com os termos técnicos da questão; alimenta o glossário e os cartões da aba Revisão. |
| `figura_explicacao` | opcional | Desenho SVG mostrado junto da explicação, depois de responder (pode mostrar a resposta). Mesmas regras da `figura`. |
| `ativa` | opcional | `false` tira a questão dos estudos sem apagar o histórico. |

### Tipos

- **direta**: enunciado + 5 alternativas (inclui "assinale a INCORRETA" e lacunas `____ / ____`).
- **vf**: afirmações para julgar; as alternativas são sequências, ex.: `"V – F – V – V"`. Variar quantidade (3 a 5) e padrão.
- **quais**: afirmações numeradas; alternativas como `"Apenas I e III"`, `"Apenas II, III e IV"`.

### Regras de redação

- O app **embaralha as alternativas**: nunca usar "todas as anteriores", "nenhuma das alternativas acima" ou referências por letra ("A e B"). Em `quais`, "Todas as afirmativas são verdadeiras" é permitido (refere-se às afirmativas).
- A alternativa correta **nunca é a mais longa**; as alternativas têm tamanhos parecidos.
- Distratores plausíveis, do mesmo tamanho e estilo da correta.
- Uma única alternativa correta.

## Reimportação e correções

- Mesmo `id` já existente → o app **atualiza o texto e mantém o histórico**.
- Para retirar uma questão: reenviar com `"ativa": false`.

## Figuras (SVG)

- `viewBox="0 0 340 210"`, sem `width`/`height`, sem scripts, sem imagens externas.
- Use **classes** (não cores fixas) para acompanhar os temas claro, escuro e noturno vermelho:

| Classe | Uso |
|---|---|
| `nav` | navio próprio / principal (preenchido) |
| `nav2` | outra embarcação |
| `fant` | posição anterior (fantasma) |
| `bk` | marcas diurnas e formas pretas |
| `bb` / `be` | vermelho de bombordo / verde de boreste |
| `area` / `area2` | áreas (vias, margens, zonas) |
| `tr` | linha tracejada (rumos, marcações, través) |
| `ln` | linha sólida |
| `seta` | linha com ponta de seta (já inclui o marcador) |
| `onda` | ondulação / nevoeiro |
| `t` / `tm` | texto normal / texto secundário (usar `text-anchor="middle"`) |

Casco padrão (proa para cima, girar com `rotate`):

```svg
<g transform="translate(170,80) rotate(0)"><path class="nav" d="M0,-17 C5,-11 7,-5 7,3 L7,14 L-7,14 L-7,3 C-7,-5 -5,-11 0,-17Z"/></g>
```

A figura não deve entregar a resposta (use `?` no ponto cobrado).

## Arquivos que o app exporta

- `indice_banco_AAAA-MM-DD.txt`: uma linha por questão (`id | fonte | tópico | nível | formato | ponto cobrado`). Suba no projeto do Claude para evitar repetição e continuar a numeração.
- `contestacoes_AAAA-MM-DD.json`: questões contestadas, com o motivo. O Claude devolve as questões corrigidas com o mesmo `id`.
- `progresso_banco_AAAA-MM-DD.json`: progresso para levar a outro aparelho (Banco → Progresso → Importar).

## Lotes publicados no app (botão "Buscar questões novas")

Os lotes ficam em `questoes/` e são listados em `questoes/indice.json`:

```json
{ "atualizado": "2026-12-07", "arquivos": [ { "nome": "ARN_cap1-secA-C_2026-12-07.json", "versao": "2026-12-07.1", "banco": "Arte Naval – …", "n": 10 } ] }
```

O app baixa os arquivos cuja `versao` ainda não baixou. Para mandar uma correção de um lote, troque o arquivo e aumente a `versao` (as questões com o mesmo `id` são atualizadas, o histórico fica).
