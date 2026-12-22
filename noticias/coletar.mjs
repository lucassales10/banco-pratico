// Notícias — lê os RSS de fontes.json e grava um arquivo só, que o app abre.
// Uso: node noticias/coletar.mjs saida.json [anterior.json]
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const POR_ASSUNTO = 40, DIAS = 3, ESPERA = 20000;
const NOMES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const entidades = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (tudo, e) => {
  if (e[0] !== '#') return NOMES[e.toLowerCase()] ?? tudo;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
const bruto = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  // o g1 mistura CDATA e texto comum na mesma tag
  return m ? m[1].split(/(<!\[CDATA\[[\s\S]*?\]\]>)/).map(p => p.startsWith('<![CDATA[') ? p.slice(9, -3) : entidades(p)).join('') : '';
};
const texto = h => entidades(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// primeiro parágrafo de verdade: pula título repetido e legenda de foto, que não terminam em ponto
const paragrafo = h => {
  const l = h.replace(/<\/(p|div|h\d|li|figcaption)>|<br[^>]*>/gi, '\n').split('\n').map(x => texto(x).replace(/\s*\[(…|\.\.\.)\]$/, '…'));
  const boas = l.filter(x => x.length >= 50 && !/^(O post|The post) .*(apareceu primeiro|appeared first)/i.test(x));
  // sem nenhuma linha com ponto final, é um subtítulo solto: vale o primeiro
  const p = boas.find(x => /[.!?…][)"”'’]*$/.test(x)) || boas[0] || '';
  // a Suno cola o título no parágrafo, sem espaço: "…mais de 10%O Ibovespa encerrou"
  return p.replace(/^.{15,130}?[\p{Ll}\d%](?=(?:Os?|As?|Em|N[oa]s?) )/u, '');
};
const corta = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
const endereco = s => { try { const u = new URL(s.trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
export const chave = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const daLista = (url, lista) => { const h = URL.canParse(url) ? new URL(url).hostname : ''; return lista.some(d => h === d || h.endsWith('.' + d)); };

export function leFeed(xml, fonte, agora = Date.now(), confiaveis = null) {
  const itens = [];
  for (const [, tag, x] of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const google = /^https:\/\/news\.google\.com\//.test(fonte.url);
    const link = endereco(bruto(x, 'link') || entidades(x.match(/<link[^>]*href="([^"]+)"/i)?.[1] || ''));
    let titulo = texto(bruto(x, 'title')), nome = fonte.nome;
    if (google) {
      // o Google põe o veículo no fim do título e, na descrição, só uma lista de links
      const veiculo = texto(bruto(x, 'source'));
      // o Google mistura sites de todo tipo: só entram os da lista "confiaveis" do fontes.json
      if (confiaveis && !daLista(x.match(/<source[^>]*url="([^"]+)"/i)?.[1], confiaveis)) continue;
      if (veiculo) { nome = veiculo; if (titulo.endsWith('- ' + veiculo)) titulo = titulo.slice(0, -veiculo.length - 2).trim(); }
    }
    const t = Date.parse(bruto(x, 'pubDate') || bruto(x, 'dc:date') || bruto(x, 'published') || bruto(x, 'updated'));
    if (!link || !titulo || !Number.isFinite(t)) continue;
    const resumo = google ? '' : corta(paragrafo(bruto(x, tag.toLowerCase() === 'entry' ? 'summary' : 'description')), 220);
    itens.push({ id: createHash('sha1').update(link).digest('hex').slice(0, 12), titulo: corta(titulo, 200), resumo,
      link, veiculo: nome, fonte: fonte.url, quando: new Date(Math.min(t, agora)).toISOString() });
  }
  return itens;
}

export async function coleta(config, anterior, busca, agora = Date.now()) {
  const antes = new Map(), falhas = [], resumos = new Map();
  // o mesmo título pode vir do site, com resumo, e do Google, sem: o resumo vale para os dois e fica para as próximas coletas
  const anota = i => { if (i.resumo) resumos.set(chave(i.titulo), i.resumo); };
  for (const a of anterior?.assuntos || []) for (const i of a.itens) { antes.set(i.id, i); anota(i); }
  // os assuntos gerais ficam por último: a notícia repetida vai para o mais específico
  const fila = [...config.assuntos].sort((a, b) => (a.geral || 0) - (b.geral || 0)), ids = new Set(), titulos = new Set(), pronto = new Map();
  for (const a of fila) {
    const listas = await Promise.all(a.fontes.map(async f => {
      const re = f.filtro && new RegExp(f.filtro, 'iu'), serve = i => !re || re.test(i.titulo);
      try {
        const l = leFeed(await busca(f.url), f, agora, config.confiaveis);
        if (!l.length) throw new Error('nenhuma notícia no arquivo');
        return l.filter(serve);
      } catch (e) {
        falhas.push({ assunto: a.id, fonte: f.nome, motivo: String(e.message || e).slice(0, 120) });
        return [...antes.values()].filter(i => i.fonte === f.url && serve(i)); // mantém as últimas que vieram desta fonte
      }
    }));
    listas.flat().forEach(anota);
    const limite = agora - (a.dias || DIAS) * 864e5;
    const boas = listas.flat().sort((x, y) => y.quando.localeCompare(x.quando)).filter(i => {
      const k = chave(i.titulo);
      if (Date.parse(i.quando) < limite || ids.has(i.id) || titulos.has(k)) return false;
      ids.add(i.id); titulos.add(k); return true;
    });
    // reserva espaço igual para cada fonte; o que sobrar fica com as mais recentes
    const cota = Math.ceil(POR_ASSUNTO / a.fontes.length), conta = {}, dentro = i => (conta[i.fonte] = (conta[i.fonte] || 0) + 1) <= cota;
    const [sim, nao] = boas.reduce((r, i) => (r[dentro(i) ? 0 : 1].push(i), r), [[], []]);
    // "destaque" põe na frente o que combina com a busca, como a cidade em Eventos
    const re = a.destaque && new RegExp(a.destaque.busca, 'iu'), local = i => !!re && re.test(`${i.titulo} ${i.veiculo}`);
    const escolhidas = [...sim, ...nao].sort((x, y) => local(y) - local(x)).slice(0, POR_ASSUNTO).sort((x, y) => local(y) - local(x) || y.quando.localeCompare(x.quando));
    pronto.set(a.id, escolhidas.map(i => ({ ...i, local: local(i) || undefined, resumo: i.resumo || resumos.get(chave(i.titulo)) || '', visto: antes.get(i.id)?.visto || new Date(agora).toISOString() })));
  }
  return { gerado: new Date(agora).toISOString(), falhas, assuntos: config.assuntos.map(a => ({ id: a.id, nome: a.nome, destaque: a.destaque?.nome, itens: pronto.get(a.id) })) };
}

async function baixa(url, tentativa = 0) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ESPERA), headers: { 'user-agent': 'Mozilla/5.0 (compatible; leitor-rss)', accept: 'application/rss+xml, application/xml, text/xml, */*' } });
  // o Google às vezes recusa por excesso de pedidos: espera e tenta de novo
  if ((r.status === 429 || r.status >= 500) && tentativa < 2) { await r.body?.cancel(); await new Promise(ok => setTimeout(ok, [4000, 12000][tentativa])); return baixa(url, tentativa + 1); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  const cs = (r.headers.get('content-type')?.match(/charset=([\w-]+)/i) || b.subarray(0, 200).toString('latin1').match(/encoding=["']([\w-]+)/i))?.[1] || 'utf-8';
  return new TextDecoder(cs).decode(b);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [saida, velho] = process.argv.slice(2);
  if (!saida) { console.error('Uso: node noticias/coletar.mjs saida.json [anterior.json]'); process.exit(2); }
  const config = JSON.parse(await readFile(new URL('fontes.json', import.meta.url), 'utf8'));
  const anterior = velho ? await readFile(velho, 'utf8').then(JSON.parse).catch(() => null) : null;
  const d = await coleta(config, anterior, baixa);
  for (const a of d.assuntos) console.log(`${a.nome}: ${a.itens.length}`);
  for (const f of d.falhas) console.log(`FALHOU ${f.assunto} / ${f.fonte}: ${f.motivo}`);
  if (d.falhas.length === config.assuntos.flatMap(a => a.fontes).length) { console.error('Nenhuma fonte respondeu; nada foi gravado.'); process.exit(1); }
  await writeFile(saida, JSON.stringify(d));
}
