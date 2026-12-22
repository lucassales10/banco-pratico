/* Minha Rotina — telas. As regras ficam em logica.js.
   Tudo é guardado só neste aparelho (IndexedDB). */
'use strict';
(() => {
const VERSAO = '1.0.0';
const L = window.Logica;
const AREA = { estudo: 'Estudo', prova: 'Prova', treino: 'Treino', financas: 'Finanças', alimentacao: 'Alimentação', rotina: 'Rotina' };
const PERIODO = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
const FASE = { bordo: 'A bordo', folga: 'De folga' };
const FASES = { ambas: 'A bordo e de folga', bordo: 'Só a bordo', folga: 'Só de folga' };
const PRIOR = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
const TIPO = { habito: 'hábito', tarefa: 'tarefa', conta: 'conta', marco: 'data importante', embarque: 'embarque', turno: 'turno' };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoje = () => L.iso(new Date());
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const dataL = (s, o) => new Date(s + 'T12:00:00').toLocaleDateString('pt-BR', o);
const curta = s => dataL(s, s.slice(0, 4) === hoje().slice(0, 4) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
const reais = v => v == null ? '' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function quando(d) {
  const n = L.difDias(hoje(), d);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n < 0 ? `há ${-n} dias` : n < 7 ? `em ${n} dias` : curta(d);
}
const listaDias = ds => ds.length === 7 ? 'todos os dias' : String(ds) === '1,2,3,4,5' ? 'seg a sex' : ds.map(d => DIAS[d]).join(', ');
// "1.234,56", "1234,56" ou "1234.56"
function leValor(t) {
  t = String(t).replace(/[R$\s]/g, ''); if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) throw new Error('Valor: escreva como 129,90');
  return +t;
}
const campoValor = v => v == null ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

/* bandeiras: a mesma geometria da letra no código internacional, na cor da área */
const claro = 'fill="currentColor" opacity=".28"';
const DESENHO = {
  estudo: `<path fill="currentColor" d="M0 0h24v12H0z"/><path ${claro} d="M0 12h24v12H0z"/>`,
  prova: '<path fill="currentColor" fill-rule="evenodd" d="M0 0h24v24H0zM8 8v8h8V8z"/>',
  treino: `<path fill="currentColor" d="M0 0h8v24H0z"/><path ${claro} d="M8 0h8v24H8z"/><path fill="currentColor" d="M16 0h8v24h-8z"/>`,
  financas: `<path ${claro} d="M0 0h24v24H0z"/><path fill="currentColor" d="M12 1l11 11-11 11L1 12z"/>`,
  alimentacao: `<path ${claro} d="M0 0h11v24H0z"/><path fill="currentColor" d="M11 0h13l-6 12 6 12H11z"/>`,
  rotina: `<path ${claro} d="M0 0h24v24H0z"/><path fill="currentColor" d="M9.5 0h5v9.500H24v5h-9.500V24h-5v-9.500H0v-5h9.500z"/>`
};
const band = a => `<svg class="band" viewBox="0 0 24 24" aria-hidden="true">${DESENHO[a]}</svg>`;

/* ---------- dados ---------- */
let S = L.vazio(), db = null, comecou = false;
const abre = () => new Promise((ok, erro) => {
  const r = indexedDB.open('minha-rotina', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
});
const le = k => new Promise((ok, erro) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const grava = (k, v) => new Promise((ok, erro) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = t.onabort = () => erro(t.error); });
async function salva() {
  try { await grava('estado', S); }
  catch (e) { avisa('Não consegui salvar no aparelho. Libere espaço e faça um backup em Ajustes.'); }
}
const copia = () => JSON.parse(JSON.stringify(S));
// faz a mudança, salva e redesenha; com texto, oferece desfazer
function muda(fn, texto) {
  const antes = copia(); fn(); salva(); pinta();
  if (texto) avisa(texto, () => { S = antes; salva(); pinta(); });
}

let relAviso;
function avisa(t, desfaz) {
  clearTimeout(relAviso);
  const cx = $('#aviso'); cx.innerHTML = `<div><span>${esc(t)}</span>${desfaz ? '<button>Desfazer</button>' : ''}</div>`;
  if (desfaz) cx.querySelector('button').onclick = () => { cx.innerHTML = ''; desfaz(); };
  // a folha aberta fica por cima de tudo; o aviso precisa entrar nela para aparecer
  ($('#folha').open ? $('#folha') : document.body).append(cx);
  relAviso = setTimeout(() => { cx.innerHTML = ''; }, 6000);
}

/* ---------- estado da tela ---------- */
let aba = 'hoje', dia = hoje(), diaAberto = hoje(), notaEm = null;

const marcaHTML = (attrs, cls, on, nome) => `<button class="marca ${cls}" ${attrs} aria-pressed="${on}" aria-label="${esc(nome)}"><svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M7 12.500l3.500 3.500L17 9"/></svg></button>`;
const linhaItem = ({ area, nome, sub, abre, marca, feito, extra }) => `<li class="item ${area} ${feito ? 'feito' : ''}"><div class="item-l">${band(area)}
  <button class="corpo" ${abre}><span class="nome">${esc(nome)}</span>${sub ? `<span class="p f">${sub}</span>` : ''}</button>${marca}</div>${extra ? `<div class="extra">${extra}</div>` : ''}</li>`;
const notaCampo = (attrs, valor) => `<input ${attrs} data-nota value="${esc(valor)}" maxlength="1000" placeholder="Anotar algo (opcional)" aria-label="Anotação" enterkeyhint="done">`;

function linhaHabito(h, d) {
  const r = L.regDe(S, h.id, d), ok = L.feito(S, h, d), chave = `h:${h.id}:${d}`, at = `data-id="${esc(h.id)}" data-d="${d}"`;
  const sub = [h.hora, r && r.f === 'min' ? `fez o mínimo: ${h.minimo || 'sim'}` : h.meta].filter(Boolean).map(esc).join(', ');
  return linhaItem({
    area: h.area, nome: h.nome, feito: ok, sub: sub + (r && r.nota && notaEm !== chave ? `${sub ? '<br>' : ''}“${esc(r.nota)}”` : ''),
    abre: `data-a="ver-habito" ${at}`, marca: marcaHTML(`data-a="marca-h" ${at}`, r && r.f === 'min' ? 'min' : '', ok, `Concluir ${h.nome}`),
    extra: notaEm === chave && ok ? notaCampo(`data-tipo="h" ${at}`, r.nota || '') : !ok && h.minimo ? `<button class="bt sec peq" data-a="marca-min" ${at}>Fiz o mínimo: ${esc(h.minimo)}</button>` : ''
  });
}
function linhaTarefa(t) {
  const at = `data-id="${esc(t.id)}"`, chave = 't:' + t.id, tarde = !t.feita && t.prazo && t.prazo < hoje();
  const sub = [t.feita ? `feita ${quando(t.feita)}` : t.prazo ? `<span class="${tarde ? 'ruim' : ''}">${tarde ? 'venceu ' : ''}${quando(t.prazo)}</span>` : '', !t.feita && esc(t.hora), !t.feita && t.prioridade === 'alta' ? 'prioridade alta' : ''].filter(Boolean).join(', ');
  return linhaItem({
    area: t.area, nome: t.nome, feito: !!t.feita, sub: sub + (t.nota && notaEm !== chave ? `<br>“${esc(t.nota)}”` : ''),
    abre: `data-a="edita" data-tipo="tarefa" ${at}`, marca: marcaHTML(`data-a="marca-t" ${at}`, '', !!t.feita, `Concluir ${t.nome}`),
    extra: notaEm === chave && t.feita ? notaCampo(`data-tipo="t" ${at}`, t.nota || '') : ''
  });
}
function linhaConta(x) {
  const at = `data-id="${esc(x.conta.id)}" data-k="${x.chave}"`, tarde = !x.paga && x.venc && x.venc < hoje();
  const sub = [reais(x.valor), x.paga ? `paga ${quando(x.paga)}` : x.venc ? `<span class="${tarde ? 'ruim' : ''}">${tarde ? 'venceu' : 'vence'} ${quando(x.venc)}</span>` : 'sem vencimento fixo'].filter(Boolean).join(', ');
  return linhaItem({ area: 'financas', nome: x.conta.nome, sub, feito: !!x.paga, abre: `data-a="ver-conta" ${at}`, marca: marcaHTML(`data-a="marca-c" ${at}`, '', !!x.paga, `Marcar ${x.conta.nome}${x.venc ? ", vencimento " + curta(x.venc) + "," : ""} como paga`) });
}
const bloco = (t, itens, vazio) => itens.length || vazio ? `<section><h2>${t}</h2>${itens.length ? `<ul class="itens">${itens.join('')}</ul>` : `<p class="vazio">${vazio}</p>`}</section>` : '';
const topo = (t, resto = '') => `<header class="topo"><h1>${t}</h1>${resto}</header>`;

/* ---------- telas ---------- */
const TELA = {
  inicio: () => `${topo('Minha Rotina', '<p class="f" style="margin-top:8px">Hábitos, tarefas e contas num lugar só. Tudo fica guardado neste aparelho.</p>')}
    <section><h2>Onde você está agora?</h2><div class="ops" id="ini-fase" style="margin-top:10px">
      <label><input type="radio" name="fase" value="folga" checked><span>De folga</span></label><label><input type="radio" name="fase" value="bordo"><span>A bordo</span></label></div></section>
    <section><h2>Como quer começar?</h2><p class="f">O modelo traz ${L.MODELO.length} hábitos de exemplo, com rotinas diferentes a bordo e de folga. Você muda ou exclui o que quiser.</p>
      <div class="bts"><button class="bt" data-a="comeca" data-v="modelo">Começar com o modelo</button><button class="bt sec" data-a="comeca" data-v="zero">Começar do zero</button></div>
      <div class="bts"><button class="bt sec" data-a="restaura">Restaurar um backup</button></div></section>`,

  hoje() {
    const H = hoje(), f = L.faseEm(S, dia), ehHoje = dia === H, prox = L.proximaData(S, H);
    const prova = S.marcos.filter(m => m.tipo === 'prova' && !m.feito && m.data >= H).sort((a, b) => a.data < b.data ? -1 : 1)[0];
    const inicio = S.habitos.reduce((m, h) => h.criado < m ? h.criado : m, H);
    const semana = Array.from({ length: 7 }, (_, i) => {
      const d = L.soma(H, i - 6), r = L.resumoDia(S, d), p = r.tot ? r.ok / r.tot * 100 : 0;
      return `<button data-a="dia" data-d="${d}" class="${p === 100 ? 'cheio' : ''}" aria-pressed="${d === dia}" ${d < inicio ? 'disabled' : ''} aria-label="${dataL(d, { weekday: 'long', day: 'numeric' })}: ${r.ok} de ${r.tot} hábitos"><i style="height:${p}%"></i><span>${DIAS[L.diaSemana(d)]}</span><b>${+d.slice(8)}</b></button>`;
    }).join('');
    const hs = L.habitosDoDia(S, dia), res = L.resumoDia(S, dia), turnos = f === 'bordo' ? S.turnos : [];
    const periodos = L.PERIODOS.map(p => {
      const its = hs.filter(h => L.periodoDe(h) === p).map(h => ({ o: h.hora || '99', html: linhaHabito(h, dia) }))
        .concat(turnos.filter(t => L.periodoDe({ hora: t.ini }) === p).map(t => ({ o: t.ini, html: `<li class="turno num">${esc(t.nome)}: ${t.ini} às ${t.fim}</li>` })))
        .sort((a, b) => a.o < b.o ? -1 : a.o > b.o ? 1 : 0);
      return bloco(PERIODO[p], its.map(x => x.html));
    }).join('');
    let extras = '', pend = '';
    if (ehHoje) {
      const g = L.tarefasPorGrupo(S, H), c = L.contasPorGrupo(S, H);
      extras = bloco('Tarefas', [...g.atrasadas, ...g.hoje, ...g.feitas.filter(t => t.feita === H)].map(linhaTarefa))
        + bloco('Contas', [...c.atrasadas, ...c.aVencer.filter(x => L.difDias(H, x.venc) <= 3), ...c.pagas.filter(x => x.paga === H)].map(linhaConta));
      const ps = S.habitos.flatMap(h => L.pendencias(S, h, H).map(d => ({ h, d }))).sort((a, b) => a.d < b.d ? -1 : 1);
      pend = bloco('Pendentes de outros dias', ps.map(({ h, d }) => {
        const at = `data-id="${esc(h.id)}" data-d="${d}"`;
        return linhaItem({ area: h.area, nome: h.nome, sub: `de ${L.difDias(d, H) === 1 ? 'ontem' : curta(d)}${h.meta ? ', ' + esc(h.meta) : ''}`, abre: `data-a="ver-habito" ${at}`, marca: marcaHTML(`data-a="marca-h" ${at}`, '', false, `Concluir ${h.nome} de ${curta(d)}`), extra: `<button class="bt sec peq" data-a="dispensa" ${at}>Dispensar</button>` });
      }));
    }
    const marcos = S.marcos.filter(m => m.data === dia).map(m => `<p class="nota"><b>${esc(m.nome)}</b> é ${ehHoje ? 'hoje' : 'neste dia'}.</p>`).join('');
    return `<header class="topo"><div class="topo-l"><div><h1>${ehHoje ? 'Hoje' : dataL(dia, { weekday: 'long' }).replace(/^./, c => c.toUpperCase())}</h1><p class="f">${dataL(dia, { weekday: ehHoje ? 'long' : undefined, day: 'numeric', month: 'long' })}${res.tot ? `<br><span class="num">${res.ok} de ${plural(res.tot, 'hábito', 'hábitos')}</span>` : ''}</p></div>
        <button class="fase" data-a="fase">${FASE[f]}</button></div>
        ${prox && ehHoje ? `<p class="f p" style="margin-top:6px">${prox.tipo === 'embarque' ? 'Embarque' : 'Desembarque'} ${quando(prox.data)}</p>` : ''}
        ${prova ? `<button class="linha-prova" data-a="edita" data-tipo="marco" data-id="${esc(prova.id)}">${esc(prova.nome)}: <b class="num">${prova.data === H ? 'é hoje' : 'faltam ' + plural(L.difDias(H, prova.data), 'dia', 'dias')}</b></button>` : ''}
        <div class="semana">${semana}</div></header>
      ${marcos ? `<section>${marcos}</section>` : ''}
      ${periodos || (S.habitos.some(h => !h.arquivado) ? '<section><p class="vazio">Nenhum hábito previsto para este dia.</p></section>' : '<section><p class="vazio">Sua rotina está vazia. Toque em + para criar o primeiro hábito.</p></section>')}${pend}${extras}`;
  },

  habitos() {
    const H = hoje(), hs = S.habitos.filter(h => !h.arquivado);
    return topo('Hábitos', '<p class="f" style="margin-top:4px">Constância dos últimos 30 dias</p>') + (hs.length ? L.AREAS.map(a => {
      const l = hs.filter(h => h.area === a);
      return l.length ? `<section class="${a}"><h2>${AREA[a]}</h2>${l.map(h => {
        const t = L.taxa(S, h, H), s = L.sequencia(S, h, H);
        return `<button class="linha ${a}" data-a="ver-habito" data-id="${esc(h.id)}">${band(a)}<span><b>${esc(h.nome)}</b><br><span class="p f">${listaDias(h.dias)}${h.fase === 'ambas' ? '' : ', ' + FASES[h.fase].toLowerCase()}<br>${s ? plural(s, 'vez seguida', 'vezes seguidas') : 'sem sequência agora'}</span><span class="dia-barra" style="display:block"><i style="width:${t.pct || 0}%"></i></span></span><b class="num">${t.pct == null ? '' : t.pct + '%'}</b></button>`;
      }).join('')}</section>` : '';
    }).join('') : '<section><p class="vazio">Nenhum hábito ainda. Toque em + para criar o primeiro.</p></section>');
  },

  tarefas() {
    const g = L.tarefasPorGrupo(S, hoje()), abertas = g.atrasadas.length + g.hoje.length + g.proximas.length + g.semPrazo.length;
    return topo('Tarefas', `<p class="f" style="margin-top:4px">${abertas ? plural(abertas, 'tarefa aberta', 'tarefas abertas') : 'Nada em aberto'}</p>`)
      + bloco('Atrasadas', g.atrasadas.map(linhaTarefa)) + bloco('Hoje', g.hoje.map(linhaTarefa)) + bloco('Próximas', g.proximas.map(linhaTarefa)) + bloco('Sem prazo', g.semPrazo.map(linhaTarefa))
      + bloco('Feitas', g.feitas.slice(0, 30).map(linhaTarefa)) + (S.tarefas.length ? '' : '<section><p class="vazio">Toque em + para anotar a primeira tarefa.</p></section>');
  },

  contas() {
    const g = L.contasPorGrupo(S, hoje()), mes = hoje().slice(0, 7);
    const falta = L.totalDe([...g.atrasadas, ...g.aVencer.filter(x => x.venc.slice(0, 7) === mes), ...g.semData]);
    return topo('Contas', `<div class="somas num"><p><span class="f p">Falta pagar em ${dataL(hoje(), { month: 'long' })}</span><b>${reais(falta)}</b></p><p><span class="f p">Já pago</span><b>${reais(L.totalDe(g.pagas))}</b></p></div>`)
      + bloco('Atrasadas', g.atrasadas.map(linhaConta)) + bloco('A vencer', g.aVencer.map(linhaConta)) + bloco('Sem vencimento fixo', g.semData.map(linhaConta)) + bloco('Pagas neste mês', g.pagas.map(linhaConta))
      + (S.contas.length ? '' : '<section><p class="vazio">Toque em + para cadastrar uma conta ou fatura.</p></section>');
  },

  ajustes() {
    const H = hoje(), troca = L.trocaAtiva(S, H), marcos = S.marcos.slice().sort((a, b) => a.data < b.data ? -1 : 1);
    const velho = S.cfg.lembretesResumo && S.cfg.lembretesResumo !== L.resumoLembretes(S), venceu = S.cfg.lembretesEm && L.difDias(S.cfg.lembretesEm, H) > L.HORIZONTE - 20;
    const lin = (tipo, x, a, b) => `<button class="linha" data-a="edita" data-tipo="${tipo}" data-id="${esc(x.id)}"><span>${a}</span><span class="f num">${b}</span></button>`;
    return topo('Ajustes') + `
      <section><h2>Prova e datas importantes</h2>${marcos.map(m => lin('marco', m, `${esc(m.nome)}${m.feito ? ' <span class="f">(concluída)</span>' : ''}`, m.feito ? curta(m.data) : quando(m.data))).join('') || '<p class="f">Cadastre a data da prova para ver a contagem em Hoje.</p>'}
        <div class="bts"><button class="bt sec" data-a="cria" data-tipo="marco">Adicionar data</button></div></section>
      <section><h2>Escala</h2><p class="f">${FASE[L.faseEm(S, H)]} ${troca ? 'por troca manual, até a próxima data da escala' : S.embarques.length ? 'pela escala' : 'enquanto não houver embarque cadastrado'}.</p>
        ${S.embarques.slice().sort((a, b) => a.embarque < b.embarque ? -1 : 1).map(e => lin('embarque', e, `Embarque ${curta(e.embarque)}`, `até ${curta(e.desembarque)}`)).join('')}
        <div class="bts"><button class="bt sec" data-a="cria" data-tipo="embarque">Adicionar embarque</button><button class="bt sec" data-a="fase">Trocar fase agora</button></div></section>
      <section><h2>Turnos a bordo</h2>${S.turnos.map(t => lin('turno', t, esc(t.nome), `${t.ini} às ${t.fim}`)).join('') || '<p class="f">Aparecem em Hoje como horário ocupado, sem precisar marcar.</p>'}
        <div class="bts"><button class="bt sec" data-a="cria" data-tipo="turno">Adicionar turno</button></div></section>
      <section><h2>Lembretes</h2><p class="f">O calendário do iPhone toca os avisos, mesmo sem internet. Entram os itens com o lembrete ligado, para os próximos 6 meses.</p>
        ${velho || venceu ? '<p class="nota"><b>O calendário está desatualizado.</b> Exporte de novo para os avisos baterem com a rotina.</p>' : ''}
        <div class="bts"><button class="bt" data-a="lembretes">Exportar lembretes</button></div></section>
      <section><h2>Outra IA</h2><p class="f">Envie a rotina para a sua IA e traga de volta as sugestões. Nada muda sem você aprovar.</p>
        <label class="liga"><span>Incluir valores das contas</span><input type="checkbox" data-cfg="iaValores" ${S.cfg.iaValores ? 'checked' : ''}></label>
        <div class="bts"><button class="bt" data-a="ia-envia">Enviar para a IA</button><button class="bt sec" data-a="ia-recebe">Receber da IA</button></div></section>
      <section><h2>Backup</h2><p class="f">Se você apagar o app, os dados vão junto. Guarde uma cópia no iCloud ou no Drive.</p>
        <div class="bts"><button class="bt" data-a="backup">Salvar backup</button><button class="bt sec" data-a="restaura">Restaurar</button></div></section>
      <section><h2>Aparência</h2><div class="ops" style="margin-top:8px">${[['hora', 'Escuro à noite'], ['auto', 'Como o iPhone'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([v, t]) => `<label><input type="radio" name="tema" data-cfg="tema" value="${v}" ${S.cfg.tema === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <p class="f p" style="margin-top:22px">Versão ${VERSAO}</p></section>`;
  }
};

function tema() {
  const t = S.cfg.tema, h = new Date().getHours();
  const e = t === 'escuro' || (t === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches) || (t === 'hora' && (h >= 18 || h < 6));
  document.documentElement.dataset.tema = e ? 'escuro' : 'claro';
}
function pinta() {
  tema();
  $('#tela').innerHTML = TELA[comecou ? aba : 'inicio']();
  $('#abas').hidden = !comecou; $('#mais').hidden = !comecou || aba === 'ajustes';
  document.querySelectorAll('#abas button').forEach(b => b.dataset.v === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}

/* ---------- folhas (formulários e detalhes) ---------- */
const folha = $('#folha');
let aoEnviar = null;
function abreFolha(titulo, corpo, envia) {
  aoEnviar = envia || null; document.body.append($('#aviso'));
  folha.innerHTML = `<form class="folha" novalidate><header><h2 tabindex="-1" autofocus>${esc(titulo)}</h2><button type="button" class="fechar" data-a="fecha">Fechar</button></header>${corpo}<p class="erro" role="alert" hidden></p>${envia ? `<div class="bts"><button class="bt">${esc(envia.texto)}</button></div>` : ''}</form>`;
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
const fecha = () => folha.open && folha.close();
folha.addEventListener('close', () => { if (folha.open) return; document.body.append($('#aviso')); folha.innerHTML = ''; aoEnviar = null; if (recarregar) location.reload(); });
folha.addEventListener('click', e => { if (e.target === folha) { const r = folha.getBoundingClientRect(); if (e.clientY < r.top) fecha(); } });
folha.addEventListener('submit', e => {
  e.preventDefault();
  try { aoEnviar && aoEnviar.faz(new FormData(e.target)); }
  catch (er) { const p = folha.querySelector('.erro'); p.textContent = er.message; p.hidden = false; p.scrollIntoView({ block: 'nearest' }); }
});

const campo = (rot, html, dica) => `<label class="campo"><span>${rot}</span>${html}${dica ? `<small>${dica}</small>` : ''}</label>`;
const entrada = (n, v, a = '') => `<input name="${n}" value="${esc(v)}" autocomplete="off" ${a}>`;
const ops = (rot, n, lista, v, cls = '', tipo = 'radio') => `<fieldset class="campo"><legend>${rot}</legend><div class="ops ${cls}">${lista.map(([k, t, c]) => `<label class="${c || ''}"><input type="${tipo}" name="${n}" value="${k}" ${(Array.isArray(v) ? v : [v]).includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
const liga = (n, t, dica, v) => `<label class="liga"><span>${t}${dica ? `<small>${dica}</small>` : ''}</span><input type="checkbox" name="${n}" ${v ? 'checked' : ''}></label>`;
const areas = v => ops('Área', 'area', L.AREAS.map(a => [a, band(a) + AREA[a], a]), v);

const FORM = {
  habito: {
    html: x => campo('Nome', entrada('nome', x.nome, 'maxlength="80"')) + areas(x.area || 'rotina')
      + ops('Quando vale', 'fase', Object.entries(FASES), x.fase || 'ambas')
      + ops('Dias', 'dias', DIAS.map((d, i) => [i, d]), x.dias || [0, 1, 2, 3, 4, 5, 6], 'dias', 'checkbox')
      + ops('Período', 'periodo', Object.entries(PERIODO), x.hora ? L.periodoDe(x) : x.periodo || 'manha')
      + campo('Horário (opcional)', entrada('hora', x.hora, 'type="time"'), 'Com horário, o período é escolhido por ele.')
      + `<div class="dupla">${campo('Meta', entrada('meta', x.meta, 'maxlength="80" placeholder="ex.: 2 h"'))}${campo('Mínimo', entrada('minimo', x.minimo, 'maxlength="80" placeholder="ex.: 15 min"'))}</div><p class="f p" style="margin-top:5px">O mínimo é para o dia ruim: conta para a sequência.</p>`
      + liga('acumula', 'Acumular quando eu falhar', 'O dia perdido fica pendente até você fazer ou dispensar.', x.acumula)
      + `<div data-se="acumula">${liga('limita', 'Limitar pendências', 'Só as mais recentes continuam na lista.', x.limite !== 0)}<div data-se="limita">${campo('Máximo de pendências', entrada('limite', x.limite || 3, 'type="number" inputmode="numeric" min="1" max="99"'))}</div></div>`
      + liga('lembrete', 'Lembrete no calendário', 'Precisa de um horário.', x.lembrete),
    le: f => ({ nome: f.get('nome'), area: f.get('area'), fase: f.get('fase'), dias: f.getAll('dias').map(Number), periodo: f.get('periodo'), hora: f.get('hora').slice(0, 5), meta: f.get('meta'), minimo: f.get('minimo'),
      acumula: f.has('acumula'), limite: f.has('limita') ? (+f.get('limite') || erroF('Máximo de pendências: use um número de 1 a 99')) : 0, lembrete: f.has('lembrete') })
  },
  tarefa: {
    html: x => campo('Nome', entrada('nome', x.nome, 'maxlength="120"')) + areas(x.area || 'rotina')
      + `<div class="dupla">${campo('Prazo', entrada('prazo', x.prazo, 'type="date"'))}${campo('Horário', entrada('hora', x.hora, 'type="time"'))}</div>`
      + ops('Prioridade', 'prioridade', Object.entries(PRIOR), x.prioridade || 'media')
      + campo('Detalhes', `<textarea name="detalhe" maxlength="1000">${esc(x.detalhe)}</textarea>`) + (x.feita ? campo('Anotação ao concluir', entrada('nota', x.nota, 'maxlength="1000"')) : '')
      + liga('lembrete', 'Lembrete no calendário', 'Precisa de um prazo. Sem horário, avisa às 9h.', x.lembrete),
    le: f => ({ nome: f.get('nome'), area: f.get('area'), prazo: f.get('prazo'), hora: f.get('hora').slice(0, 5), prioridade: f.get('prioridade'), detalhe: f.get('detalhe'), lembrete: f.has('lembrete') })
  },
  conta: {
    html: x => campo('Nome', entrada('nome', x.nome, 'maxlength="80" placeholder="ex.: Fatura do cartão"')) + campo('Valor (opcional)', entrada('valor', campoValor(x.valor), 'inputmode="decimal" placeholder="0,00"'), 'Se muda todo mês, deixe uma estimativa e ajuste em cada mês.')
      + campo('Primeiro vencimento', entrada('vencimento', x.vencimento, 'type="date"'), 'Deixe vazio se não tem vencimento fixo.') + liga('repete', 'Repete todo mês', '', x.id ? x.repete : true)
      + liga('lembrete', 'Lembrete no calendário', 'Avisa 2 dias antes, às 9h.', x.id ? x.lembrete : true),
    le: f => ({ nome: f.get('nome'), valor: leValor(f.get('valor')), vencimento: f.get('vencimento'), repete: f.has('repete'), lembrete: f.has('lembrete') })
  },
  marco: {
    html: x => campo('Nome', entrada('nome', x.nome, 'maxlength="80" placeholder="ex.: Prova escrita"')) + campo('Data', entrada('data', x.data, 'type="date"'))
      + ops('Tipo', 'tipo', [['prova', 'Prova'], ['marco', 'Etapa ou prazo']], x.tipo || 'prova') + '<p class="f p" style="margin-top:5px">A prova mais próxima aparece em Hoje, com a contagem de dias.</p>'
      + (x.id ? liga('feito', 'Concluída', '', x.feito) : '') + liga('lembrete', 'Lembrete no calendário', 'Avisa 1 dia antes, às 9h.', x.lembrete),
    le: f => ({ nome: f.get('nome'), data: f.get('data'), tipo: f.get('tipo'), lembrete: f.has('lembrete') })
  },
  embarque: { html: x => `<div class="dupla">${campo('Embarque', entrada('embarque', x.embarque, 'type="date"'))}${campo('Desembarque', entrada('desembarque', x.desembarque, 'type="date"'))}</div><p class="f p" style="margin-top:8px">No dia do desembarque já vale a rotina de folga.</p>`, le: f => ({ embarque: f.get('embarque'), desembarque: f.get('desembarque') }) },
  turno: { html: x => campo('Nome', entrada('nome', x.nome || 'Turno', 'maxlength="40"')) + `<div class="dupla">${campo('Início', entrada('ini', x.ini, 'type="time"'))}${campo('Fim', entrada('fim', x.fim, 'type="time"'))}</div>`, le: f => ({ nome: f.get('nome'), ini: f.get('ini').slice(0, 5), fim: f.get('fim').slice(0, 5) }) }
};
const erroF = m => { throw new Error(m); };
const lojaDe = tipo => tipo === 'turno' ? S.turnos : S[L.LISTAS[tipo]];
const acha = (tipo, id) => lojaDe(tipo).find(x => x.id === id);
function formulario(tipo, id) {
  const x = id ? acha(tipo, id) : null; if (id && !x) return;
  abreFolha(`${x ? 'Editar' : tipo === 'tarefa' || tipo === 'conta' || tipo === 'marco' ? 'Nova' : 'Novo'} ${TIPO[tipo]}`, FORM[tipo].html(x || {}) + (x ? `<div class="bts"><button type="button" class="bt per" data-a="exclui" data-tipo="${tipo}" data-id="${esc(id)}">Excluir ${TIPO[tipo]}</button></div>` : ''), {
    texto: x ? 'Salvar' : 'Adicionar',
    faz(f) {
      const d = FORM[tipo].le(f);
      if (x) { L.altera(S, tipo, x, d, hoje()); if (tipo === 'marco') x.feito = f.has('feito'); if (tipo === 'tarefa' && f.has('nota')) poeNota(x, f.get('nota')); }
      else L.cria(S, tipo, d, hoje());
      salva(); fecha(); pinta(); avisa(x ? 'Alteração salva' : `${TIPO[tipo].replace(/^./, c => c.toUpperCase())} adicionad${/^[htce]/.test(tipo) && !/^(tarefa|conta)$/.test(tipo) ? 'o' : 'a'}`);
    }
  });
  dependentes();
}
function dependentes() { folha.querySelectorAll('[data-se]').forEach(d => { d.hidden = !folha.querySelector(`[name=${d.dataset.se}]`).checked; }); }
const poeNota = (r, v) => { v = String(v).trim(); if (v) r.nota = v; else delete r.nota; };

function verHabito(id) {
  const h = acha('habito', id), H = hoje(); if (!h) return;
  const t = L.taxa(S, h, H), ini = L.soma(H, -28 - L.diaSemana(H));
  let cel = DIAS.map(d => `<span class="p">${d}</span>`).join('');
  for (let d = ini; d <= H; d = L.soma(d, 1)) {
    const r = L.regDe(S, h.id, d), e = L.esperado(S, h, d), c = L.feito(S, h, d) ? r.f : e ? 'nao' : '';
    cel += `<span class="${c}" aria-label="${curta(d)}: ${c === 'ok' ? 'feito' : c === 'min' ? 'fez o mínimo' : e ? (d === H ? 'ainda não' : 'não fez') : 'não previsto'}">${+d.slice(8)}</span>`;
  }
  const notas = Object.keys(S.registro).filter(d => S.registro[d][id] && S.registro[d][id].nota).sort().reverse().slice(0, 10);
  abreFolha(h.nome, `<div class="${h.area}"><p class="f">${AREA[h.area]}, ${listaDias(h.dias)}, ${FASES[h.fase].toLowerCase()}${h.hora ? ', às ' + h.hora : ''}</p>
    <div class="somas num"><p><b>${L.sequencia(S, h, H)}</b><span class="f p">vezes seguidas</span></p><p><b>${t.pct == null ? 'sem dados' : t.pct + '%'}</b><span class="f p">em 30 dias (${t.ok} de ${t.tot})</span></p></div>
    <div class="calend">${cel}</div><p class="f p" style="margin-top:8px">Cor cheia: feito. Cor clara: mínimo. Contorno: previsto e não feito.</p>
    ${notas.length ? `<h3 style="margin-top:18px">Anotações</h3>${notas.map(d => `<p style="margin-top:8px"><span class="f p">${curta(d)}</span><br>${esc(S.registro[d][id].nota)}</p>`).join('')}` : ''}
    <div class="bts"><button type="button" class="bt" data-a="edita" data-tipo="habito" data-id="${esc(id)}">Editar hábito</button></div></div>`);
}
function verConta(id, k) {
  const c = acha('conta', id), x = c && L.cobrancas(c, hoje()).find(y => y.chave === k); if (!x) return;
  abreFolha(c.nome, `<p class="f">${x.venc ? `Vencimento ${curta(x.venc)}` : 'Sem vencimento fixo'}${x.paga ? `, paga em ${curta(x.paga)}` : ''}</p>
    ${campo(c.repete ? 'Valor deste mês' : 'Valor', entrada('valor', campoValor(x.valor), 'inputmode="decimal" placeholder="0,00"'), c.repete ? 'Muda só esta cobrança.' : '')}
    ${campo('Pago em', entrada('paga', x.paga || '', 'type="date"'), 'Vazio: ainda não foi paga.')}
    <div class="bts"><button type="button" class="bt sec" data-a="edita" data-tipo="conta" data-id="${esc(id)}">Editar a conta</button></div>`, {
    texto: 'Salvar', faz(f) {
      const v = leValor(f.get('valor')), p = f.get('paga');
      if (v == null) delete c.valores[k]; else if (v !== L.cobrancas(c, hoje()).find(y => y.chave === k).valor) { if (c.repete) c.valores[k] = v; else { c.valor = v; delete c.valores[k]; } }
      if (p) c.pagas[k] = p; else delete c.pagas[k];
      salva(); fecha(); pinta(); avisa('Alteração salva');
    }
  });
}
function verFase() {
  const H = hoje(), f = L.faseEm(S, H), outra = f === 'bordo' ? 'folga' : 'bordo';
  abreFolha('Fase de hoje', `<p>Agora: <b>${FASE[f]}</b>.</p><p class="f" style="margin-top:6px">A troca manual vale até a próxima data da escala.</p>
    <div class="bts"><button type="button" class="bt" data-a="troca" data-v="${outra}">Mudar para ${FASE[outra].toLowerCase()}</button>${L.trocaAtiva(S, H) && S.embarques.length ? '<button type="button" class="bt sec" data-a="troca" data-v="auto">Voltar a seguir a escala</button>' : ''}</div>`);
}

/* ---------- arquivos ---------- */
async function entrega(nome, conteudo, tipo) {
  const arq = new File([conteudo], nome, { type: tipo });
  try {
    if (navigator.canShare && navigator.canShare({ files: [arq] })) { await navigator.share({ files: [arq] }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  return true;
}
let aoEscolher = null;
function escolheArquivo(fn) { aoEscolher = fn; const i = $('#arq'); i.value = ''; i.click(); }
$('#arq').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f || !aoEscolher) return;
  try { aoEscolher(await f.text()); } catch (er) { avisa(er instanceof SyntaxError ? 'Não consegui ler este arquivo. Escolha um backup .json do Minha Rotina.' : er.message); }
});
function restaura() {
  escolheArquivo(t => {
    const N = L.normaliza(JSON.parse(t));
    abreFolha('Restaurar backup', `<p>O arquivo tem ${plural(N.habitos.filter(h => !h.arquivado).length, 'hábito', 'hábitos')}, ${plural(N.tarefas.length, 'tarefa', 'tarefas')} e ${plural(N.contas.length, 'conta', 'contas')}.</p>${comecou ? '<p class="nota">Tudo que está no app agora será trocado pelo backup.</p>' : ''}`, {
      texto: 'Restaurar', faz() { fecha(); const antes = comecou; comecou = true; aba = 'hoje'; if (antes) muda(() => { S = N; }, 'Backup restaurado'); else { S = N; salva(); pinta(); } }
    });
  });
}
const valorTxt = (k, v) => v === '' || v == null ? 'vazio' : v === true ? 'sim' : v === false ? 'não' : k === 'dias' ? listaDias(v) : k === 'valor' ? reais(v) : L.ehData(v) ? curta(v) : k === 'area' ? AREA[v] : k === 'periodo' ? PERIODO[v] : k === 'fase' ? FASES[v] : k === 'prioridade' ? PRIOR[v] : k === 'limite' && !v ? 'sem limite' : v;
const ROTULO = { area: 'área', periodo: 'período', minimo: 'mínimo', limite: 'máximo de pendências' };
function revisaIA(t) {
  const lista = L.daIA(S, t, hoje()); if (!lista.length) throw new Error('A IA não sugeriu nenhuma mudança.');
  abreFolha('Sugestões da IA', '<p class="f">Desligue o que não quiser aplicar.</p>' + lista.map((m, i) => {
    const t = `${{ criar: 'Criar', alterar: 'Alterar', excluir: 'Excluir' }[m.acao] || 'Mudança'} ${TIPO[m.tipo] || ''}${m.nome ? ': ' + m.nome : ''}`;
    if (m.erro) return `<div class="muda"><p class="liga"><span>${esc(t)}<small class="ruim">Não dá para aplicar. ${esc(m.erro)}</small></span></p></div>`;
    return `<div class="muda"><label class="liga"><span><b>${esc(t)}</b>${m.motivo ? `<small>${esc(m.motivo)}</small>` : ''}</span><input type="checkbox" name="m" value="${i}" checked></label>${m.campos.length ? `<ul class="p">${m.campos.filter(c => c.k !== 'nome' || m.acao === 'alterar').map(c => `<li>${ROTULO[c.k] || c.k}: ${'de' in c ? esc(valorTxt(c.k, c.de)) + ' passa a ser ' : ''}<b>${esc(valorTxt(c.k, c.para))}</b></li>`).join('')}</ul>` : ''}</div>`;
  }).join(''), {
    texto: 'Aplicar selecionadas', faz(f) {
      const ids = f.getAll('m').map(Number); if (!ids.length) throw new Error('Deixe ligada pelo menos uma sugestão, ou toque em Fechar.');
      fecha(); muda(() => { L.aplicaIA(S, ids.map(i => lista[i]), hoje()); }, plural(ids.length, 'mudança aplicada', 'mudanças aplicadas'));
    }
  });
}

/* ---------- ações ---------- */
const ACAO = {
  aba(b) { aba = b.dataset.v; dia = hoje(); notaEm = null; pinta(); scrollTo(0, 0); },
  dia(b) { dia = b.dataset.d; notaEm = null; pinta(); },
  comeca(b) {
    const f = document.querySelector('#ini-fase input:checked').value, H = hoje();
    if (f === 'bordo') L.trocaFase(S, H, 'bordo');
    if (b.dataset.v === 'modelo') L.MODELO.forEach(m => L.cria(S, 'habito', m, H));
    comecou = true; salva(); pinta(); scrollTo(0, 0);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },
  'marca-h'(b) {
    const { id, d } = b.dataset, h = acha('habito', id), ch = `h:${id}:${d}`;
    if (L.feito(S, h, d)) { notaEm = null; muda(() => L.desmarca(S, id, d), 'Desmarcado'); return; }
    const outroDia = d !== dia; notaEm = outroDia ? null : ch;
    muda(() => L.marca(S, id, d, 'ok', hoje()), outroDia ? `${h.nome} de ${curta(d)} concluído` : '');
  },
  'marca-min'(b) { const { id, d } = b.dataset; notaEm = `h:${id}:${d}`; muda(() => L.marca(S, id, d, 'min', hoje())); },
  dispensa(b) { muda(() => L.marca(S, b.dataset.id, b.dataset.d, 'disp', hoje()), 'Pendência dispensada'); },
  'marca-t'(b) { const t = acha('tarefa', b.dataset.id); if (t.feita) { notaEm = null; muda(() => { t.feita = null; }, 'Tarefa reaberta'); } else { notaEm = 't:' + t.id; muda(() => { t.feita = hoje(); }); } },
  'marca-c'(b) { const c = acha('conta', b.dataset.id), k = b.dataset.k; muda(() => { if (c.pagas[k]) delete c.pagas[k]; else c.pagas[k] = hoje(); }, c.pagas[k] ? `${c.nome} voltou para a lista` : `${c.nome} paga`); },
  'ver-habito': b => verHabito(b.dataset.id),
  'ver-conta': b => verConta(b.dataset.id, b.dataset.k),
  edita: b => formulario(b.dataset.tipo, b.dataset.id),
  cria: b => formulario(b.dataset.tipo),
  novo() {
    const t = { habitos: 'habito', tarefas: 'tarefa', contas: 'conta' }[aba]; if (t) return formulario(t);
    abreFolha('Adicionar', [['tarefa', 'Tarefa', 'Uma pendência, com ou sem prazo'], ['habito', 'Hábito', 'Algo que se repete na semana'], ['conta', 'Conta', 'Fatura ou conta a pagar'], ['marco', 'Data importante', 'Prova, inscrição ou outra etapa']]
      .map(([k, n, d]) => `<button type="button" class="linha" data-a="cria" data-tipo="${k}"><span><b>${n}</b><br><span class="f p">${d}</span></span></button>`).join(''));
  },
  exclui(b) { const { tipo, id } = b.dataset; fecha(); muda(() => L.exclui(S, tipo, acha(tipo, id), hoje()), 'Excluído'); },
  fase: verFase,
  troca(b) { fecha(); const v = b.dataset.v; muda(() => L.trocaFase(S, hoje(), v), v === 'auto' ? 'Seguindo a escala' : `Fase: ${FASE[v].toLowerCase()}`); },
  fecha,
  async backup() { if (await entrega(`minha-rotina-backup-${hoje()}.json`, JSON.stringify(S), 'application/json')) avisa('Backup gerado'); },
  restaura,
  async lembretes() {
    const H = hoje(), n = L.eventos(S, H).length;
    if (!n) return avisa('Nenhum item com lembrete ligado. Ligue o lembrete ao editar um hábito, tarefa ou conta.');
    abreFolha('Exportar lembretes', `<p>${plural(n, 'aviso pronto', 'avisos prontos')} para o calendário.</p><ol style="padding-left:22px"><li>No app Calendário, crie um calendário chamado <b>Rotina</b>.</li><li>Toque em Gerar arquivo e abra o arquivo no Calendário. Se essa opção não aparecer, envie o arquivo para o seu e-mail e abra por lá.</li><li>Escolha <b>Adicionar tudo</b> e o calendário Rotina.</li></ol><p class="nota">Para atualizar depois, apague o calendário Rotina, crie de novo e repita. Assim nada fica duplicado.</p>`, {
      texto: 'Gerar arquivo', async faz() { if (await entrega('minha-rotina-lembretes.ics', L.ics(S, H), 'text/calendar')) { S.cfg.lembretesEm = H; S.cfg.lembretesResumo = L.resumoLembretes(S); salva(); fecha(); pinta(); avisa('Arquivo de lembretes gerado'); } }
    });
  },
  async 'ia-envia'() { if (await entrega(`minha-rotina-${hoje()}.txt`, L.paraIA(S, hoje(), S.cfg.iaValores), 'text/plain')) avisa('Arquivo para a IA gerado'); },
  'ia-recebe'() {
    abreFolha('Receber da IA', `<p class="f">Escolha o arquivo que a IA devolveu ou cole a resposta dela.</p><div class="bts"><button type="button" class="bt sec" data-a="ia-arquivo">Escolher arquivo</button></div>${campo('Resposta da IA', '<textarea name="t"></textarea>')}`, { texto: 'Ver sugestões', faz: f => revisaIA(f.get('t')) });
  },
  'ia-arquivo'() { escolheArquivo(revisaIA); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && ACAO[b.dataset.a]) ACAO[b.dataset.a](b); });
document.addEventListener('change', e => {
  const t = e.target;
  if (folha.contains(t)) return dependentes();
  if (t.dataset.cfg) { S.cfg[t.dataset.cfg] = t.type === 'checkbox' ? t.checked : t.value; salva(); tema(); }
});
// anotação: salva enquanto digita, sem redesenhar a tela
document.addEventListener('input', e => {
  const t = e.target; if (!('nota' in t.dataset)) return;
  const r = t.dataset.tipo === 'h' ? L.regDe(S, t.dataset.id, t.dataset.d) : acha('tarefa', t.dataset.id);
  if (r) { poeNota(r, t.value); salva(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && 'nota' in e.target.dataset) { notaEm = null; pinta(); } });

/* virada do dia e tema, ao voltar para o app ou com ele aberto */
function confere() {
  const H = hoje();
  if (H !== diaAberto) { if (dia === diaAberto) dia = H; diaAberto = H; notaEm = null; if (!folha.open) pinta(); }
  tema();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(); });
setInterval(confere, 60000);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', tema);

let recarregar = false;
(async () => {
  try {
    db = await abre();
    const g = await le('estado');
    if (g) { S = g; comecou = true; }
  } catch (e) { $('#tela').innerHTML = '<p class="vazio">Não consegui abrir os dados deste aparelho. Feche o app e abra de novo; se estiver em aba privada, use uma aba normal.</p>'; return; }
  pinta();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const tinha = !!(await navigator.serviceWorker.getRegistration('./').catch(() => null))?.active?.scriptURL.includes('/rotina/');
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!tinha) return; if (folha.open) recarregar = true; else location.reload(); });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
})();
