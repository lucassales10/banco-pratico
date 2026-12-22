// Notícias — telas. As regras estão em logica.js; a coleta, em coletar.mjs.
(() => {
'use strict';
const VERSAO = '1.0.1', L = Logica;
// o robô do GitHub grava as manchetes no ramo noticias-dados
const DADOS = 'https://raw.githubusercontent.com/lucassales10/banco-pratico/noticias-dados/noticias.json';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const S = Object.assign({ salvas: [], lidas: {}, ocultos: [], tema: 'auto', visita: '' }, le('nt.estado'));
S.lidas = L.podaLidas(S.lidas);
let dados = le('nt.dados'), aba = 'noticias', assunto = '', buscando = false, erro = '', visita = S.visita;
if (!L.valido(dados)) dados = null;
const guarda = () => { if (!grava('nt.estado', S)) erro = 'O aparelho está sem espaço: o que você salvar agora pode se perder.'; };

const escuro = matchMedia('(prefers-color-scheme: dark)');
const tema = () => { document.documentElement.dataset.tema = S.tema === 'auto' ? (escuro.matches ? 'escuro' : 'claro') : S.tema; };
escuro.addEventListener('change', tema);

const visiveis = () => (dados?.assuntos || []).filter(a => !S.ocultos.includes(a.id));
const salva = id => S.salvas.some(i => i.id === id);
const cartao = i => `<article class="${S.lidas[i.id] ? 'lida' : ''}">
  <a href="${esc(L.seguro(i.link))}" target="_blank" rel="noopener noreferrer" data-id="${esc(i.id)}"><h3>${esc(i.titulo)}</h3>${i.resumo ? `<p class="res">${esc(i.resumo)}</p>` : ''}
  <p class="meta">${L.nova(i, visita) && !S.lidas[i.id] ? '<span class="nova">Nova</span> · ' : ''}${esc(i.veiculo)} · ${L.quando(i.quando)}</p></a>
  <button class="salvar" data-a="salvar" data-id="${esc(i.id)}" aria-pressed="${salva(i.id)}" aria-label="Salvar: ${esc(i.titulo)}"><svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4-6 4z"/></svg></button></article>`;
const lista = (nome, itens, resto = '') => `<section><h2>${esc(nome)}</h2>${itens.map(cartao).join('')}${resto}</section>`;

function telaNoticias() {
  if (!dados) return `<p class="vazio">${buscando ? 'Buscando as manchetes…' : 'Ainda não há manchetes neste aparelho. Conecte à internet e toque em Atualizar.'}</p>`;
  const vs = visiveis(), frase = $('busca').value.trim();
  if (!vs.length) return '<p class="vazio">Todos os assuntos estão desligados. Ligue pelo menos um em Ajustes.</p>';
  const alvo = vs.filter(a => !assunto || a.id === assunto);
  if (frase) {
    const r = L.procura(alvo.flatMap(a => a.itens), frase).sort((a, b) => b.quando.localeCompare(a.quando));
    return r.length ? lista(r.length === 1 ? '1 manchete' : `${r.length} manchetes`, r) : `<p class="vazio">Nenhuma manchete com “${esc(frase)}”.</p>`;
  }
  return alvo.map(a => {
    if (!a.itens.length) return `<section><h2>${esc(a.nome)}</h2><p class="vazio">Nada recente neste assunto.</p></section>`;
    if (assunto) {
      const perto = a.itens.filter(i => i.local), resto = a.itens.filter(i => !i.local);
      return a.destaque && perto.length ? lista(`${a.nome}: ${a.destaque}`, perto) + (resto.length ? lista('Outras cidades', resto) : '') : lista(a.nome, a.itens);
    }
    return lista(a.nome, a.itens.slice(0, 4), a.itens.length > 4 ? `<button class="mais" data-a="assunto" data-v="${esc(a.id)}">Ver as ${a.itens.length} de ${esc(a.nome)}</button>` : '');
  }).join('');
}
const telaSalvas = () => S.salvas.length ? lista('Para ler depois', S.salvas) : '<p class="vazio">Nada salvo ainda. Toque no marcador ao lado de uma manchete para guardá-la aqui.</p>';
function telaAjustes() {
  const falhas = dados?.falhas || [], nomes = Object.fromEntries((dados?.assuntos || []).map(a => [a.id, a.nome]));
  return `<section><h2>Assuntos</h2>${(dados?.assuntos || []).map(a => `<label class="liga"><span>${esc(a.nome)}</span><input type="checkbox" data-assunto="${esc(a.id)}" ${S.ocultos.includes(a.id) ? '' : 'checked'}></label>`).join('') || '<p class="vazio">Aparecem depois da primeira atualização.</p>'}</section>
  <section><h2>Aparência</h2><div class="ops">${[['auto', 'Automática'], ['claro', 'Clara'], ['escuro', 'Escura']].map(([v, n]) => `<button data-a="tema" data-v="${v}" aria-pressed="${S.tema === v}">${n}</button>`).join('')}</div></section>
  <section><h2>Fontes</h2><p class="f">${falhas.length ? 'Sem resposta na última coleta: ' + falhas.map(f => `${esc(f.fonte)} (${esc(nomes[f.assunto] || f.assunto)})`).join(', ') + '.' : dados ? 'Todas responderam na última coleta.' : 'Nenhuma coleta recebida ainda.'}</p>
  <p class="f">As manchetes são recolhidas cerca de uma vez por hora. A matéria abre no site do veículo. Versão ${VERSAO}.</p></section>`;
}
function desenha() {
  $('filtros').hidden = aba !== 'noticias';
  $('titulo').textContent = { noticias: 'Notícias', salvas: 'Salvas', ajustes: 'Ajustes' }[aba];
  document.querySelectorAll('.abas button').forEach(b => b.dataset.v === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('assuntos').innerHTML = [{ id: '', nome: 'Tudo' }, ...visiveis()].map(a => `<button data-a="assunto" data-v="${esc(a.id)}" aria-pressed="${a.id === assunto}">${esc(a.nome)}</button>`).join('');
  $('atualizar').disabled = buscando;
  const novas = visiveis().flatMap(a => a.itens).filter(i => L.nova(i, visita) && !S.lidas[i.id]).length;
  $('estado').textContent = buscando ? 'Atualizando…' : dados ? `Coletadas ${L.quando(dados.gerado)}${novas ? ` · ${novas} ${novas === 1 ? 'nova' : 'novas'}` : ''}` : '';
  $('tela').innerHTML = (erro ? `<p class="aviso">${esc(erro)}</p>` : '') + { noticias: telaNoticias, salvas: telaSalvas, ajustes: telaAjustes }[aba]();
}
async function atualiza() {
  if (buscando) return;
  buscando = true; erro = ''; desenha();
  try {
    const r = await fetch(DADOS, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    if (!L.valido(d)) throw new Error('arquivo inválido');
    dados = d; grava('nt.dados', d);
    S.visita = d.gerado; guarda(); // "Nova" compara com a coleta vista na abertura anterior
  } catch { erro = dados ? 'Não deu para atualizar. Estas são as últimas manchetes recebidas.' : 'Não deu para buscar as manchetes.'; }
  buscando = false; desenha();
}
const acha = id => [...(dados?.assuntos || []).flatMap(a => a.itens), ...S.salvas].find(i => i.id === id);

document.addEventListener('click', e => {
  const link = e.target.closest('a[data-id]');
  if (link) { S.lidas[link.dataset.id] = Date.now(); guarda(); link.closest('article').classList.add('lida'); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const v = b.dataset.v;
  if (b.dataset.a === 'atualizar') atualiza();
  if (b.dataset.a === 'aba') { aba = v; desenha(); scrollTo(0, 0); }
  if (b.dataset.a === 'assunto') { assunto = v; const x = $('assuntos').scrollLeft; desenha(); $('assuntos').scrollLeft = x; $('assuntos').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); scrollTo(0, 0); }
  if (b.dataset.a === 'tema') { S.tema = v; guarda(); tema(); desenha(); }
  if (b.dataset.a === 'salvar') {
    const id = b.dataset.id, i = acha(id);
    if (salva(id)) S.salvas = S.salvas.filter(x => x.id !== id); else if (i) S.salvas.unshift(i);
    guarda();
    // em Salvas o item fica na tela até sair dela, para dar tempo de desfazer
    b.setAttribute('aria-pressed', salva(id));
    if (!acha(id)) desenha();
  }
});
document.addEventListener('change', e => {
  const id = e.target.dataset.assunto; if (!id) return;
  S.ocultos = e.target.checked ? S.ocultos.filter(x => x !== id) : [...S.ocultos, id];
  if (assunto === id) assunto = '';
  guarda();
});
$('busca').addEventListener('input', desenha);
// ao voltar para o app depois de um tempo, busca de novo
let saiu = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) saiu = Date.now(); else if (Date.now() - saiu > 15 * 6e4) { visita = S.visita; atualiza(); } });

tema(); desenha(); atualiza();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
})();
