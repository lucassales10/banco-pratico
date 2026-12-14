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

## Cartões (aba Cartões do app, a partir da versão 1.4)

Arquivo `FONTE_capNN_cartoes.json`, importado pelo mesmo botão das questões (um arquivo pode trazer `questoes` e `cartoes`):

```json
{
  "tipo": "cartoes-banco-pratico",
  "baralho": "Crenshaw – Cap. 2 – Forças que agem sobre o navio",
  "materia": "Manobra", "fonte": "Crenshaw", "gerado": "2026-12-08",
  "cartoes": [
    {"id": "CRE-C02-K4f0561-pe", "tipo": "termo", "frente": "ângulo de ataque", "verso": "angle of attack",
     "extra": "definição curta do livro", "dica": "em inglês?", "lf": "pt", "lv": "en", "topico": "Cap. 2 – Forças"},
    {"id": "CRE-C02-K91ab03", "tipo": "fato", "frente": "Razão vento × corrente para a mesma pressão?", "verso": "30 : 1",
     "ref": "Crenshaw, Cap. 2 — Wind"},
    {"id": "CRE-C02-K7c7f58", "tipo": "situacao", "frente": "Para onde vai a popa?", "verso": "Para BE — …",
     "ref": "…", "imagem": "data:image/png;base64,…"}
  ]
}
```

| Campo | Obrig. | Regra |
|---|---|---|
| `id` | sim | Único e estável (reimportar atualiza o texto e mantém o histórico). |
| `tipo` | sim | `ingles` (tradução PT ↔ EN) ou `conteudo` (o que diz a regra, definição, situação; com ou sem imagem). Os antigos `termo` contam como Inglês; `fato` e `situacao`, como Conteúdo. |
| `frente`, `verso` | sim | Uma ideia por cartão; frente respondível de cabeça. |
| `porque` | opcional | Explicação direta do porquê da resposta (1 a 4 frases, tirada da fonte). Aparece no verso, no quadro "Por quê", junto de `figura_verso`/`imagem_verso`. |
| `extra` | opcional | Definição ou complemento mostrado depois do verso. |
| `ref` | opcional | Fonte (regra, capítulo, página). |
| `dica` | opcional | Pista pequena sob a frente ("em inglês?"). |
| `lf`, `lv` | opcional | Idioma da frente e do verso (`pt` padrão, `en`) — usado pelo botão Ouvir. |
| `figura` / `imagem` | opcional | SVG com as classes do app, ou PNG/JPEG em `data:image/…;base64,…`. O desenho mostra os dados, nunca a resposta. |
| `figura_verso` / `imagem_verso` | opcional | Mesma regra, mostrado junto da resposta (a partir da 1.4.2). PNG é tratado como desenho (inverte no tema escuro); JPEG/WebP como foto (não inverte). |
| `baralho`, `materia`, `fonte`, `topico` | opcional | Por cartão; se faltar, vale o do arquivo. |
| `conteudo` | opcional | Conteúdo dentro da matéria (ex.: `Crenshaw – Cap. 2 – Forças`). Se faltar, vale o `baralho`. Por cartão ou no arquivo. |
| `ativa` | opcional | `false` tira o cartão dos estudos sem apagar o histórico. |

### Baralhos do Anki (.apkg), a partir da versão 1.9

O mesmo botão de importar aceita `.apkg` e `.colpkg` do Anki, nos formatos antigo e novo (Anki 2.1.50 em diante). O app:

- monta a frente e o verso de cada cartão pelos modelos do próprio baralho (Básico, Básico e invertido, Omissão/cloze e modelos próprios);
- no cloze, a frente mostra a lacuna (`[...]` ou a dica), o verso traz só a resposta e a frase completa vai no complemento;
- leva a primeira imagem de cada lado (convertida para JPEG, até 1400 px); se a frente for só imagem, aparece "(veja a imagem)";
- converte as fórmulas do MathJax (`\(…\)`, `\[…\]`) e `[latex]` para `$…$`; um `$` solto vira `＄`;
- usa o baralho/subbaralho como conteúdo e pergunta a matéria como em qualquer importação; o `id` é `ANKI-<guid da nota>-<nº do cartão>`, então importar o mesmo baralho de novo atualiza os cartões sem perder o progresso;
- não traz o agendamento do Anki (os cartões entram como novos), nem áudio; cartões suspensos no Anki entram desativados.

Avaliação no app: Errei (volta na mesma rodada e vai para a caixa 1) · Difícil (fica na caixa) · Bom (sobe uma) · Fácil (sobe duas); caixas de 1, 3, 7, 15 e 30 dias. O progresso dos cartões vai junto no arquivo de progresso exportado.

## Lotes publicados no site (pasta `questoes/`)

`questoes/indice.json` lista os arquivos que o app pode baixar sozinho (botões "Buscar questões novas" e "Baixar os cartões e começar"):

```json
{"arquivos": [{"nome": "CRE_cap02_cartoes.json", "versao": "863c5c30", "n": 0, "c": 120, "banco": "Cartões · Crenshaw – Cap. 2"}]}
```

`versao` muda quando o arquivo muda (o app baixa de novo); `n` = quantas questões, `c` = quantos cartões; `banco` = nome mostrado na tela.

## Fórmulas (a partir da versão 1.6)

Em qualquer texto de questão ou cartão, escreva a fórmula em LaTeX entre cifrões: `$V^2$` na linha, `$$P = \dfrac{\rho V^2}{2g}$$` em destaque. No JSON a barra é dobrada (`"\\dfrac"`). Vírgula decimal: `1{,}83`. Não deixe espaço logo depois do primeiro `$` nem antes do último. O botão Ouvir lê a fórmula por extenso.

## Matéria e conteúdo dos cartões (a partir da versão 1.8)

Os cartões ficam organizados em **Matéria → Conteúdo**.

- Na importação, o app lê `materia` e `conteudo` (ou `baralho`) do arquivo e pergunta onde guardar os cartões novos, já com essa sugestão marcada. O conteúdo é escolhido numa lista (os que já existem na matéria ou um novo), e dá para **separar** o arquivo: marcar parte dos cartões (com filtro por tipo) e mandá-los para outro conteúdo. Se o arquivo não trouxer a matéria, o app tenta deduzir pela fonte (Crenshaw → Manobra, RIPEAM → Regulamentos, Arte Naval, Valgas → Meteorologia e Oceanografia, Miguens → Navegação, NORMAM/LESTA → Legislação).
- Dentro de um conteúdo, **Selecionar cartões** marca um, vários ou todos para mover ou excluir; **Excluir todos os cartões deste conteúdo** apaga tudo de uma vez.
- Depois, em **Cartões → Conteúdos**, dá para mudar a categoria de um conteúdo inteiro, de cartões escolhidos um a um ou renomear a matéria. O progresso dos cartões não muda.
- A classificação escolhida no app vale sobre a do arquivo: reimportar ou baixar o baralho de novo não desfaz a sua escolha.
- A classificação vai junto no arquivo de progresso (`cartoesCat`) para o outro aparelho; vale a mudança mais recente.
- A lista de matérias é sua (a partir da 1.8.2): começa com as da prova (Manobra, Navegação, Regulamentos, Legislação, Arte Naval, Meteorologia e Oceanografia) e, em **Cartões → Conteúdos**, dá para criar, renomear, mudar a ordem e excluir as vazias. Um arquivo com `materia` que não está na lista cria a matéria na importação. A lista vai junto no arquivo de progresso (`materias`).
