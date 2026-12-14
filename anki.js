// Banco Prático — leitor de baralhos do Anki (.apkg / .colpkg)
// Carregado só quando você importa um arquivo do Anki. Usa fflate (zip), fzstd (zstd) e sql.js (SQLite), em vendor/anki.
// Lê os formatos antigo (collection.anki2 / .anki21) e novo (collection.anki21b, Anki 2.1.50+), monta a frente e o verso
// de cada cartão pelos modelos do próprio baralho e converte as imagens para JPEG (com fundo branco, no máximo 1400 px).
(() => {
  'use strict';
  const SEP = '\x1f';
  const ehZstd = u => u && u.length > 4 && u[0] === 0x28 && u[1] === 0xb5 && u[2] === 0x2f && u[3] === 0xfd;
  const abre = u => (ehZstd(u) ? fzstd.decompress(u) : u);
  const utf8 = u => new TextDecoder('utf-8').decode(u);

  /* ---------- protobuf mínimo (formato novo) ---------- */
  function* campos(u) {
    let i = 0;
    const varint = () => { let r = 0, m = 1, b; do { b = u[i++]; r += (b & 0x7f) * m; m *= 128; } while (b & 0x80); return r; };
    while (i < u.length) {
      const k = varint(), f = Math.floor(k / 8), wt = k & 7;
      if (wt === 0) yield { f, v: varint() };
      else if (wt === 2) { const n = varint(); yield { f, b: u.subarray(i, i + n) }; i += n; }
      else if (wt === 1) { yield { f }; i += 8; }
      else if (wt === 5) { yield { f }; i += 4; }
      else throw new Error('protobuf inválido');
    }
  }
  const pb = (u, alvo) => { const r = {}; if (!u) return r; for (const c of campos(u)) if (alvo[c.f]) r[alvo[c.f]] = c.b !== undefined ? c.b : c.v; return r; };

  /* ---------- mapa de mídia: nome do arquivo no zip → nome usado no HTML ---------- */
  function lerMidia(bruto) {
    const mapa = new Map(); // nome no HTML → nome no zip
    if (!bruto || !bruto.length) return mapa;
    const u = abre(bruto);
    let json = null;
    try { json = JSON.parse(utf8(u)); } catch (e) { /* formato novo */ }
    if (json && typeof json === 'object') { for (const [zipNome, nome] of Object.entries(json)) mapa.set(String(nome), String(zipNome)); return mapa; }
    let idx = 0;
    for (const c of campos(u)) {
      if (c.f !== 1 || !c.b) continue;
      let nome = '', leg = null;
      for (const d of campos(c.b)) { if (d.f === 1 && d.b) nome = utf8(d.b); else if (d.f === 255 && d.v !== undefined) leg = d.v; }
      mapa.set(nome, String(leg !== null ? leg : idx)); idx++;
    }
    return mapa;
  }

  /* ---------- leitura do banco SQLite ---------- */
  const todas = (db, sql) => { const r = db.exec(sql); if (!r.length) return []; const { columns, values } = r[0]; return values.map(v => Object.fromEntries(columns.map((c, i) => [c, v[i]]))); };
  const temTabela = (db, t) => todas(db, `SELECT name FROM sqlite_master WHERE type='table' AND name='${t}'`).length > 0;

  function lerModelos(db) {
    const mods = new Map(); // id → {nome, cloze, campos[], tmpls[{ord,nome,q,a}]}
    if (temTabela(db, 'notetypes')) {
      for (const n of todas(db, 'SELECT id, name, config FROM notetypes')) {
        const cfg = pb(n.config, { 1: 'kind' });
        mods.set(String(n.id), { nome: n.name, cloze: cfg.kind === 1, campos: [], tmpls: [] });
      }
      for (const f of todas(db, 'SELECT ntid, ord, name FROM fields ORDER BY ntid, ord')) { const m = mods.get(String(f.ntid)); if (m) m.campos[f.ord] = f.name; }
      for (const t of todas(db, 'SELECT ntid, ord, name, config FROM templates ORDER BY ntid, ord')) {
        const m = mods.get(String(t.ntid)); if (!m) continue;
        const cfg = pb(t.config, { 1: 'q', 2: 'a' });
        m.tmpls.push({ ord: t.ord, nome: t.name, q: cfg.q ? utf8(cfg.q) : '', a: cfg.a ? utf8(cfg.a) : '' });
      }
    }
    if (!mods.size) {
      const col = todas(db, 'SELECT models FROM col')[0];
      const js = col && col.models ? JSON.parse(col.models) : {};
      for (const [id, m] of Object.entries(js)) {
        mods.set(String(id), {
          nome: m.name, cloze: m.type === 1,
          campos: (m.flds || []).slice().sort((a, b) => a.ord - b.ord).map(f => f.name),
          tmpls: (m.tmpls || []).map(t => ({ ord: t.ord, nome: t.name, q: t.qfmt || '', a: t.afmt || '' }))
        });
      }
    }
    return mods;
  }
  function lerBaralhos(db) {
    const d = new Map();
    if (temTabela(db, 'decks')) for (const r of todas(db, 'SELECT id, name FROM decks')) d.set(String(r.id), String(r.name).split(SEP).join('::'));
    if (!d.size) {
      const col = todas(db, 'SELECT decks FROM col')[0];
      const js = col && col.decks ? JSON.parse(col.decks) : {};
      for (const [id, b] of Object.entries(js)) d.set(String(id), String(b.name));
    }
    return d;
  }

  /* ---------- modelos de cartão (frente/verso) ---------- */
  const RE_CLOZE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
  const tiraTags = h => String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ');
  const vazio = h => !/\S/.test(tiraTags(h)) && !/<img/i.test(h || '');

  function cloze(html, n, pergunta, resp) {
    return String(html || '').replace(RE_CLOZE, (m, num, texto, dica) => {
      if (+num !== n) return texto;
      if (pergunta) return dica ? `[${dica}]` : '[...]';
      resp.push(texto); return texto;
    });
  }
  function filtra(filtros, nome, ctx) {
    const esp = { FrontSide: ctx.frente, Tags: ctx.tags, Deck: ctx.deck, Subdeck: ctx.deck.split('::').pop(), Card: ctx.tmpl, Type: ctx.modelo, CardFlag: '' };
    let v = Object.prototype.hasOwnProperty.call(ctx.campos, nome) ? ctx.campos[nome] : (esp[nome] !== undefined ? esp[nome] : '');
    for (const f of filtros.slice().reverse()) {
      const k = f.trim();
      if (k === 'cloze') v = cloze(v, ctx.n, ctx.pergunta, ctx.resp);
      else if (k === 'cloze-only') { const r = []; cloze(v, ctx.n, false, r); v = r.join(', '); }
      else if (k === 'type') v = '';
      else if (k === 'text') v = tiraTags(v);
      else if (k === 'kanji') v = String(v).replace(/\[[^\]]*\]/g, '');
      else if (k === 'kana') v = String(v).replace(/(\S*?)\[([^\]]*)\]/g, '$2');
      else if (k === 'furigana') v = String(v).replace(/\[([^\]]*)\]/g, '($1)');
      // hint, tts, edit e outros: mostra o campo
    }
    return v;
  }
  function desenha(tpl, ctx) {
    const partes = String(tpl || '').split(/\{\{([\s\S]*?)\}\}/);
    let i = 0;
    const bloco = fecha => {
      let out = '';
      while (i < partes.length) {
        const s = partes[i++];
        if (i % 2 === 1) { out += s; continue; }
        const t = s.trim();
        if (t[0] === '/') { if (t.slice(1).trim() === fecha) return out; continue; }
        if (t[0] === '#' || t[0] === '^') {
          const nome = t.slice(1).trim(), dentro = bloco(nome);
          const v = Object.prototype.hasOwnProperty.call(ctx.campos, nome) ? ctx.campos[nome] : (nome === 'Tags' ? ctx.tags : '');
          const tem = !vazio(v);
          if ((t[0] === '#') === tem) out += dentro;
          continue;
        }
        if (t[0] === '!' || t === '') continue;
        const ps = t.split(':');
        out += filtra(ps.slice(0, -1), ps[ps.length - 1].trim(), ctx);
      }
      return out;
    };
    return bloco(null);
  }

  /* ---------- HTML → texto do app ---------- */
  const BLOCO = /^(DIV|P|LI|UL|OL|TR|TABLE|H[1-6]|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|DL|DT|DD|CENTER)$/;
  function paraTexto(html) {
    const doc = new DOMParser().parseFromString(`<!DOCTYPE html><body>${html}</body>`, 'text/html');
    doc.querySelectorAll('script,style,head,audio,video,object').forEach(e => e.remove());
    const imgs = [];
    let out = '';
    const nl = () => { if (out && !out.endsWith('\n')) out += '\n'; };
    const anda = no => {
      for (const n of no.childNodes) {
        if (n.nodeType === 3) { out += n.nodeValue.replace(/[ \t\r\n\f]+/g, ' '); continue; }
        if (n.nodeType !== 1) continue;
        const t = n.tagName;
        if (t === 'BR') { out += '\n'; continue; }
        if (t === 'IMG') { const s = n.getAttribute('src'); if (s) imgs.push(s); continue; }
        if (t === 'HR') { nl(); continue; }
        if (t === 'TD' || t === 'TH') { if (out && !/[\n ]$/.test(out)) out += ' '; anda(n); out += ' '; continue; }
        const b = BLOCO.test(t);
        if (b) nl();
        if (t === 'LI') out += '• ';
        anda(n);
        if (b) nl();
      }
    };
    anda(doc.body);
    let s = out.replace(/\[sound:[^\]]*\]/g, '').replace(/ /g, ' ')
      .split('\n').map(l => l.replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { texto: formulas(s), imgs };
  }
  // fórmulas do Anki (MathJax e [latex]) → $…$ do app; um $ solto vira ＄ para não ser lido como fórmula
  function formulas(s) {
    const tex = [];
    const guarda = (corpo, bloco) => { corpo = corpo.trim(); if (!corpo) return ''; tex.push(bloco ? `$$${corpo}$$` : `$${corpo}$`); return `\u0000${tex.length - 1}\u0000`; };
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, (m, c) => guarda(c, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (m, c) => guarda(c, false))
      .replace(/\[\$\$\]([\s\S]+?)\[\/\$\$\]/g, (m, c) => guarda(c, true))
      .replace(/\[\$\]([\s\S]+?)\[\/\$\]/g, (m, c) => guarda(c, false))
      .replace(/\[latex\]([\s\S]+?)\[\/latex\]/gi, (m, c) => guarda(c.replace(/^\s*\$+|\$+\s*$/g, ''), false));
    s = s.replace(/\$/g, '＄');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => tex[+i]);
  }

  /* ---------- imagens ---------- */
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif', tif: 'image/tiff', tiff: 'image/tiff' };
  async function paraJPEG(bytes, nome) {
    const ext = (nome.split('.').pop() || '').toLowerCase();
    const blob = new Blob([bytes], { type: MIME[ext] || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('imagem ilegível')); i.src = url; });
      let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
      const k = Math.min(1, 1400 / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      return cv.toDataURL('image/jpeg', 0.85);
    } finally { URL.revokeObjectURL(url); }
  }
  const nomeLimpo = s => { s = String(s || '').trim(); try { s = decodeURIComponent(s); } catch (e) { /* fica como está */ } return s; };

  /* ---------- leitura principal ---------- */
  let SQL = null;
  async function lerApkg(file, aviso) {
    aviso = aviso || (() => {});
    const buf = new Uint8Array(await file.arrayBuffer());
    if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error('não é um arquivo do Anki (.apkg)');
    aviso('Abrindo o baralho do Anki…');
    let zip;
    try { zip = fflate.unzipSync(buf, { filter: f => /^collection\.anki2(1b?)?$/.test(f.name) || f.name === 'media' }); }
    catch (e) { throw new Error('o arquivo do Anki está corrompido ou incompleto'); }
    const nomeCol = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(n => zip[n]);
    if (!nomeCol) throw new Error('não encontrei a coleção dentro do .apkg');
    if (!SQL) SQL = await initSqlJs({ locateFile: f => 'vendor/anki/' + f });
    let db = new SQL.Database(abre(zip[nomeCol]));
    // o formato novo usa uma ordenação própria do Anki ("unicase"); só lemos, então ela é tirada do esquema
    if (todas(db, "SELECT name FROM sqlite_master WHERE sql LIKE '%unicase%'").length) {
      db.exec("PRAGMA writable_schema=ON; DELETE FROM sqlite_master WHERE type='index' AND sql LIKE '%(name%'; UPDATE sqlite_master SET sql=replace(sql,'COLLATE unicase','') WHERE sql LIKE '%unicase%'; PRAGMA writable_schema=OFF;");
      const limpo = db.export(); db.close(); db = new SQL.Database(limpo);
    }
    const avisos = [];
    let cartoes = [], nomeBaralho = '';
    try {
      const mods = lerModelos(db), decks = lerBaralhos(db), midia = lerMidia(zip.media);
      const notas = new Map(todas(db, 'SELECT id, guid, mid, tags, flds FROM notes').map(n => [String(n.id), n]));
      const cards = todas(db, 'SELECT id, nid, did, odid, ord, queue FROM cards ORDER BY did, nid, ord');
      if (!cards.length) throw new Error('o baralho do Anki está vazio');
      aviso(`Montando ${cards.length} cartões…`);
      const contaDeck = new Map();
      const brutos = [];
      let semModelo = 0, semTexto = 0, maisImgs = 0, cloze0 = 0;
      for (const c of cards) {
        const nota = notas.get(String(c.nid)); if (!nota) continue;
        const m = mods.get(String(nota.mid)); if (!m) { semModelo++; continue; }
        const vals = String(nota.flds || '').split(SEP), campos = {};
        m.campos.forEach((nome, i) => { if (nome !== undefined) campos[nome] = vals[i] || ''; });
        const tpl = m.cloze ? m.tmpls[0] : (m.tmpls.find(t => t.ord === c.ord) || m.tmpls[c.ord]);
        if (!tpl) { semModelo++; continue; }
        const did = String(c.odid && +c.odid ? c.odid : c.did);
        const deck = decks.get(did) || 'Anki';
        contaDeck.set(deck, (contaDeck.get(deck) || 0) + 1);
        const ctx = { campos, n: c.ord + 1, tags: String(nota.tags || '').trim(), deck, tmpl: tpl.nome, modelo: m.nome, frente: '', pergunta: true, resp: [] };
        const q = desenha(tpl.q, ctx);
        if (m.cloze && !ctx.resp.length && q.indexOf('[...]') < 0 && !/\[[^\]]*\]/.test(q)) cloze0++;
        const MARCA = '\u0001FRENTE\u0001';
        ctx.frente = MARCA; ctx.pergunta = false; ctx.resp = [];
        let a = desenha(tpl.a, ctx);
        const pM = a.indexOf(MARCA);
        if (pM >= 0) a = a.slice(pM + MARCA.length);
        else { const hr = a.search(/<hr[^>]*id\s*=\s*["']?answer/i); if (hr >= 0) a = a.slice(hr); }
        a = a.split(MARCA).join('').replace(/^\s*<hr[^>]*id\s*=\s*["']?answer["']?[^>]*>/i, '');
        const F = paraTexto(q), V = paraTexto(a);
        let verso = V.texto, extra = '';
        if (m.cloze && ctx.resp.length) {
          const r = ctx.resp.map(h => paraTexto(h).texto).filter(Boolean);
          if (r.length) { extra = verso; verso = r.join(' · '); }
        }
        const imgF = F.imgs.map(nomeLimpo), imgV = V.imgs.map(nomeLimpo).filter(s => !imgF.includes(s));
        if (imgF.length > 1 || imgV.length > 1) maisImgs++;
        let frente = F.texto;
        if (!frente && imgF.length) frente = '(veja a imagem)';
        if (!verso && imgV.length) verso = '(veja a imagem)';
        if (!frente || !verso) { semTexto++; continue; }
        brutos.push({
          id: `ANKI-${nota.guid}-${c.ord}`, tipo: 'conteudo', frente, verso, extra: extra && extra !== verso ? extra : '',
          baralho: deck.split('::').join(' – '), fonte: 'Anki', topico: '', ativa: c.queue !== -1,
          _f: imgF[0] || '', _v: imgV[0] || ''
        });
      }
      // imagens: só as usadas, cada uma convertida uma vez
      const usadas = new Set(brutos.flatMap(b => [b._f, b._v]).filter(Boolean));
      const zipDe = new Map(); let faltam = 0;
      for (const n of usadas) { const z = midia.get(n); if (z !== undefined) zipDe.set(z, n); else faltam++; }
      const conv = new Map();
      if (zipDe.size) {
        aviso(`Convertendo ${zipDe.size} ${zipDe.size === 1 ? 'imagem' : 'imagens'}…`);
        const arqs = fflate.unzipSync(buf, { filter: f => zipDe.has(f.name) });
        let ruins = 0;
        for (const [z, n] of zipDe) {
          if (!arqs[z]) { faltam++; continue; }
          try { conv.set(n, await paraJPEG(abre(arqs[z]), n)); } catch (e) { ruins++; }
        }
        if (ruins) avisos.push(ruins === 1 ? '1 imagem não pôde ser lida e ficou de fora' : `${ruins} imagens não puderam ser lidas e ficaram de fora`);
      }
      if (faltam) avisos.push(faltam === 1 ? '1 imagem citada nos cartões não veio dentro do .apkg' : `${faltam} imagens citadas nos cartões não vieram dentro do .apkg`);
      for (const b of brutos) {
        const f = b._f && conv.get(b._f), v = b._v && conv.get(b._v);
        if (f) b.imagem = f; if (v) b.imagem_verso = v;
        delete b._f; delete b._v;
        if (b.frente === '(veja a imagem)' && !b.imagem) continue;
        if (b.verso === '(veja a imagem)' && !b.imagem_verso) continue;
        cartoes.push(b);
      }
      const sumiram = brutos.length - cartoes.length;
      if (semTexto + sumiram) avisos.push(`${semTexto + sumiram} ${semTexto + sumiram === 1 ? 'cartão ficou' : 'cartões ficaram'} de fora por não ter frente ou verso`);
      if (semModelo) avisos.push(`${semModelo} ${semModelo === 1 ? 'cartão usa' : 'cartões usam'} um modelo que não veio no arquivo e ${semModelo === 1 ? 'ficou' : 'ficaram'} de fora`);
      if (maisImgs) avisos.push(`${maisImgs} ${maisImgs === 1 ? 'cartão tinha' : 'cartões tinham'} mais de uma imagem num lado; ficou a primeira`);
      if (cloze0) avisos.push(`${cloze0} ${cloze0 === 1 ? 'cartão de omissão (cloze) veio' : 'cartões de omissão (cloze) vieram'} sem lacuna`);
      const susp = cartoes.filter(c => !c.ativa).length;
      if (susp) avisos.push(`${susp} ${susp === 1 ? 'cartão estava suspenso' : 'cartões estavam suspensos'} no Anki e ${susp === 1 ? 'entrou desativado' : 'entraram desativados'}`);
      nomeBaralho = [...contaDeck.entries()].sort((x, y) => y[1] - x[1])[0][0].split('::')[0];
      if (nomeCol === 'collection.anki2' && cartoes.length === 1 && /update|atualiz/i.test(cartoes[0].frente + cartoes[0].verso)) throw new Error('este .apkg foi salvo num formato que só o Anki novo lê; exporte de novo marcando "Suportar versões antigas do Anki"');
    } finally { db.close(); }
    return { baralho: nomeBaralho, cartoes, avisos };
  }
  window.lerApkg = lerApkg;
  window.__ankiTeste = { desenha, paraTexto, cloze };
})();
