// Voz do instrutor: fala o próximo passo quando a fase da manobra muda, e repete de tempos em tempos com os números do momento.
export const dizivel = t => t.replace(/\bBB\b/g, 'bombordo').replace(/\bBE\b/g, 'boreste').replace(/m\/s\b/g, 'metros por segundo').replace(/°\/min/g, ' graus por minuto').replace(/(\d)\s?m\b/g, '$1 metros').replace(/°/g, ' graus').replace(/%/g, ' por cento').replace(/(^|\s)[−-](\d)/g, '$1menos $2');
export class Voz {
  constructor() { this.tem = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; this.chave = ''; this.t = -1e9; }
  dizer(texto, corta = true) {
    if (!this.tem || !texto) return; try {
      if (corta) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(dizivel(texto)), v = speechSynthesis.getVoices(); u.lang = 'pt-BR'; u.rate = 1.08;
      u.voice = v.find(x => /^pt[-_]BR/i.test(x.lang)) || v.find(x => /^pt/i.test(x.lang)) || null; speechSynthesis.speak(u); this.t = performance.now();
    } catch { this.tem = false; }
  }
  // chave = fase da orientação. Muda a fase: fala. Alerta: fala na hora. Mesma fase: repete a cada 25 s.
  ouvir(chave, texto, como, alerta) {
    if (!this.tem || !texto) return; const t = performance.now(), nova = chave !== this.chave;
    if (nova ? (alerta || t - this.t > 2500) : (t - this.t > 25000 && !speechSynthesis.speaking)) { this.chave = chave; this.dizer(como && nova ? `${texto} ${como}` : texto, nova); }
  }
  calar() { if (this.tem && (this.chave || speechSynthesis.speaking || speechSynthesis.pending)) try { speechSynthesis.cancel(); } catch { /* sem voz */ } this.chave = ''; }
}
