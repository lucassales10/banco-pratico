/* Buraco — telas. As regras estão em logica.js e o texto das lições em licoes.js. */
{
const VERSAO = '1.0.0', B = Buraco, CHAVE = 'buraco1';
const $ = q => document.querySelector(q), tela = $('#tela'), folha = $('#folha');
const NOMES = { 2: ['Você', 'Beto'], 4: ['Você', 'Beto', 'Nina', 'Duda'] };
const CASA = [1, 2, 3];

/* ---------- o que fica guardado no aparelho ---------- */
const padrao = { licoes: {}, conf: { n: 2, modo: 'aberto', meta: 0, treino: true, ritmo: 'calmo' }, partida: null, vit: 0, der: 0 };
let D = { ...padrao };
try { const x = JSON.parse(localStorage.getItem(CHAVE)); if (x) D = { ...padrao, ...x, conf: { ...padrao.conf, ...x.conf } }; } catch (e) { /* sem armazenamento: joga do mesmo jeito */ }
const grava = () => { try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { /* idem */ } };

// estado da tela (não vai para o armazenamento)
let V = { tela: 'aprender', licao: null, passo: 0, sel: [], resp: null, erradas: [], erros: 0, fala: null, dica: null, conf: null, ultima: [], recentes: [], desfaz: [], recap: [] };
let relogio = 0;

/* ---------- desenhos ---------- */
const naipeSvg = (n, k) => `<svg class="${k}" aria-hidden="true"><use href="#n${n}"/></svg>`;
function carta(c, { tag = 'span', cls = '', vale = '', at = '' } = {}) {
  const n = B.naipe(c), nome = `${B.letra(B.num(c))} de ${B.NAIPES[n]}`;
  const rot = tag === 'button' ? `type="button" aria-label="${nome}"` : `role="img" aria-label="${nome}${vale ? `, vale ${vale}` : ''}"`;
  return `<${tag} class="c ${n % 2 ? 'v' : ''} ${cls}" ${rot} ${at}><b>${B.letra(B.num(c))}</b>${naipeSvg(n, 'n')}${naipeSvg(n, 'g')}${vale ? `<em>${vale}</em>` : ''}</${tag}>`;
}
const costas = (cls = '') => `<span class="c costas ${cls}" aria-hidden="true"></span>`;
const jogoHtml = (j, rec = []) => `<span class="j">${j.cartas.map((c, i) => carta(c, { cls: rec.includes(c) ? 'rec' : '', vale: i === j.cur ? B.letra(j.ini + i) + B.SIMB[j.naipe] : '' })).join('')}</span>`;
const cartas = t => t.split(' ').map(B.lerCarta);

const ROSTO = {
  zuzu: ['#ffd45e', '#e7b48f', '<path d="M13 30c0-13 8-20 19-20s19 7 19 20l-4 4c-2-9-8-13-15-13s-13 4-15 13z" fill="#e9eaec"/><circle cx="32" cy="9" r="7" fill="#e9eaec"/><g fill="none" stroke="#17191c" stroke-width="2"><circle cx="24" cy="33" r="6"/><circle cx="40" cy="33" r="6"/><path d="M30 33h4"/></g>', '#cf2a27'],
  Beto: ['#f2a65a', '#c98a5e', '<path d="M15 28c-1-11 7-17 17-17s18 6 17 17c-4-6-9-8-17-8s-13 2-17 8z" fill="#2a1a12"/><path d="M23 42c3-3 6-2 9 0 3-2 6-3 9 0-3 3-6 3-9 1-3 2-6 2-9-1z" fill="#2a1a12"/>', '#23407a'],
  Nina: ['#bfe3d0', '#8a5637', '<path d="M12 42c-5-20 6-32 20-32s25 12 20 32c-3-4-4-9-5-15-6 0-12-2-16-6-3 4-8 6-14 6-1 6-2 11-5 15z" fill="#1c1210"/><circle cx="14" cy="42" r="2.500" fill="#ffd45e"/><circle cx="50" cy="42" r="2.500" fill="#ffd45e"/>', '#e0567a'],
  Duda: ['#d9c8f0', '#f0c4a4', '<path d="M14 34c-2-15 7-24 18-24s20 9 18 24l-4-8c-8 0-16-2-21-6-1 4-4 7-8 8z" fill="#a8482a"/>', '#0b6b3a'],
};
function avatar(k) {
  const [fundo, pele, extra, roupa] = ROSTO[k];
  return `<svg class="avatar" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${fundo}"/><path d="M8 64c2-11 12-15 24-15s22 4 24 15z" fill="${roupa}"/><path d="M26 42h12v9c-3 4-9 4-12 0z" fill="${pele}"/><ellipse cx="32" cy="32" rx="15" ry="17" fill="${pele}"/><circle cx="25" cy="33" r="2" fill="#17191c"/><circle cx="39" cy="33" r="2" fill="#17191c"/>${k === 'Beto' ? '' : '<path d="M27 41c3 3 7 3 10 0" fill="none" stroke="#17191c" stroke-width="2" stroke-linecap="round"/>'}${extra}</svg>`;
}
const I = { x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', volta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3"/></svg>', ajuda: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .600-1.500 1.200-1.500 2.400M12 18v.01"/></svg>' };

/* ---------- aprender ---------- */
const proxima = () => LICOES.findIndex(l => !D.licoes[l.id]);
function telaAprender() {
  const k = proxima(), feitas = LICOES.filter(l => D.licoes[l.id]).length;
  const leque = cartas('4C 5C 6C 7C 8C 9C 10C');
  return `<header class="capa"><div class="larg"><div>
      <h1>Aprenda a jogar buraco</h1>
      <p>${feitas === LICOES.length ? 'Você terminou as lições. Agora é treinar na mesa.' : 'Dona Zuzu ensina em 11 lições curtas, cada uma com exemplo resolvido. Depois você joga com ela do lado.'}</p>
      <div class="bts">${k >= 0 ? `<button class="bt p" data-a="licao" data-v="${k}">${feitas ? 'Continuar as lições' : 'Começar a primeira lição'}</button><button class="bt" data-a="aba" data-v="jogar">Jogar</button>` : '<button class="bt p" data-a="aba" data-v="jogar">Jogar uma partida</button>'}</div>
    </div><div class="leque" role="img" aria-label="Uma canastra limpa: do 4 ao 10 de copas">${leque.map((c, i) => `<span class="c v" style="--i:${i - 3}" aria-hidden="true"><b>${B.letra(B.num(c))}</b>${naipeSvg(3, 'n')}${naipeSvg(3, 'g')}</span>`).join('')}</div></div></header>
  <main class="papel"><div class="larg"><h2>Lições</h2><ol class="trilha">${LICOES.map((l, i) => `<li><button class="${D.licoes[l.id] ? 'feita' : i === k ? 'atual' : ''}" data-a="licao" data-v="${i}" id="l${i}"><i>${D.licoes[l.id] ? I.ok : i + 1}</i><div><b>${l.nome}</b><span>${l.sub}${D.licoes[l.id] ? ', feita' : ''}</span></div></button></li>`).join('')}</ol></div></main>`;
}

function figura(f) {
  const cs = cartas(f.c);
  return `<figure>${f.jogo ? jogoHtml(B.arrumar(cs)) : `<div class="soltas">${cs.map(c => carta(c)).join('')}</div>`}${f.leg ? `<figcaption>${f.leg}</figcaption>` : ''}</figure>`;
}
function telaLicao() {
  const l = LICOES[V.licao], p = l.passos[V.passo], certo = V.resp && V.resp.certo, ultimo = V.passo === l.passos.length - 1;
  let corpo = `<h1>${p.h}</h1>${(p.p || []).map(x => `<p>${x}</p>`).join('')}`, pe = '';
  if (p.mesa) corpo += `<div class="figs"><figure class="miniatura"><div>${costas()}<span>Monte</span></div><div>${carta(B.lerCarta('9O'))}<span>Lixo</span></div><div><div class="par">${costas()}${costas()}</div><span>Mortos</span></div></figure></div>`;
  if (p.figs) corpo += `<div class="figs">${p.figs.map(figura).join('')}</div>`;
  if (p.lista) corpo += `<ul class="lista">${p.lista.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ul>`;
  if (p.ordem) corpo += `<ol class="lista">${p.ordem.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ol>`;
  if (p.conta) corpo += `<table class="conta">${p.conta.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${p.conta.reduce((t, x) => t + x[1], 0)}</td></tr></table>`;
  if (p.fim) corpo += `<p>${p.fim}</p>`;
  if (p.t === 'pergunta') corpo += `<div class="ops">${p.ops.map((o, i) => `<button id="o${i}" data-a="responde" data-v="${i}" class="${certo && i === p.certa ? 'certa' : V.erradas.includes(i) ? 'errada' : ''}" ${certo || V.erradas.includes(i) ? 'disabled' : ''}>${o}</button>`).join('')}</div>`;
  if (p.t === 'montar' || p.t === 'descarte') {
    const mao = cartas(p.mao), usa = p.t === 'montar' && certo ? cartas(p.resposta) : [];
    const na = p.t === 'montar' ? [...(p.base ? cartas(p.base) : []), ...usa] : cartas(p.deles);
    corpo += `<div class="escolha">${na.length ? `<div><p>${p.t === 'montar' ? 'Na mesa' : 'Jogo deles'}</p><div class="meld" style="margin-top:8px">${jogoHtml(B.arrumar(na), usa)}</div></div>` : ''}
      ${p.nosso ? `<div><p>Jogo da sua dupla</p><div class="meld" style="margin-top:8px">${jogoHtml(B.arrumar(cartas(p.nosso)))}</div></div>` : ''}
      <div><p>Sua mão</p><div class="soltas">${mao.filter(c => !usa.includes(c)).map(c => carta(c, { tag: 'button', at: `id="c${c}" data-a="pega" data-v="${c}" aria-pressed="${V.sel.includes(c)}" ${certo ? 'disabled' : ''}` })).join('')}</div></div></div>`;
  }
  if (V.resp) pe += `<div class="resp" role="status">${avatar('zuzu')}<div><b>${V.resp.titulo}</b>${V.resp.txt}</div></div>`;
  const segue = p.t === 'ler' || certo;
  if (!segue && V.erros >= 2 && p.t !== 'pergunta') pe += `<div class="bts" style="margin:0 0 10px"><button class="bt" id="ver" data-a="ver">Ver a resposta</button></div>`;
  if (segue) pe += `<button class="bt p" id="segue" data-a="segue">${ultimo ? (V.licao === LICOES.length - 1 ? 'Terminar e jogar' : 'Terminar a lição') : 'Continuar'}</button>`;
  else if (p.t !== 'pergunta') pe += `<button class="bt p" id="confere" data-a="confere">${p.t === 'montar' ? 'Conferir' : 'Descartar esta'}</button>`;
  return `<div class="licao"><header class="lt"><div class="larg"><button class="volta" data-a="sai-licao" aria-label="Sair da lição">${I.x}</button><div><b>${V.licao + 1}. ${l.nome}</b><div class="barra" role="img" aria-label="Passo ${V.passo + 1} de ${l.passos.length}">${l.passos.map((_, i) => `<i class="${i <= V.passo ? 'f' : ''}"></i>`).join('')}</div></div></div></header>
    <main class="lm"><div class="larg">${corpo}</div></main>${pe ? `<div class="lp"><div class="larg">${pe}</div></div>` : ''}</div>`;
}
function abrePasso(l, k) { V.licao = l; V.passo = k; V.sel = []; V.resp = null; V.erradas = []; V.erros = 0; scrollTo(0, 0); }
function confere() {
  const p = LICOES[V.licao].passos[V.passo], certo = { certo: true, titulo: 'Certo.', txt: p.porque }, nao = txt => { V.erros++; V.resp = { titulo: 'Ainda não.', txt }; };
  if (p.t === 'descarte') {
    if (V.sel.length !== 1) return nao('Escolha uma carta para descartar.');
    const k = p.mao.split(' ').find(t => B.lerCarta(t) === V.sel[0]);
    return k === p.certa ? (V.resp = certo) : nao(p.erros[k]);
  }
  const base = p.base ? cartas(p.base) : [], j = B.arrumar([...base, ...V.sel]);
  if (!V.sel.length) return nao('Toque nas cartas da mão para escolher.');
  if (!j) return nao(base.length ? `${B.lista(V.sel.map(B.curto))} não encaixa na sequência. Ela vai de ${B.nomeJogo(B.arrumar(base))}.` : B.explicar(V.sel));
  if (p.limpa && j.cur >= 0) return nao('Fecha a canastra, mas com curinga ela fica suja: 100 pontos. Procure a carta natural.');
  if (V.sel.length < cartas(p.resposta).length) return nao('Essa entra. Tem mais uma na mão que também encaixa.');
  V.resp = certo;
}

/* ---------- escolher partida ---------- */
const seg = (k, ops) => `<div class="seg">${ops.map(([v, t]) => `<button id="s-${k}-${v}" data-a="conf" data-k="${k}" data-v="${v}" aria-pressed="${String(D.conf[k]) === String(v)}">${t}</button>`).join('')}</div>`;
function telaJogar() {
  const P = D.partida && !D.partida.acabou && D.partida, c = D.conf;
  return `<header class="simples"><div class="larg estreito"><h1>Jogar</h1><p>${D.vit + D.der ? `Você venceu ${D.vit} de ${D.vit + D.der} ${D.vit + D.der === 1 ? 'partida' : 'partidas'}.` : 'Contra o computador, no seu tempo.'}</p></div></header>
  <main class="papel"><div class="larg estreito">
    ${P ? `<h2>Partida em andamento</h2><p class="dica">Rodada ${P.rodada}. ${P.n === 2 ? 'Você' : 'Nós'} ${pt(P.total[0])}, ${P.n === 2 ? 'Beto' : 'eles'} ${pt(P.total[1])}.</p><div class="bts"><button class="bt p" id="continua" data-a="continua">Continuar partida</button></div>` : ''}
    <h2 ${P ? 'style="margin-top:34px"' : ''}>Partida nova</h2>
    <fieldset class="grupo"><legend>Quem joga</legend>${seg('n', [[2, 'Você e Beto'], [4, 'Duas duplas']])}<p class="dica">${c.n === 4 ? 'Nina é sua parceira, contra Beto e Duda. Os jogos dela na mesa também são seus.' : 'Mais simples para começar: um contra um.'}</p></fieldset>
    <fieldset class="grupo"><legend>Lixo</legend>${seg('modo', [['aberto', 'Aberto'], ['fechado', 'Fechado']])}<p class="dica">${c.modo === 'aberto' ? 'Todas as cartas à vista. Você leva a pilha quando quiser. Melhor para aprender.' : 'Só a carta de cima aparece, e você precisa usá-la na hora para levar a pilha.'}</p></fieldset>
    <fieldset class="grupo"><legend>Até quantos pontos</legend>${seg('meta', [[0, 'Uma rodada'], [1000, '1.000'], [2000, '2.000']])}</fieldset>
    <fieldset class="grupo"><legend>Dona Zuzu do lado</legend>${seg('treino', [[true, 'Sim'], [false, 'Não']])}<p class="dica">${c.treino ? 'Ela mostra onde a carta encaixa e avisa antes de um descarte ruim.' : 'Você joga por conta própria. O botão de dica continua na mesa.'}</p></fieldset>
    <fieldset class="grupo"><legend>Ritmo dos outros</legend>${seg('ritmo', [['calmo', 'Calmo'], ['rapido', 'Rápido']])}</fieldset>
    <div class="bts"><button class="bt p" id="nova" data-a="nova">Dar as cartas</button></div>
    <p class="dica" style="margin-top:28px">Versão ${VERSAO}</p>
  </div></main>`;
}

function telaRegras() {
  const fig = (c, leg, jogo = true) => figura({ c, leg, jogo });
  return `<header class="simples"><div class="larg"><h1>Regras</h1><p>As que valem neste jogo, para consultar.</p></div></header><main class="papel" style="padding-top:6px"><div class="larg regras">
    <section class="regra"><h3>Valor das cartas</h3><table class="conta" style="font-size:17px"><tr><td>3, 4, 5, 6, 7</td><td>5</td></tr><tr><td>8, 9, 10, J, Q, K</td><td>10</td></tr><tr><td>2 (curinga)</td><td>10</td></tr><tr><td>Ás</td><td>15</td></tr></table></section>
    <section class="regra"><h3>Bônus e descontos</h3><table class="conta" style="font-size:17px"><tr><td>Canastra limpa, 7 a 12 cartas</td><td>200</td></tr><tr><td>Canastra suja</td><td>100</td></tr><tr><td>13 cartas, limpa</td><td>500</td></tr><tr><td>De ás a ás, limpa</td><td>1.000</td></tr><tr><td>Batida</td><td>100</td></tr><tr><td>Não pegou o morto</td><td>−100</td></tr><tr><td>Cartas que sobraram na mão</td><td>− o valor</td></tr></table></section>
    <section class="regra"><h3>Jogos que valem</h3><p>Sequência de 3 ou mais cartas do mesmo naipe, com no máximo um curinga. Trinca não vale. O ás fica antes do 2 ou depois do K.</p>${fig('5O 2P 7O', 'O 2 no lugar que falta')}</section>
    <section class="regra"><h3>Limpar um jogo</h3><p>O 2 do mesmo naipe volta a ser carta comum quando chega ao lugar dele, entre o ás e o 3. A canastra passa de suja a limpa.</p>${fig('AE 2E 3E 4E 5E 6E 7E', 'Limpa, mesmo com o 2♠')}</section>
    <section class="regra"><h3>A vez</h3><ul><li>Compre uma carta do monte ou leve o lixo inteiro.</li><li>Baixe jogos novos ou junte cartas aos da sua dupla, se quiser.</li><li>Descarte uma carta.</li><li>Se o lixo tinha uma carta só e você levou, não pode devolver a mesma.</li></ul></section>
    <section class="regra"><h3>Morto</h3><ul><li>Cada dupla tem direito a um, quando um dos dois esvaziar a mão.</li><li>Baixou tudo: pega o morto e continua jogando.</li><li>Descartou a última: pega o morto e joga na próxima vez.</li></ul></section>
    <section class="regra"><h3>Bater</h3><p>A dupla precisa ter pegado o morto e ter uma canastra limpa. Sem isso, guarde pelo menos uma carta depois do descarte.</p></section>
    <section class="regra"><h3>Quando o monte acaba</h3><p>Um morto que ninguém pegou vira o novo monte, e aí ninguém perde os 100 pontos. Sem morto, a rodada termina.</p></section>
    <section class="regra"><h3>O que muda de mesa para mesa</h3><ul><li>Lixo aberto ou fechado. Aqui você escolhe.</li><li>Algumas mesas usam o curingão (joker) e aceitam trinca no fechado.</li><li>Em algumas dá para bater com canastra suja.</li><li>As canastras de 500 e 1.000 nem sempre contam.</li></ul><p>Antes de jogar com outras pessoas, combine esses quatro pontos.</p></section>
  </div></main>`;
}

/* ---------- mesa ---------- */
const S = () => D.partida.s;
const pt = n => n.toLocaleString('pt-BR').replace('-', '−');
const minha = () => S().vez === 0 && S().fase !== 'fim';
function novaRodada(inicia) {
  const P = D.partida;
  P.s = B.nova({ modo: P.modo, n: P.n, inicia });
  P.inicia = inicia; P.contada = false;
  limpaMesa(); grava();
}
function limpaMesa() { V.sel = []; V.fala = V.dica = V.conf = null; V.ultima = []; V.recentes = []; V.desfaz = []; V.recap = []; }

const TXT = {
  monte: () => 'comprou do monte', lixo: e => `levou o lixo (${e.qtd} ${e.qtd === 1 ? 'carta' : 'cartas'})`, baixar: e => `baixou ${B.arrumar(e.ids).cartas.map(B.curto).join(' ')}`,
  juntar: e => `juntou ${B.lista(e.ids.map(B.curto))}`, descartar: e => `descartou ${B.curto(e.ids[0])}`, morto: () => 'pegou o morto', bateu: () => 'bateu',
  canastra: e => `fechou canastra ${e.tipo === 'suja' ? 'suja' : 'limpa'}`,
};
function joga(a) { // devolve a mensagem de erro, se houver
  const antes = S(), r = B.aplicar(antes, a), eu = antes.vez === 0;
  if (!r.ok) return r.erro;
  const p = antes.vez, rec = r.ev.flatMap(e => e.ids && e.t !== 'descartar' ? e.ids : []);
  if (r.ev[0].t === 'lixo' && antes.modo === 'fechado') rec.push(antes.lixo[antes.lixo.length - 1], ...(a.ids || []));
  D.partida.s = r.s; V.sel = []; V.dica = V.conf = null;
  if (antes.fase === 'comprar') V.recentes = [];
  V.recentes = [...V.recentes, ...rec];
  if (eu) {
    if (antes.fase === 'comprar') { V.recap = []; V.desfaz = []; }
    else if (r.ev.some(e => ['morto', 'descartar'].includes(e.t))) V.desfaz = [];
    else V.desfaz.push(antes);
    V.fala = reacao(r.ev);
  } else {
    let q = V.recap.find(x => x.p === p);
    if (!q) V.recap.push(q = { p, f: [] });
    r.ev.forEach(e => TXT[e.t] && q.f.push(TXT[e.t](e)));
    V.fala = null;
  }
  const virou = r.ev.find(e => e.t === 'virou');
  if (virou) V.recap.push({ txt: 'O monte acabou. Um morto virou o novo monte.' });
  grava();
  return null;
}
function reacao(ev) {
  const m = ev.find(e => e.t === 'morto'), c = ev.find(e => e.t === 'canastra');
  if (m) return m.direto ? 'Morto direto. Você recebeu 11 cartas e continua: baixe o que der e depois descarte.' : 'Você pegou o morto. Essas 11 cartas entram em jogo na sua próxima vez.';
  if (c) return c.tipo === 'suja' ? 'Canastra suja: 100 pontos. Para bater ainda é preciso uma limpa.' : `Canastra limpa: ${B.canastra(S().jogos[0].filter(B.ehLimpa).pop()).pontos} pontos. ${B.temMorto(S(), 0) ? 'Para bater falta pegar o morto.' : 'Agora é acabar com as cartas da mão para bater.'}`;
  return null;
}
function anda() { // vez do computador
  clearTimeout(relogio);
  if (V.tela !== 'mesa' || !D.partida) return;
  const s = S();
  if (s.fase === 'fim') return fimRodada();
  if (s.vez === 0) return;
  relogio = setTimeout(() => {
    const a = B.sugerir(S());
    const erro = joga(a);
    if (erro) throw new Error(erro);
    desenha(); anda();
  }, D.conf.ritmo === 'rapido' ? 280 : s.fase === 'comprar' ? 1000 : 850);
}

const recapHtml = () => V.recap.map(q => `<p>${q.txt || `<b>${NOMES[S().n][q.p]}</b> ${B.lista(q.f)}.`}</p>`).join('');
function falaMesa() {
  const s = S(), t = D.conf.treino;
  if (V.conf) return { txt: `<p>${V.conf.txt}</p>`, bts: `<button class="p" id="escolhe" data-a="escolhe">Escolher outra</button><button id="mesmo" data-a="mesmo">${V.conf.sim}</button>` };
  if (V.dica) return { txt: `<p>${V.dica.motivo}</p>`, bts: '<button class="p" id="faz" data-a="faz">Fazer essa jogada</button><button id="nao" data-a="nao">Eu decido</button>' };
  if (V.fala) return { txt: `<p>${V.fala}</p>` };
  if (!minha()) return { txt: recapHtml() || `<p>${NOMES[s.n][s.vez]} começa.</p>` };
  if (s.fase === 'comprar') return { txt: `${recapHtml()}<p>Sua vez. ${!s.lixo.length ? 'Compre do monte.' : s.modo === 'aberto' ? 'Compre do monte ou leve o lixo.' : t ? `Compre do monte ou, se usar o ${B.curto(s.lixo[s.lixo.length - 1])} agora, leve o lixo.` : 'Compre do monte ou leve o lixo.'}</p>` };
  const falta = [!s.pegou[0] && s.mortos.length && 'pegar o morto', !B.temLimpa(s, 0) && 'fazer uma canastra limpa'].filter(Boolean);
  if (t && V.sel.length && s.jogos[0].some((_, k) => cabe(k))) return { txt: '<p>Toque no jogo marcado para juntar.</p>' };
  if (t && V.sel.length > 2 && !B.arrumar(V.sel)) return { txt: `<p>${B.explicar(V.sel)}</p>` };
  return { txt: `<p>Baixe jogos, se tiver, e descarte uma carta.${t ? ` ${falta.length ? `Para bater falta ${B.lista(falta)}.` : 'Você já pode bater: é só acabar com as cartas.'}` : ''}</p>` };
}
const cabe = k => { const j = S().jogos[0][k], r = V.sel.length && B.arrumar([...j.cartas, ...V.sel]); return Boolean(r); };

function lado(t) {
  const s = S(), js = s.jogos[t], c = B.contar(s)[t], livre = t === 0 && minha() && s.fase === 'jogar';
  return `<section><h2>${s.n === 2 ? (t ? 'Jogos do Beto' : 'Seus jogos') : t ? 'Jogos deles' : 'Nossos jogos'}<span>${c.mesa + c.bonus} pontos</span></h2><div class="melds">${js.map((j, k) => {
    const x = B.canastra(j), tag = livre ? 'button' : 'div';
    return `<${tag} class="meld ${livre && D.conf.treino && cabe(k) ? 'cabe' : ''}" ${livre ? `id="j${k}" data-a="junta" data-v="${k}" aria-label="Juntar ao jogo de ${B.nomeJogo(j)}"` : ''}>${jogoHtml(j, V.recentes)}${x ? `<small>${x.tipo === 'suja' ? 'Suja' : 'Limpa'}, ${x.pontos.toLocaleString('pt-BR')}</small>` : ''}</${tag}>`;
  }).join('') || `<p class="nada">${t ? 'Nada na mesa ainda.' : 'Nenhum jogo ainda. Junte 3 cartas seguidas do mesmo naipe.'}</p>`}</div></section>`;
}
function telaMesa() {
  const P = D.partida, s = S(), eu = minha(), compra = eu && s.fase === 'comprar', joga_ = eu && s.fase === 'jogar', f = falaMesa(), nomes = NOMES[s.n], d = V.dica;
  const baixa = joga_ && V.sel.length > 2 && B.arrumar(V.sel), gente = CASA.filter(p => p < s.n);
  return `<div class="jogo">
    <header class="placar"><button class="ic" data-a="sai-mesa" aria-label="Sair da mesa">${I.x}</button><p><span>${s.n === 2 ? 'Você' : 'Nós'}<b>${pt(P.total[0])}</b></span><span>${s.n === 2 ? 'Beto' : 'Eles'}<b>${pt(P.total[1])}</b></span></p><button class="ic" data-a="cola" aria-label="Consultar as regras">${I.ajuda}</button></header>
    <div class="gente">${gente.map(p => `<div class="${s.vez === p && s.fase !== 'fim' ? 'vez' : ''}">${avatar(nomes[p])}<span><b>${nomes[p]}</b>${s.n === 4 && p === 2 ? 'parceira, ' : ''}${s.maos[p].length} ${s.maos[p].length === 1 ? 'carta' : 'cartas'}</span></div>`).join('')}</div>
    <div class="mesa" id="mesa">
      <div class="centro">
        <button class="pilha monte ${compra ? 'pode' : ''}" id="monte" data-a="monte" ${compra ? '' : 'disabled'} aria-label="Comprar do monte, ${s.monte.length} cartas">${s.monte.length ? costas() : '<div class="vazia">Fim</div>'}<span>Monte, ${s.monte.length}</span></button>
        <button class="pilha lixo ${compra && s.lixo.length ? 'pode' : ''}" id="lixo" data-a="lixo" ${compra && s.lixo.length ? '' : 'disabled'} aria-label="Levar o lixo, ${s.lixo.length} cartas${s.lixo.length ? `, em cima ${B.curto(s.lixo[s.lixo.length - 1])}` : ''}">${s.lixo.length ? `<div class="tira" id="tira">${(s.modo === 'aberto' ? s.lixo : s.lixo.slice(-1)).map(c => carta(c)).join('')}</div>` : '<div class="vazia">Lixo vazio</div>'}<span>Lixo, ${s.lixo.length}</span></button>
        <div class="pilha">${s.mortos.length ? `<div class="par">${s.mortos.map(() => costas()).join('')}</div>` : '<div class="vazia" style="width:60px">Fim</div>'}<span>${s.mortos.length === 1 ? 'Morto, 1' : `Mortos, ${s.mortos.length}`}</span></div>
      </div>
      <div class="lados">${lado(0)}${lado(1)}</div>
    </div>
    <div class="fala" role="status">${avatar('zuzu')}<div>${f.txt}${f.bts ? `<div class="av2">${f.bts}</div>` : ''}</div></div>
    <div class="mao" id="mao" role="group" aria-label="Sua mão">${B.ordemMao(s.maos[0]).map(c => carta(c, { tag: 'button', cls: `${s.novas.includes(c) && s.vez === 0 ? 'nova' : ''} ${d && (d.ids || []).includes(c) ? 'dica-c' : ''}`, at: `id="c${c}" data-a="pega" data-v="${c}" aria-pressed="${V.sel.includes(c)}"` })).join('')}</div>
    <div class="acoes">${s.fase === 'fim' ? '<button class="bt p larga" id="placar" data-a="ver-placar">Ver a contagem</button>' : !eu ? `<div class="larga">Vez de ${nomes[s.vez]}</div>`
      : compra ? `<button class="bt ${s.lixo.length ? '' : 'p'}" id="b1" data-a="monte">Monte</button><button class="bt" id="b2" data-a="lixo">Levar o lixo</button><button class="bt" id="b3" data-a="dica">Dica</button>`
      : `<button class="bt ${baixa ? 'p' : ''}" id="b1" data-a="baixa">Baixar jogo</button><button class="bt ${V.sel.length === 1 ? 'p' : ''}" id="b2" data-a="descarta">Descartar</button><button class="bt" id="b3" data-a="dica">Dica</button><button class="bt" id="b4" data-a="desfaz" aria-label="Desfazer a última jogada" ${V.desfaz.length ? '' : 'disabled'}><span class="ic" style="width:26px;height:26px;background:none">${I.volta}</span></button>`}</div>
  </div>`;
}
function ajusta() { // aperta as cartas da mão e do lixo para caber na largura
  const m = $('#mao');
  if (m && m.children.length) {
    const est = getComputedStyle(m), larg = m.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight), w = m.children[0].offsetWidth, n = m.children.length, min = w * 0.6;
    const cabem = Math.floor((larg - w) / min) + 1, linhas = Math.ceil(n / cabem), por = Math.ceil(n / linhas);
    m.style.setProperty('--passo', `${Math.min(w + 5, por > 1 ? Math.floor((larg - w) / (por - 1) * 10) / 10 : w)}px`);
    // a última carta da linha também ocupa só o passo; sem folga à direita ela quebraria antes da hora
    m.style.paddingRight = '0px';
    if (linhas > 1) [...m.children].forEach((c, i) => { if (i % por === 0 && i) c.insertAdjacentHTML('beforebegin', '<i style="flex-basis:100%;height:0"></i>'); });
  }
  const t = $('#tira');
  if (t && t.children.length > 1) {
    const w = t.children[0].offsetWidth, passo = Math.max(w * 0.46, Math.min(w + 4, (t.clientWidth - 4 - w) / (t.children.length - 1)));
    t.style.setProperty('--p', passo - w); t.scrollLeft = 99999;
  }
}

function folhaAbre(html) { folha.innerHTML = html; if (!folha.open) folha.showModal(); folha.scrollTop = 0; }
const folhaFecha = () => folha.open && folha.close();

function fimRodada() {
  const P = D.partida, s = S(), c = B.contar(s);
  if (!P.contada) { P.total = P.total.map((x, t) => x + c[t].total); P.contada = true; P.acabou = !P.meta || (P.total.some(x => x >= P.meta) && P.total[0] !== P.total[1]); if (P.acabou && P.total[0] !== P.total[1]) P.total[0] > P.total[1] ? D.vit++ : D.der++; grava(); desenha(); }
  const [a, b] = s.n === 2 ? ['Você', 'Beto'] : ['Nós', 'Eles'], lin = (t, k) => `<tr${t === 'Total' ? ' class="tot"' : ''}><td>${t}</td><td>${pt(k(c[0]))}</td><td>${pt(k(c[1]))}</td></tr>`;
  const quem = s.bateu === null ? 'O monte acabou e ninguém bateu.' : s.bateu === 0 ? 'Você bateu.' : `${NOMES[s.n][s.bateu]} bateu.`;
  const titulo = !P.acabou ? `Fim da rodada ${P.rodada}` : P.total[0] === P.total[1] ? 'Empate' : P.total[0] > P.total[1] ? (s.n === 2 ? 'Você venceu' : 'Sua dupla venceu') : (s.n === 2 ? 'Beto venceu' : 'Eles venceram');
  folhaAbre(`<h2>${titulo}</h2><p>${quem} ${conselho(s, c)}</p>
    <table class="conta" style="font-size:17px"><tr><th><span hidden>Item</span></th><th>${a}</th><th>${b}</th></tr>${lin('Cartas na mesa', x => x.mesa)}${lin('Canastras', x => x.bonus)}${lin('Batida', x => x.batida)}${lin('Morto não pego', x => x.morto)}${lin('Sobra na mão', x => x.mao)}${lin('Total', x => x.total)}</table>
    ${P.meta ? `<p>Na partida: ${a} ${pt(P.total[0])}, ${b} ${pt(P.total[1])}. Vai até ${P.meta.toLocaleString('pt-BR')}.</p>` : ''}
    <div class="bts">${P.acabou ? '<button class="bt p" data-a="outra">Jogar de novo</button><button class="bt" data-a="encerra">Sair</button>' : '<button class="bt p" data-a="rodada">Próxima rodada</button>'}<button class="bt" data-a="fecha">Ver a mesa</button></div>`);
}
function conselho(s, c) {
  if (c[0].morto) return 'O que mais pesou para você foi não pegar o morto. No começo, esvazie a mão assim que puder.';
  if (!s.jogos[0].some(B.ehLimpa)) return 'Faltou uma canastra limpa do seu lado. Guarde os curingas e aumente os jogos sem 2.';
  if (c[0].mao < -60) return `Sobraram ${-c[0].mao} pontos na mão. Perto do fim, baixe tudo o que der e descarte as cartas altas.`;
  return c[0].total >= c[1].total ? 'Boa rodada: canastra limpa e pouca sobra na mão.' : c[1].bonus > c[0].bonus ? 'A diferença veio das canastras do outro lado.' : 'A diferença veio das cartas baixadas e da batida.';
}

/* ---------- desenhar e tocar ---------- */
function desenha() {
  const foco = document.activeElement && document.activeElement.id, rolagem = $('#mesa') ? $('#mesa').scrollTop : 0, naMesa = V.tela === 'mesa';
  const html = V.licao !== null ? telaLicao() : naMesa ? telaMesa() : { aprender: telaAprender, jogar: telaJogar, regras: telaRegras }[V.tela]();
  tela.innerHTML = html.replace(/[♣♦♠♥]/g, '$&\uFE0E'); // sem isto o iPhone desenha os naipes como emoji
  $('#abas').hidden = V.licao !== null || naMesa;
  document.querySelectorAll('.abas button').forEach(b => b.dataset.v === V.tela ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (naMesa) { ajusta(); $('#mesa').scrollTop = rolagem; }
  if (foco && foco !== 'tela') { const e = document.getElementById(foco); if (e) e.focus({ preventScroll: true }); }
}
function vai(t) { clearTimeout(relogio); V.tela = t; V.licao = null; scrollTo(0, 0); }
function comeca() {
  const c = D.conf;
  D.partida = { n: c.n, modo: c.modo, meta: c.meta, total: [0, 0], rodada: 1, inicia: 0 };
  novaRodada(0); vai('mesa');
}
const falaErro = e => { if (e) { V.fala = e; V.dica = V.conf = null; } };
function pede(a, txt, sim) { V.conf = { a, txt, sim }; V.dica = null; }

const ACOES = {
  aba: v => vai(v),
  licao: v => abrePasso(+v, 0),
  'sai-licao': () => { V.licao = null; scrollTo(0, 0); },
  segue: () => {
    const l = LICOES[V.licao];
    if (V.passo < l.passos.length - 1) return abrePasso(V.licao, V.passo + 1);
    D.licoes[l.id] = true; grava();
    if (V.licao < LICOES.length - 1) { V.licao = null; scrollTo(0, 0); } else vai('jogar');
  },
  responde: v => {
    const p = LICOES[V.licao].passos[V.passo];
    if (+v === p.certa) V.resp = { certo: true, titulo: 'Certo.', txt: p.porque };
    else { V.erradas.push(+v); V.resp = { titulo: 'Não é essa.', txt: 'Olhe as cartas de novo e tente outra.' }; if (!p.figs) V.resp.txt = 'Tente outra.'; }
  },
  pega: v => {
    const c = +v, k = V.sel.indexOf(c);
    k >= 0 ? V.sel.splice(k, 1) : V.sel.push(c);
    if (V.licao !== null) { if (V.resp && !V.resp.certo) V.resp = null; } else V.fala = V.dica = V.conf = null;
  },
  confere,
  ver: () => { const p = LICOES[V.licao].passos[V.passo]; V.sel = p.t === 'descarte' ? [B.lerCarta(p.certa)] : []; V.resp = { certo: true, titulo: `Resposta: ${B.lista(cartas(p.resposta || p.certa).map(B.curto))}.`, txt: p.porque }; },
  conf: (v, b) => { const k = b.dataset.k; D.conf[k] = k === 'n' || k === 'meta' ? +v : k === 'treino' ? v === 'true' : v; grava(); },
  nova: () => D.partida && !D.partida.acabou ? folhaAbre('<h2>Começar outra partida?</h2><p>A partida em andamento será perdida.</p><div class="bts"><button class="bt p" data-a="comeca">Começar outra</button><button class="bt" data-a="fecha">Voltar</button></div>') : comeca(),
  comeca: () => { folhaFecha(); comeca(); },
  continua: () => { limpaMesa(); vai('mesa'); },
  'sai-mesa': () => { if (D.partida.acabou) { D.partida = null; grava(); } vai('jogar'); },
  monte: () => falaErro(joga({ t: 'monte' })),
  lixo: () => falaErro(joga(S().modo === 'fechado' && V.sel.length ? { t: 'lixo', ids: V.sel } : { t: 'lixo' })),
  baixa: () => {
    const j = B.arrumar(V.sel);
    if (!V.sel.length || V.sel.length < 3) { const k = V.sel.length && S().jogos[0].findIndex((_, i) => cabe(i)); if (V.sel.length && k >= 0) return falaErro('Para juntar a um jogo que já existe, toque nele na mesa.'); }
    falaErro(joga({ t: 'baixar', ids: j ? j.cartas : V.sel }));
  },
  junta: v => {
    const a = { t: 'juntar', jogo: +v, ids: V.sel }, j = S().jogos[0][+v], r = V.sel.length && B.arrumar([...j.cartas, ...V.sel]);
    if (D.conf.treino && r && B.ehLimpa(j) && r.cur >= 0) return pede(a, `Essa canastra é limpa e vale ${B.canastra(j).pontos}. Com o curinga ela fica suja e vale 100.`, 'Juntar mesmo assim');
    falaErro(joga(a));
  },
  descarta: () => {
    const a = { t: 'descartar', ids: V.sel }, al = D.conf.treino && V.sel.length === 1 && B.aplicar(S(), a).ok && B.alertaDescarte(S(), V.sel[0]);
    if (al) return pede(a, al, 'Descartar mesmo assim');
    falaErro(joga(a));
  },
  escolhe: () => { V.conf = null; V.sel = []; },
  mesmo: () => falaErro(joga(V.conf.a)),
  dica: () => { V.dica = B.sugerir(S()); V.sel = []; V.fala = V.conf = null; },
  faz: () => { const { motivo, ...a } = V.dica; falaErro(joga(a)); },
  nao: () => { V.dica = null; },
  desfaz: () => { if (V.desfaz.length) { D.partida.s = V.desfaz.pop(); V.sel = []; V.fala = V.dica = V.conf = null; grava(); } },
  cola: () => folhaAbre(`<h2>Consulta rápida</h2><table class="conta" style="font-size:17px"><tr><td>3 a 7</td><td>5</td></tr><tr><td>8 a K, e o 2</td><td>10</td></tr><tr><td>Ás</td><td>15</td></tr><tr><td>Canastra limpa</td><td>200</td></tr><tr><td>Canastra suja</td><td>100</td></tr><tr><td>Batida</td><td>100</td></tr><tr><td>Sem pegar o morto</td><td>−100</td></tr></table><p>Para bater: morto pego, uma canastra limpa e a mão vazia.</p><div class="bts"><button class="bt p" data-a="fecha">Voltar à mesa</button></div>`),
  'ver-placar': () => fimRodada(),
  rodada: () => { folhaFecha(); D.partida.rodada++; novaRodada((D.partida.inicia + 1) % D.partida.n); },
  outra: () => { folhaFecha(); comeca(); },
  encerra: () => { folhaFecha(); D.partida = null; grava(); vai('jogar'); },
  fecha: folhaFecha,
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  if (b.dataset.a === 'pega' && V.tela === 'mesa' && S().fase === 'fim') return;
  const a = b.dataset.a, noFim = ['fecha', 'ver-placar', 'cola'].includes(a);
  ACOES[a](b.dataset.v, b);
  if (noFim || (a === 'nova' && folha.open)) return;
  desenha();
  if (V.tela === 'mesa') anda();
});
let lw = innerWidth;
addEventListener('resize', () => { if (V.tela === 'mesa' && innerWidth !== lw) desenha(); lw = innerWidth; });

const h = window.claude && window.claude.hot;
if (h && h.snapshot) h.snapshot(() => ({ D, V: { ...V, desfaz: [] } }));
const inicio = x => { if (x && x.D && x.V) { D = x.D; V = x.V; } desenha(); if (V.tela === 'mesa') anda(); };
h && h.ready ? h.ready(inicio) : inicio(h && h.data);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
