// Notícias — regras do app, sem tela.
(function (raiz) {
'use strict';
const limpa = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function quando(iso, agora = Date.now()) {
  const d = new Date(iso), min = Math.floor((agora - d) / 6e4);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 720) return `há ${Math.floor(min / 60)} h`;
  const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), dias = Math.round((dia(new Date(agora)) - dia(d)) / 864e5);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return dias === 0 ? `hoje, ${hora}` : dias === 1 ? `ontem, ${hora}` : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}
// todas as palavras precisam aparecer, sem ligar para acento ou maiúscula
function procura(itens, frase) {
  const ps = limpa(frase).split(/\s+/).filter(Boolean);
  return itens.filter(i => { const t = limpa(`${i.titulo} ${i.resumo} ${i.veiculo}`); return ps.every(p => t.includes(p)); });
}
const nova = (i, visita) => !!visita && i.visto > visita;
const seguro = u => /^https?:\/\//i.test(u) ? u : '#';
const valido = d => !!d && typeof d.gerado === 'string' && Array.isArray(d.assuntos) && d.assuntos.every(a => a.id && a.nome && Array.isArray(a.itens));
function podaLidas(lidas, agora = Date.now()) { return Object.fromEntries(Object.entries(lidas).filter(([, t]) => agora - t < 30 * 864e5)); }
const L = { quando, procura, nova, seguro, valido, podaLidas };
if (typeof module !== 'undefined') module.exports = L; else raiz.Logica = L;
})(this);
