// Rodar: node --test noticias/testes/noticias.test.mjs
import test from 'node:test';
import a from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { leFeed, coleta } from '../coletar.mjs';
const L = createRequire(import.meta.url)('../logica.js');
const AGORA = Date.parse('2026-12-22T15:00:00Z');
const item = (t, l, d = 'Tue, 22 Dec 2026 10:00:00 -0300', x = '') => `<item><title>${t}</title><link>${l}</link><pubDate>${d}</pubDate>${x}</item>`;
const G1 = { nome: 'g1', url: 'https://g1.globo.com/rss/g1/' }, GN = { nome: 'Google Notícias', url: 'https://news.google.com/rss/search?q=x' };

test('lê CDATA, entidades e tira HTML do resumo', () => {
  const [i] = leFeed(item('<![CDATA[Preço do café & açúcar]]>', 'https://x.com/a?b=1&amp;c=2', undefined, '<description><![CDATA[<img src="a.jpg"/><br/> Alta de 5&#37; no m&#234;s, segundo a pesquisa divulgada nesta ter&#231;a.]]></description>'), G1, AGORA);
  a.equal(i.titulo, 'Preço do café & açúcar'); a.equal(i.link, 'https://x.com/a?b=1&c=2'); a.equal(i.resumo, 'Alta de 5% no mês, segundo a pesquisa divulgada nesta terça.'); a.equal(i.quando, '2026-12-22T13:00:00.000Z');
});
test('g1: CDATA misturado com texto; pula a legenda da foto', () => {
  const [i] = leFeed(item('T', 'https://x.com/1', undefined, '<description>  <![CDATA[ <img src="a.jpg" /><br /> ]]>    Título de um vídeo relacionado que não interessa ao leitor\nJornal Nacional/ Reprodução\nOs bancos terão horários diferentes durante as festas de fim de ano.\nOutro parágrafo.</description>'), G1, AGORA);
  a.equal(i.resumo, 'Os bancos terão horários diferentes durante as festas de fim de ano.');
});
test('WordPress: aceita resumo cortado com […] e ignora o rodapé', () => {
  const [i] = leFeed(item('T', 'https://x.com/1', undefined, '<description><![CDATA[<p>O fundo renovou o contrato de locação do galpão por mais vinte anos [&#8230;]</p><p>O post <a href="x">Fundo renova contrato</a> apareceu primeiro em <a href="y">Site</a>.</p>]]></description>'), G1, AGORA);
  a.equal(i.resumo, 'O fundo renovou o contrato de locação do galpão por mais vinte anos…');
});
test('subtítulo sem ponto final também serve de resumo', () => {
  const [i] = leFeed(item('T', 'https://x.com/1', undefined, '<description><![CDATA[<p>Cantora publicou fotos inéditas da viagem e agradeceu aos fãs</p><p>O post <a>T</a> apareceu primeiro em <a>Site de notícias dos famosos</a>.</p>]]></description>'), G1, AGORA);
  a.equal(i.resumo, 'Cantora publicou fotos inéditas da viagem e agradeceu aos fãs');
});
test('Suno: tira o título colado no começo do resumo', () => {
  const r = d => leFeed(item('T', 'https://x.com/1', undefined, `<description>${d}</description>`), G1, AGORA)[0].resumo;
  a.equal(r('Ibovespa sobe 1,41%; CSN dispara mais de 10%O Ibovespa encerrou o pregão desta segunda em alta.'), 'O Ibovespa encerrou o pregão desta segunda em alta.');
  a.equal(r('Ministro diz que O Globo errou e que A Tribuna acertou na reportagem de ontem.'), 'Ministro diz que O Globo errou e que A Tribuna acertou na reportagem de ontem.');
});
test('uma fonte que publica muito não expulsa a outra', async () => {
  const c = { assuntos: [{ id: 'x', nome: 'X', fontes: [{ nome: 'A', url: 'u:a' }, { nome: 'B', url: 'u:b' }] }] };
  const f = { 'u:a': Array.from({ length: 60 }, (_, k) => item('A' + k, 'https://a.com/' + k, 'Tue, 22 Dec 2026 14:00:00 GMT')).join(''), 'u:b': item('B1', 'https://b.com/1', 'Mon, 21 Dec 2026 10:00:00 GMT') };
  const { itens } = (await coleta(c, null, async u => f[u], AGORA)).assuntos[0];
  a.equal(itens.length, 40); a.equal(itens.at(-1).titulo, 'B1');
});
test('Google: veículo sai do título e a lista de links não vira resumo', () => {
  const [i] = leFeed(item('Porto bate recorde - A Tribuna', 'https://news.google.com/x', undefined, '<source url="https://t.com">A Tribuna</source><description>&lt;a href="x"&gt;y&lt;/a&gt;</description>'), GN, AGORA);
  a.deepEqual([i.titulo, i.veiculo, i.resumo], ['Porto bate recorde', 'A Tribuna', '']);
});
test('Google: só passa veículo da lista, e domínio parecido não engana', () => {
  const x = (t, u) => item(`${t} - V`, 'https://news.google.com/' + t, undefined, `<source url="${u}">V</source>`);
  const xml = x('a', 'https://www.infomoney.com.br') + x('b', 'https://falsoinfomoney.com.br') + x('c', 'https://infomoney.com.br.golpe.com') + item('- V', 'https://news.google.com/d', undefined, '<source url="https://infomoney.com.br">V</source>');
  a.deepEqual(leFeed(xml, GN, AGORA, ['infomoney.com.br']).map(i => i.titulo), ['a']);
});
test('lê Atom; descarta link perigoso e item sem data; data futura vira agora', () => {
  a.equal(leFeed('<entry><title>T</title><link rel="alternate" href="https://x.com/1"/><updated>2026-12-22T10:00:00Z</updated></entry>', G1, AGORA).length, 1);
  a.equal(leFeed(item('T', 'javascript:alert(1)') + item('T', 'https://x.com', 'ontem'), G1, AGORA).length, 0);
  a.equal(leFeed(item('T', 'https://x.com', 'Wed, 23 Dec 2026 10:00:00 GMT'), G1, AGORA)[0].quando, '2026-12-22T15:00:00.000Z');
});
const C = { assuntos: [{ id: 'brasil', nome: 'Brasil', geral: 2, fontes: [{ nome: 'A', url: 'u:a' }] }, { id: 'eco', nome: 'Economia', fontes: [{ nome: 'B', url: 'u:b' }] }] };
test('repetida fica no assunto específico, antiga sai e a ordem é da mais recente', async () => {
  const f = { 'u:a': item('Dólar cai', 'https://x.com/1') + item('Outra', 'https://x.com/2'), 'u:b': item('DOLAR CAI!', 'https://y.com/1') + item('Velha', 'https://y.com/2', 'Tue, 01 Dec 2026 10:00:00 GMT') + item('Mais nova', 'https://y.com/3', 'Tue, 22 Dec 2026 14:00:00 GMT') };
  const d = await coleta(C, null, async u => f[u], AGORA);
  a.deepEqual(d.assuntos.map(x => [x.id, x.itens.map(i => i.titulo)]), [['brasil', ['Outra']], ['eco', ['Mais nova', 'DOLAR CAI!']]]);
});
test('fonte fora do ar: mantém as anteriores, avisa e conserva quando foi vista', async () => {
  const f = { 'u:a': item('Um', 'https://x.com/1'), 'u:b': item('Dois', 'https://y.com/1') };
  const d1 = await coleta(C, null, async u => f[u], AGORA);
  const d2 = await coleta(C, d1, async u => { if (u === 'u:b') throw new Error('HTTP 500'); return f[u]; }, AGORA + 36e5);
  a.equal(d2.assuntos[1].itens[0].titulo, 'Dois'); a.equal(d2.assuntos[0].itens[0].visto, d1.gerado);
  a.deepEqual(d2.falhas, [{ assunto: 'eco', fonte: 'B', motivo: 'HTTP 500' }]);
});
test('filtro da fonte vale para o título e fonte sem nada no filtro não é falha', async () => {
  const c = f => ({ assuntos: [{ id: 'x', nome: 'X', fontes: [{ nome: 'A', url: 'u:a', filtro: f }] }] });
  const busca = async () => item('Anitta anuncia turnê', 'https://x.com/1') + item('Ator morre', 'https://x.com/2');
  a.deepEqual((await coleta(c('turnês?'), null, busca, AGORA)).assuntos[0].itens.map(i => i.titulo), ['Anitta anuncia turnê']);
  const d = await coleta(c(''), null, busca, AGORA), cai = async () => { throw new Error('HTTP 500'); };
  a.equal((await coleta(c('turnês?'), d, cai, AGORA)).assuntos[0].itens.length, 1);
  a.deepEqual((await coleta(c('circo'), null, busca, AGORA)).falhas, []);
});
test('resumo do site vale para a mesma manchete do Google, também na coleta seguinte', async () => {
  const c = { assuntos: [{ id: 'x', nome: 'X', fontes: [{ nome: 'S', url: 'u:s' }, GN] }] };
  const google = item('Navio chega ao porto - S', 'https://news.google.com/1', 'Tue, 22 Dec 2026 14:00:00 GMT', '<source url="https://s.com">S</source>');
  const site = item('Navio chega ao porto', 'https://s.com/1', undefined, '<description>O navio chegou ao porto de Santos na manhã desta terça-feira.</description>');
  const d1 = await coleta(c, null, async u => u === 'u:s' ? site : google, AGORA);
  a.deepEqual(d1.assuntos[0].itens.map(i => i.resumo), ['O navio chegou ao porto de Santos na manhã desta terça-feira.']);
  const d2 = await coleta(c, d1, async u => u === 'u:s' ? item('Outra', 'https://s.com/2') : google, AGORA);
  a.match(d2.assuntos[0].itens.find(i => /Navio/.test(i.titulo)).resumo, /^O navio chegou/);
});
test('destaque: a cidade vem primeiro, sem confundir Rio Preto e Rio Grande', async () => {
  const { destaque } = JSON.parse(readFileSync(new URL('../fontes.json', import.meta.url))).assuntos.find(x => x.id === 'eventos');
  const c = { assuntos: [{ id: 'x', nome: 'X', destaque, fontes: [{ nome: 'A', url: 'u:a' }] }] }, t = ['Festival em Rio Preto', 'Feira no Rio Grande do Sul', 'Trânsito na Boca do Rio', 'Shows gratuitos no Rio', 'Feira em Madureira'];
  const d = await coleta(c, null, async () => t.map((x, k) => item(x, 'https://x.com/' + k, `Tue, 22 Dec 2026 1${4 - k}:00:00 GMT`)).join(''), AGORA);
  a.deepEqual(d.assuntos[0].itens.map(i => [i.titulo, !!i.local]), [[t[3], true], [t[4], true], [t[0], false], [t[1], false], [t[2], false]]);
});
test('procura ignora acento e exige todas as palavras; "nova" compara com a visita', () => {
  const l = [{ titulo: 'Praticagem em São Luís', resumo: '', veiculo: 'g1' }, { titulo: 'São Paulo', resumo: '', veiculo: 'g1' }];
  a.equal(L.procura(l, 'sao PRATICAGEM').length, 1); a.equal(L.procura(l, 'sao').length, 2);
  a.equal(L.nova({ visto: '2026-12-22T11:00:00Z' }, '2026-12-22T10:00:00Z'), true); a.equal(L.nova({ visto: '2026-12-22T11:00:00Z' }, ''), false);
});
test('fontes.json: ids únicos e endereços https', () => {
  const c = JSON.parse(readFileSync(new URL('../fontes.json', import.meta.url)));
  a.equal(new Set(c.assuntos.map(x => x.id)).size, c.assuntos.length);
  for (const f of c.assuntos.flatMap(x => x.fontes)) a.equal(new URL(f.url).protocol, 'https:');
});
