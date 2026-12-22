/* Minha Rotina — regras do app, sem tela (testadas em testes/logica.test.js).
   Datas são textos AAAA-MM-DD, sempre no dia local do aparelho. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Logica = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const AREAS = ['estudo', 'prova', 'treino', 'financas', 'alimentacao', 'rotina'];
const PERIODOS = ['manha', 'tarde', 'noite'];
const LISTAS = { habito: 'habitos', tarefa: 'tarefas', conta: 'contas', marco: 'marcos', embarque: 'embarques' };

/* ---------- datas ---------- */
const doisD = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${doisD(d.getMonth() + 1)}-${doisD(d.getDate())}`;
const emMs = s => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const soma = (s, n) => new Date(emMs(s) + n * 864e5).toISOString().slice(0, 10);
const difDias = (a, b) => Math.round((emMs(b) - emMs(a)) / 864e5);
const diaSemana = s => new Date(emMs(s)).getUTCDay(); // 0 = domingo
const ehData = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(emMs(s)) && new Date(emMs(s)).toISOString().slice(0, 10) === s;
const ehHora = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const somaMes = (ym, n) => { const [a, m] = ym.split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${doisD(t % 12 + 1)}`; };
const diaNoMes = (ym, dia) => { const [a, m] = ym.split('-').map(Number); return `${ym}-${doisD(Math.min(dia, new Date(Date.UTC(a, m, 0)).getUTCDate()))}`; };
const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const vazio = () => ({
  v: 1, cfg: { tema: 'hora', iaValores: false, lembretesEm: '', lembretesResumo: '' },
  habitos: [], tarefas: [], contas: [], marcos: [], embarques: [], turnos: [], trocas: [], registro: {}
});

/* ---------- fase: a bordo ou de folga ----------
   A bordo do dia do embarque até a véspera do desembarque. Uma troca manual vale
   até a próxima data da escala, para não ficar esquecida. */
const fasePelaEscala = (S, d) => S.embarques.some(e => e.embarque <= d && d < e.desembarque) ? 'bordo' : 'folga';
function trocaAtiva(S, d) {
  const t = S.trocas.filter(t => t.de <= d).sort((a, b) => a.de < b.de ? -1 : a.de > b.de ? 1 : 0).pop();
  if (!t || t.fase === 'auto') return null;
  const mudou = S.embarques.some(e => [e.embarque, e.desembarque].some(x => x > t.de && x <= d));
  return mudou ? null : t;
}
const faseEm = (S, d) => { const t = trocaAtiva(S, d); return t ? t.fase : fasePelaEscala(S, d); };
function trocaFase(S, d, fase) {
  S.trocas = S.trocas.filter(t => t.de !== d);
  S.trocas.push({ de: d, fase });
}
const proximaData = (S, d) => S.embarques.flatMap(e => [{ data: e.embarque, tipo: 'embarque' }, { data: e.desembarque, tipo: 'desembarque' }])
  .filter(x => x.data > d).sort((a, b) => a.data < b.data ? -1 : 1)[0] || null;

/* ---------- hábitos ---------- */
const periodoDaHora = h => h < '12:00' ? 'manha' : h < '18:00' ? 'tarde' : 'noite';
const periodoDe = x => x.hora ? periodoDaHora(x.hora) : x.periodo;
// mudar os dias ou a fase não reescreve o passado: as regras antigas ficam em h.ant
const regraEm = (h, d) => (h.ant || []).find(a => d <= a.ate) || h;
function esperado(S, h, d) {
  if (d < h.criado || (h.arquivado && d >= h.arquivado)) return false;
  const r = regraEm(h, d);
  return r.dias.includes(diaSemana(d)) && (r.fase === 'ambas' || r.fase === faseEm(S, d));
}
const regDe = (S, id, d) => (S.registro[d] || {})[id] || null;
const feito = (S, h, d) => { const r = regDe(S, h.id, d); return !!r && r.f !== 'disp'; };
function marca(S, id, d, f, hoje) {
  const antes = regDe(S, id, d), r = { f };
  if (antes && antes.nota) r.nota = antes.nota;
  if (hoje && hoje !== d) r.em = hoje;
  (S.registro[d] = S.registro[d] || {})[id] = r;
}
function desmarca(S, id, d) {
  if (!S.registro[d]) return;
  delete S.registro[d][id];
  if (!Object.keys(S.registro[d]).length) delete S.registro[d];
}
const habitosDoDia = (S, d) => S.habitos.filter(h => esperado(S, h, d) || (feito(S, h, d) && !h.arquivado));
function sequencia(S, h, hoje) {
  let n = 0;
  for (let d = hoje; d >= h.criado; d = soma(d, -1)) {
    if (feito(S, h, d)) n++;
    else if (d !== hoje && esperado(S, h, d)) break; // hoje ainda dá tempo
  }
  return n;
}
function taxa(S, h, hoje, dias = 30) {
  let ok = 0, tot = 0;
  for (let i = 0; i < dias; i++) {
    const d = soma(hoje, -i); if (d < h.criado) break;
    if (feito(S, h, d)) { ok++; tot++; } else if (d !== hoje && esperado(S, h, d)) tot++;
  }
  return { ok, tot, pct: tot ? Math.round(ok / tot * 100) : null };
}
function resumoDia(S, d) {
  const hs = habitosDoDia(S, d), ok = hs.filter(h => feito(S, h, d)).length;
  return { ok, tot: hs.length };
}
/* dias perdidos que continuam cobrando; limite 0 = sem limite */
function pendencias(S, h, hoje) {
  if (!h.acumula || h.arquivado) return [];
  const de = [h.criado, h.acumulaDe || h.criado, soma(hoje, -365)].sort().pop(), out = [];
  for (let d = soma(hoje, -1); d >= de; d = soma(d, -1)) {
    if (esperado(S, h, d) && !regDe(S, h.id, d)) out.push(d);
    if (h.limite && out.length >= h.limite) break;
  }
  return out.reverse();
}

/* ---------- tarefas ---------- */
const PESO = { alta: 0, media: 1, baixa: 2 };
const ordemTarefa = (a, b) => (a.prazo || '9999') < (b.prazo || '9999') ? -1 : (a.prazo || '9999') > (b.prazo || '9999') ? 1
  : PESO[a.prioridade] - PESO[b.prioridade] || ((a.hora || '99') < (b.hora || '99') ? -1 : 1);
function tarefasPorGrupo(S, hoje) {
  const g = { atrasadas: [], hoje: [], proximas: [], semPrazo: [], feitas: [] };
  S.tarefas.forEach(t => (t.feita ? g.feitas : !t.prazo ? g.semPrazo : t.prazo < hoje ? g.atrasadas : t.prazo === hoje ? g.hoje : g.proximas).push(t));
  Object.values(g).forEach(l => l.sort(ordemTarefa));
  g.feitas.sort((a, b) => a.feita < b.feita ? 1 : -1);
  return g;
}

/* ---------- contas ----------
   Conta que repete tem uma cobrança por mês (chave AAAA-MM); a avulsa tem uma só (chave "u").
   valores[chave] guarda o valor daquele mês, para faturas que mudam. */
const valorDe = (c, k) => c.valores && c.valores[k] != null ? c.valores[k] : c.valor;
function cobrancas(c, hoje, frente = 45) {
  const cob = (k, venc) => ({ conta: c, chave: k, venc, valor: valorDe(c, k), paga: (c.pagas || {})[k] || null });
  if (!c.repete) return [cob('u', c.vencimento || '')];
  const mes = hoje.slice(0, 7);
  if (!c.vencimento) return [cob(mes, '')];
  const dia = +c.vencimento.slice(8), out = [], fim = soma(hoje, frente);
  for (let ym = c.vencimento.slice(0, 7); ; ym = somaMes(ym, 1)) {
    const v = diaNoMes(ym, dia);
    if (v > fim && ym > mes) break;
    out.push(cob(ym, v));
  }
  return out;
}
function contasPorGrupo(S, hoje) {
  const g = { atrasadas: [], aVencer: [], semData: [], pagas: [] }, mes = hoje.slice(0, 7);
  S.contas.flatMap(c => cobrancas(c, hoje)).forEach(x => {
    if (x.paga) { if (x.paga.slice(0, 7) === mes || x.venc.slice(0, 7) === mes) g.pagas.push(x); }
    else if (!x.venc) g.semData.push(x);
    else (x.venc < hoje ? g.atrasadas : g.aVencer).push(x);
  });
  const o = (a, b) => a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : a.conta.nome.localeCompare(b.conta.nome, 'pt-BR');
  Object.values(g).forEach(l => l.sort(o));
  return g;
}
const totalDe = l => l.reduce((s, x) => s + (x.valor || 0), 0);

/* ---------- validação: a mesma para formulário, backup e IA ---------- */
const erro = m => { throw new Error(m); };
const texto = (v, campo, max = 200, obriga) => {
  if (v == null) v = '';
  if (typeof v !== 'string' && typeof v !== 'number') erro(`${campo}: precisa ser texto`);
  v = String(v).trim();
  if (obriga && !v) erro(`${campo}: preencha este campo`);
  if (v.length > max) erro(`${campo}: use no máximo ${max} caracteres`);
  return v;
};
const opcao = (v, campo, lista, padrao) => v == null || v === '' ? padrao : lista.includes(v) ? v : erro(`${campo}: use ${lista.join(', ')}`);
const data = (v, campo, obriga) => !v ? (obriga ? erro(`${campo}: escolha uma data`) : '') : ehData(v) ? v : erro(`${campo}: data inválida (use AAAA-MM-DD)`);
const hora = (v, campo) => !v ? '' : ehHora(v) ? v : erro(`${campo}: horário inválido (use HH:MM)`);
const logico = (v, campo, padrao) => v == null ? padrao : typeof v === 'boolean' ? v : erro(`${campo}: use true ou false`);
const dinheiro = (v, campo) => v == null || v === '' ? null : typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : erro(`${campo}: valor inválido`);

const VALIDA = {
  habito(x) {
    const dias = x.dias == null ? [0, 1, 2, 3, 4, 5, 6] : x.dias;
    if (!Array.isArray(dias) || !dias.length || dias.some(d => !Number.isInteger(d) || d < 0 || d > 6)) erro('Dias: escolha pelo menos um dia da semana (0 = domingo a 6 = sábado)');
    const limite = x.limite == null ? 3 : x.limite;
    if (!Number.isInteger(limite) || limite < 0 || limite > 99) erro('Limite: use um número de 1 a 99, ou 0 para não limitar');
    const r = {
      nome: texto(x.nome, 'Nome', 80, true), area: opcao(x.area, 'Área', AREAS, 'rotina'),
      fase: opcao(x.fase, 'Fase', ['ambas', 'bordo', 'folga'], 'ambas'), dias: [...new Set(dias)].sort(),
      periodo: opcao(x.periodo, 'Período', PERIODOS, 'manha'), hora: hora(x.hora, 'Hora'),
      meta: texto(x.meta, 'Meta', 80), minimo: texto(x.minimo, 'Mínimo', 80),
      acumula: logico(x.acumula, 'Acumula', false), limite, lembrete: logico(x.lembrete, 'Lembrete', false)
    };
    if (r.lembrete && !r.hora) erro('Lembrete: escolha um horário para o hábito');
    return r;
  },
  tarefa: x => ({
    nome: texto(x.nome, 'Nome', 120, true), area: opcao(x.area, 'Área', AREAS, 'rotina'),
    prazo: data(x.prazo, 'Prazo'), hora: x.prazo ? hora(x.hora, 'Hora') : '',
    prioridade: opcao(x.prioridade, 'Prioridade', ['alta', 'media', 'baixa'], 'media'),
    detalhe: texto(x.detalhe, 'Detalhe', 1000),
    lembrete: logico(x.lembrete, 'Lembrete', false) && (x.prazo ? true : erro('Lembrete: escolha um prazo para a tarefa'))
  }),
  conta: x => ({
    nome: texto(x.nome, 'Nome', 80, true), valor: dinheiro(x.valor, 'Valor'),
    vencimento: data(x.vencimento, 'Vencimento'), repete: logico(x.repete, 'Repete', false),
    lembrete: logico(x.lembrete, 'Lembrete', true)
  }),
  marco: x => ({
    nome: texto(x.nome, 'Nome', 80, true), data: data(x.data, 'Data', true),
    tipo: opcao(x.tipo, 'Tipo', ['prova', 'marco'], 'marco'), lembrete: logico(x.lembrete, 'Lembrete', false)
  }),
  embarque(x) {
    const r = { embarque: data(x.embarque, 'Embarque', true), desembarque: data(x.desembarque, 'Desembarque', true) };
    if (r.desembarque <= r.embarque) erro('Desembarque: precisa ser depois do embarque');
    return r;
  },
  turno(x) {
    const r = { nome: texto(x.nome || 'Turno', 'Nome', 40, true), ini: hora(x.ini, 'Início'), fim: hora(x.fim, 'Fim') };
    if (!r.ini || !r.fim) erro('Turno: preencha o início e o fim');
    return r;
  }
};

function cria(S, tipo, dados, hoje) {
  const x = Object.assign({ id: novoId(tipo[0]) }, VALIDA[tipo](dados));
  if (tipo === 'habito') { x.criado = hoje; if (x.acumula) x.acumulaDe = hoje; }
  if (tipo === 'tarefa') { x.criada = hoje; x.feita = null; }
  if (tipo === 'conta') { x.pagas = {}; x.valores = {}; }
  if (tipo === 'marco') x.feito = false;
  (tipo === 'turno' ? S.turnos : S[LISTAS[tipo]]).push(x);
  return x;
}
function altera(S, tipo, x, dados, hoje) {
  const novo = VALIDA[tipo](Object.assign({}, x, dados));
  if (tipo === 'habito') {
    if (novo.fase !== x.fase || String(novo.dias) !== String(x.dias)) {
      const ontem = soma(hoje, -1), ult = (x.ant || []).slice(-1)[0];
      if (x.criado <= ontem && (!ult || ult.ate < ontem)) x.ant = (x.ant || []).concat({ ate: ontem, dias: x.dias, fase: x.fase });
    }
    if (novo.acumula && !x.acumula) x.acumulaDe = hoje;
  }
  // mudar de avulsa para mensal (ou o contrário) troca a chave: leva o pagamento e o valor junto
  if (tipo === 'conta' && novo.repete !== x.repete) {
    const mes = (x.vencimento || hoje).slice(0, 7), de = x.repete ? mes : 'u', para = novo.repete ? (novo.vencimento || hoje).slice(0, 7) : 'u';
    for (const m of ['pagas', 'valores']) if (x[m] && x[m][de] != null) { x[m][para] = x[m][de]; delete x[m][de]; }
  }
  return Object.assign(x, novo);
}
function exclui(S, tipo, x, hoje) {
  if (tipo === 'habito' && x.criado < hoje) x.arquivado = hoje; // o histórico fica
  else { const l = tipo === 'turno' ? 'turnos' : LISTAS[tipo]; S[l] = S[l].filter(y => y !== x); }
}

/* ---------- backup ---------- */
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
const ID = /^[\w-]{1,64}$/;
function normaliza(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.habitos)) erro('Este arquivo não é um backup do Minha Rotina.');
  if (o.v > 1) erro('Este backup veio de uma versão mais nova do app. Atualize o app e tente de novo.');
  const S = vazio();
  const c = obj(o.cfg);
  S.cfg.tema = ['hora', 'auto', 'claro', 'escuro'].includes(c.tema) ? c.tema : 'hora';
  S.cfg.iaValores = c.iaValores === true;
  for (const k of ['lembretesEm', 'lembretesResumo']) if (typeof c[k] === 'string') S.cfg[k] = c[k];
  const dt = v => ehData(v) ? v : null;
  const mapa = (m, ok) => Object.fromEntries(Object.entries(obj(m)).filter(([k, v]) => /^(u|\d{4}-\d{2})$/.test(k) && ok(v)));
  const lista = (l, tipo, extra) => (Array.isArray(l) ? l : []).map(x => {
    x = obj(x);
    if (!ID.test(x.id)) erro('O backup tem um item sem identificação válida.');
    return Object.assign({ id: x.id }, VALIDA[tipo](x), extra ? extra(x) : {});
  });
  S.habitos = lista(o.habitos, 'habito', x => {
    const e = { criado: dt(x.criado) || iso(new Date()) };
    if (dt(x.arquivado)) e.arquivado = x.arquivado;
    if (dt(x.acumulaDe)) e.acumulaDe = x.acumulaDe;
    if (Array.isArray(x.ant)) e.ant = x.ant.filter(a => a && ehData(a.ate) && Array.isArray(a.dias) && ['ambas', 'bordo', 'folga'].includes(a.fase)).map(a => ({ ate: a.ate, dias: a.dias.filter(Number.isInteger), fase: a.fase }));
    return e;
  });
  S.tarefas = lista(o.tarefas, 'tarefa', x => Object.assign({ criada: dt(x.criada) || '', feita: dt(x.feita) }, x.nota ? { nota: texto(x.nota, 'Anotação', 1000) } : {}));
  S.contas = lista(o.contas, 'conta', x => ({ pagas: mapa(x.pagas, ehData), valores: mapa(x.valores, v => typeof v === 'number' && isFinite(v) && v >= 0) }));
  S.marcos = lista(o.marcos, 'marco', x => ({ feito: x.feito === true }));
  S.embarques = lista(o.embarques, 'embarque');
  S.turnos = lista(o.turnos, 'turno');
  S.trocas = (Array.isArray(o.trocas) ? o.trocas : []).filter(t => t && ehData(t.de) && ['auto', 'bordo', 'folga'].includes(t.fase)).map(t => ({ de: t.de, fase: t.fase }));
  for (const [d, dia] of Object.entries(obj(o.registro))) {
    if (!ehData(d)) continue;
    for (const [id, r] of Object.entries(obj(dia))) {
      if (!ID.test(id) || !r || !['ok', 'min', 'disp'].includes(r.f)) continue;
      const n = { f: r.f };
      if (r.nota) n.nota = texto(r.nota, 'Anotação', 1000);
      if (dt(r.em)) n.em = r.em;
      (S.registro[d] = S.registro[d] || {})[id] = n;
    }
  }
  return S;
}

/* ---------- troca com a IA ---------- */
const INSTRUCOES = `# Minha Rotina: dados para a IA

Este arquivo foi exportado pelo app Minha Rotina. Use os dados no fim para analisar a rotina e sugerir mudanças.

## Como devolver mudanças para o app

Responda com um arquivo (ou texto) contendo UM bloco JSON neste formato. O app mostra cada mudança e a pessoa aprova uma por uma.

\`\`\`
{
  "app": "minha-rotina",
  "mudancas": [
    { "acao": "criar",   "tipo": "tarefa", "dados": { "nome": "Marcar exame", "prazo": "2027-01-15" }, "motivo": "por que sugere" },
    { "acao": "alterar", "tipo": "habito", "id": "ID_EXISTENTE", "dados": { "hora": "06:30" }, "motivo": "..." },
    { "acao": "excluir", "tipo": "conta",  "id": "ID_EXISTENTE", "motivo": "..." }
  ]
}
\`\`\`

- Em "alterar", envie só os campos que mudam. Copie o "id" dos dados abaixo.
- Datas em AAAA-MM-DD, horas em HH:MM (24 h), valores em reais como número (129.9).
- Não invente dados que não estão aqui; se faltar informação, pergunte antes.

## Campos

- habito: nome*, area, fase (ambas, bordo, folga), dias (lista, 0 = domingo a 6 = sábado), periodo (manha, tarde, noite), hora, meta, minimo (versão mínima para dias ruins), acumula (true/false), limite (pendências acumuladas; 0 = sem limite), lembrete (true/false, exige hora)
- tarefa: nome*, area, prazo, hora, prioridade (alta, media, baixa), detalhe, lembrete
- conta: nome*, valor, vencimento (o primeiro; vazio = sem vencimento fixo), repete (true = todo mês), lembrete
- marco: nome*, data*, tipo (prova, marco), lembrete
- embarque: embarque*, desembarque*
- area pode ser: ${AREAS.join(', ')}

No histórico, "ok" = fez, "minimo" = fez a versão mínima, "nao" = estava previsto e não fez.
`;
function paraIA(S, hoje, comValores) {
  const hist = [];
  for (let i = 59; i >= 0; i--) {
    const d = soma(hoje, -i), itens = [];
    S.habitos.forEach(h => {
      const r = regDe(S, h.id, d);
      if (r && r.f !== 'disp') itens.push(Object.assign({ id: h.id, r: r.f === 'min' ? 'minimo' : 'ok' }, r.nota ? { nota: r.nota } : {}));
      else if (d !== hoje && esperado(S, h, d)) itens.push({ id: h.id, r: 'nao' });
    });
    if (itens.length) hist.push({ data: d, fase: faseEm(S, d), itens });
  }
  const dados = {
    app: 'minha-rotina', exportado: hoje, faseHoje: faseEm(S, hoje),
    habitos: S.habitos.map(h => {
      const t = taxa(S, h, hoje), b = Object.assign({ id: h.id }, VALIDA.habito(h));
      return h.arquivado ? Object.assign(b, { excluidoEm: h.arquivado }) : Object.assign(b, { sequencia: sequencia(S, h, hoje), taxa30dias: t.pct, pendentes: pendencias(S, h, hoje) });
    }),
    tarefas: S.tarefas.map(t => Object.assign({ id: t.id }, VALIDA.tarefa(t), { feita: t.feita }, t.nota ? { nota: t.nota } : {})),
    contas: S.contas.map(c => {
      const b = Object.assign({ id: c.id }, VALIDA.conta(c));
      if (!comValores) delete b.valor;
      b.cobrancas = cobrancas(c, hoje).slice(-6).map(x => Object.assign({ vencimento: x.venc, pagaEm: x.paga }, comValores ? { valor: x.valor } : {}));
      return b;
    }),
    marcos: S.marcos, embarques: S.embarques, turnosABordo: S.turnos, historico: hist
  };
  return `${INSTRUCOES}${comValores ? '' : '\nOs valores das contas foram ocultados pela pessoa.\n'}\n## Dados\n\n\`\`\`json\n${JSON.stringify(dados, null, 1)}\n\`\`\`\n`;
}
function achaJson(t) {
  const tenta = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const cand = [t.trim()];
  for (const m of t.matchAll(/```[a-z]*\s*\n([\s\S]*?)```/gi)) cand.push(m[1]);
  const i = t.indexOf('{'), f = t.lastIndexOf('}');
  if (i >= 0 && f > i) cand.push(t.slice(i, f + 1));
  const objs = cand.map(tenta).filter(Boolean);
  return objs.find(o => Array.isArray(o.mudancas)) || objs[0] || null;
}
function daIA(S, t, hoje) {
  // sem as instruções: o exemplo delas não pode ser lido como resposta
  const o = achaJson(String(t).replace(/\r\n/g, '\n').replace(INSTRUCOES, ''));
  if (!o) erro('Não achei um bloco JSON válido nesse texto. Peça à IA para responder no formato explicado no arquivo que você enviou.');
  if (!Array.isArray(o.mudancas)) erro('O arquivo não tem a lista "mudancas". Parece ser o arquivo que você enviou, e não a resposta da IA.');
  if (o.mudancas.length > 200) erro('São mais de 200 mudanças de uma vez. Peça à IA para dividir.');
  return o.mudancas.map(m => {
    m = obj(m);
    const r = { acao: m.acao, tipo: m.tipo, id: m.id, motivo: typeof m.motivo === 'string' ? m.motivo.slice(0, 500) : '', campos: [], nome: '', erro: '' };
    try {
      if (!['criar', 'alterar', 'excluir'].includes(m.acao)) erro('Ação desconhecida');
      if (!Object.prototype.hasOwnProperty.call(LISTAS, m.tipo)) erro('Tipo de item desconhecido');
      const nomeDe = x => x.nome || `${x.embarque} a ${x.desembarque}`;
      if (m.acao === 'criar') { r.dados = VALIDA[m.tipo](obj(m.dados)); r.nome = nomeDe(r.dados); r.campos = Object.keys(r.dados).filter(k => k in obj(m.dados)).map(k => ({ k, para: r.dados[k] })); return r; }
      const x = S[LISTAS[m.tipo]].find(y => y.id === m.id && !y.arquivado);
      if (!x) erro('Este item não existe mais no app');
      r.nome = nomeDe(x);
      if (m.acao === 'alterar') {
        const novo = VALIDA[m.tipo](Object.assign({}, x, obj(m.dados)));
        r.campos = Object.keys(novo).filter(k => JSON.stringify(novo[k]) !== JSON.stringify(x[k])).map(k => ({ k, de: x[k], para: novo[k] }));
        if (!r.campos.length) erro('Não muda nada');
        r.dados = Object.fromEntries(r.campos.map(c => [c.k, c.para]));
      }
    } catch (e) { r.erro = e.message; }
    return r;
  });
}
function aplicaIA(S, lista, hoje) {
  let n = 0;
  for (const m of lista) {
    if (m.erro) continue;
    if (m.acao === 'criar') cria(S, m.tipo, m.dados, hoje);
    else {
      const x = S[LISTAS[m.tipo]].find(y => y.id === m.id && !y.arquivado);
      if (!x) continue;
      if (m.acao === 'alterar') altera(S, m.tipo, x, m.dados, hoje); else exclui(S, m.tipo, x, hoje);
    }
    n++;
  }
  return n;
}

/* ---------- lembretes: arquivo de calendário (.ics) ----------
   Hora "flutuante" (sem fuso): toca no horário do aparelho, onde o navio estiver. */
const HORIZONTE = 180;
function eventos(S, hoje) {
  const ev = [], fim = soma(hoje, HORIZONTE), DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  S.habitos.filter(h => h.lembrete && h.hora && !h.arquivado).forEach(h => {
    // um evento repetido por trecho contínuo da fase
    let ini = null;
    const fecha = ate => {
      let d = ini; while (d <= ate && !h.dias.includes(diaSemana(d))) d = soma(d, 1);
      if (d <= ate) ev.push({ uid: `${h.id}-${d}`, titulo: h.nome, desc: h.meta, data: d, hora: h.hora, regra: `FREQ=WEEKLY;BYDAY=${h.dias.map(x => DIAS[x]).join(',')};UNTIL=${ate.replace(/-/g, '')}T235959`, aviso: 'PT0M' });
      ini = null;
    };
    for (let d = hoje; d <= fim; d = soma(d, 1)) {
      const vale = h.fase === 'ambas' || h.fase === faseEm(S, d);
      if (vale && !ini) ini = d;
      if (!vale && ini) fecha(soma(d, -1));
    }
    if (ini) fecha(fim);
  });
  S.tarefas.filter(t => t.lembrete && !t.feita && t.prazo >= hoje).forEach(t => ev.push({ uid: t.id, titulo: t.nome, desc: t.detalhe, data: t.prazo, hora: t.hora || '09:00', aviso: 'PT0M' }));
  S.contas.filter(c => c.lembrete && c.vencimento).forEach(c => cobrancas(c, hoje, HORIZONTE).filter(x => !x.paga && x.venc >= hoje)
    .forEach(x => ev.push({ uid: `${c.id}-${x.chave}`, titulo: `Pagar: ${c.nome}`, desc: '', data: x.venc, hora: '09:00', aviso: 'P2D' })));
  S.marcos.filter(m => m.lembrete && !m.feito && m.data >= hoje).forEach(m => ev.push({ uid: m.id, titulo: m.nome, desc: '', data: m.data, hora: '09:00', aviso: 'P1D' }));
  return ev;
}
function ics(S, hoje, agora = new Date()) {
  const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const enc = new TextEncoder();
  const dobra = l => { // no máximo 75 bytes por linha, sem cortar letra acentuada
    let out = '', n = 0;
    for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += ch; n += b; }
    return out;
  };
  const carimbo = agora.toISOString().replace(/[-:]|\.\d+/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Minha Rotina//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Minha Rotina'];
  eventos(S, hoje).forEach(v => {
    L.push('BEGIN:VEVENT', `UID:${v.uid}@minha-rotina`, `DTSTAMP:${carimbo}`, `DTSTART:${v.data.replace(/-/g, '')}T${v.hora.replace(':', '')}00`, 'DURATION:PT15M', `SUMMARY:${e(v.titulo)}`);
    if (v.desc) L.push(`DESCRIPTION:${e(v.desc)}`);
    if (v.regra) L.push(`RRULE:${v.regra}`);
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(v.titulo)}`, `TRIGGER:${v.aviso === 'PT0M' ? 'PT0M' : '-' + v.aviso}`, 'END:VALARM', 'END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.map(dobra).join('\r\n') + '\r\n';
}
// muda quando algum lembrete muda; serve para avisar que o calendário ficou velho
const resumoLembretes = S => JSON.stringify([
  S.habitos.filter(h => h.lembrete && !h.arquivado).map(h => [h.id, h.nome, h.hora, h.dias, h.fase]),
  S.tarefas.filter(t => t.lembrete && !t.feita).map(t => [t.id, t.nome, t.prazo, t.hora]),
  S.contas.filter(c => c.lembrete && c.vencimento).map(c => [c.id, c.nome, c.vencimento, c.repete]),
  S.marcos.filter(m => m.lembrete && !m.feito).map(m => [m.id, m.nome, m.data]),
  S.habitos.some(h => h.lembrete && !h.arquivado && h.fase !== 'ambas') ? [S.embarques, S.trocas] : 0
]);

/* ---------- modelo inicial, para ajustar no app ---------- */
const MODELO = [
  { nome: 'Café da manhã', area: 'alimentacao', periodo: 'manha' },
  { nome: 'Estudar', area: 'estudo', fase: 'folga', dias: [1, 2, 3, 4, 5, 6], periodo: 'manha', meta: '2 h', minimo: '15 min' },
  { nome: 'Estudar', area: 'estudo', fase: 'bordo', periodo: 'noite', meta: '1 h', minimo: '15 min' },
  { nome: 'Treinar', area: 'treino', dias: [1, 3, 5], periodo: 'tarde', meta: '45 min', minimo: '10 min' },
  { nome: 'Comer frutas e verduras', area: 'alimentacao', periodo: 'tarde' },
  { nome: 'Fazer questões da prova', area: 'prova', periodo: 'noite', meta: '30 questões', minimo: '10 questões' },
  { nome: 'Conferir contas e gastos', area: 'financas', dias: [0], periodo: 'noite' },
  { nome: 'Dormir no horário', area: 'rotina', periodo: 'noite' }
];

return { AREAS, PERIODOS, LISTAS, MODELO, HORIZONTE, iso, soma, difDias, diaSemana, ehData, vazio, fasePelaEscala, trocaAtiva, faseEm, trocaFase, proximaData,
  periodoDe, esperado, regDe, feito, marca, desmarca, habitosDoDia, sequencia, taxa, resumoDia, pendencias, tarefasPorGrupo, cobrancas, contasPorGrupo, totalDe,
  cria, altera, exclui, normaliza, paraIA, daIA, aplicaIA, eventos, ics, resumoLembretes };
});
