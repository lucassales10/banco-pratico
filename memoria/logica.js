/* Adriça — regras dos três jogos, sem tela.
   Todo sorteio recebe `rnd` (como Math.random) para poder ser testado. */
'use strict';
(function (raiz, fabrica) {
  const L = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = L; else raiz.Logica = L;
})(typeof self !== 'undefined' ? self : this, () => {
// [letra, nome, forma curta (cabe na carta), significado completo]
// A letra R não tem significado isolado no Código Internacional de Sinais.
const BANDEIRAS = [
  ['A', 'Alfa', 'Mergulhador na água', 'Tenho mergulhador na água; mantenha-se bem afastado e em baixa velocidade.'],
  ['B', 'Bravo', 'Carga perigosa', 'Estou carregando, descarregando ou transportando mercadorias perigosas.'],
  ['C', 'Charlie', 'Sim', 'Sim (afirmativo).'],
  ['D', 'Delta', 'Manobro com dificuldade', 'Mantenha-se afastado de mim; estou manobrando com dificuldade.'],
  ['E', 'Echo', 'Guino para boreste', 'Estou guinando para boreste.'],
  ['F', 'Foxtrot', 'Estou avariado', 'Estou avariado, sem condições de manobra; comunique-se comigo.'],
  ['G', 'Golf', 'Preciso de prático', 'Preciso de prático. (Pesqueiro em faina, perto de outros pesqueiros: estou recolhendo as redes.)'],
  ['H', 'Hotel', 'Prático a bordo', 'Tenho prático a bordo.'],
  ['I', 'India', 'Guino para bombordo', 'Estou guinando para bombordo.'],
  ['J', 'Juliett', 'Incêndio com carga perigosa', 'Tenho incêndio e carga perigosa a bordo, ou vazamento de carga perigosa; mantenha-se bem afastado.'],
  ['K', 'Kilo', 'Quero me comunicar', 'Desejo me comunicar com você.'],
  ['L', 'Lima', 'Pare seu navio', 'Pare seu navio imediatamente.'],
  ['M', 'Mike', 'Parado, sem seguimento', 'Meu navio está parado e sem seguimento.'],
  ['N', 'November', 'Não', 'Não (negativo).'],
  ['O', 'Oscar', 'Homem ao mar', 'Homem ao mar.'],
  ['P', 'Papa', 'Todos a bordo', 'No porto: todos devem se apresentar a bordo, o navio está para sair. (Pesqueiro no mar: minhas redes prenderam num obstáculo.)'],
  ['Q', 'Quebec', 'Peço livre prática', 'Meu navio está em boas condições sanitárias e peço livre prática.'],
  ['R', 'Romeo', null, 'Sem significado quando içada sozinha.'],
  ['S', 'Sierra', 'Máquinas a ré', 'Minhas máquinas estão dando atrás.'],
  ['T', 'Tango', 'Arrasto em parelha', 'Mantenha-se afastado de mim; estou em pesca de arrasto em parelha.'],
  ['U', 'Uniform', 'Você ruma para o perigo', 'Você está se dirigindo para um perigo.'],
  ['V', 'Victor', 'Preciso de auxílio', 'Preciso de auxílio.'],
  ['W', 'Whiskey', 'Preciso de médico', 'Preciso de assistência médica.'],
  ['X', 'X-ray', 'Suspenda o que faz', 'Suspenda a execução do que pretende fazer e observe meus sinais.'],
  ['Y', 'Yankee', 'Estou garrando', 'Estou garrando (o ferro não está segurando).'],
  ['Z', 'Zulu', 'Preciso de rebocador', 'Preciso de rebocador. (Pesqueiro em faina, perto de outros pesqueiros: estou lançando as redes.)']
].map(([letra, nome, curto, texto]) => ({ letra, nome, curto, texto }));
const BANDEIRA = Object.fromEntries(BANDEIRAS.map(b => [b.letra, b]));

function embaralha(xs, rnd = Math.random) {
  xs = xs.slice();
  for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; }
  return xs;
}
const sorteia = (xs, n, rnd) => embaralha(xs, rnd).slice(0, n);

/* ---------- Pares ---------- */
// tipo: 'iguais' | 'letra' | 'significado'. Cada carta: { letra, face }
function baralho(tipo, pares, rnd) {
  const serve = BANDEIRAS.filter(b => tipo !== 'significado' || b.curto).map(b => b.letra);
  const outra = tipo === 'iguais' ? 'bandeira' : tipo;
  return embaralha(sorteia(serve, pares, rnd).flatMap(letra => [{ letra, face: 'bandeira' }, { letra, face: outra }]), rnd);
}

/* ---------- Içada ---------- */
const BANDEJA = 8;
// n bandeiras tiradas de uma bandeja de 8, nunca duas iguais seguidas
function icada(n, rnd = Math.random) {
  const bandeja = sorteia(BANDEIRAS.map(b => b.letra), BANDEJA, rnd), seq = [];
  while (seq.length < n) {
    const pode = bandeja.filter(x => x !== seq[seq.length - 1]);
    seq.push(pode[Math.floor(rnd() * pode.length)]);
  }
  return { bandeja, seq };
}
const gabarito = (seq, inversa) => inversa ? seq.slice().reverse() : seq.slice();
// posição do primeiro erro, ou -1 se está tudo certo
const primeiroErro = (certo, dado) => certo.findIndex((x, i) => x !== dado[i]);

/* ---------- Carta ---------- */
function fase(nivel) {
  const lado = nivel <= 3 ? 4 : nivel <= 7 ? 5 : 6;
  const boias = Math.min(nivel + 2, 18);
  return { lado, boias, cores: nivel >= 5 ? 2 : 1, tempo: 1200 + 300 * boias };
}
// boias: Map casa -> 'verde' | 'vermelha'; alvo: a cor pedida, ou null para todas
function carta(nivel, rnd = Math.random) {
  const f = fase(nivel), casas = sorteia([...Array(f.lado ** 2).keys()], f.boias, rnd);
  const base = rnd() < .5 ? ['verde', 'vermelha'] : ['vermelha', 'verde'];
  const boias = new Map(casas.map((c, i) => [c, f.cores === 1 ? base[0] : base[i % 2]]));
  const alvo = f.cores === 1 ? null : rnd() < .5 ? 'verde' : 'vermelha';
  return { ...f, boias, alvo, certas: casas.filter(c => !alvo || boias.get(c) === alvo) };
}

/* ---------- recordes ---------- */
// pares: menos tentativas; empate, menos tempo. Içada e carta: quanto maior, melhor.
function melhor(novo, antigo) {
  if (!antigo) return novo.valor > 0;
  if (novo.tempo != null) return novo.valor < antigo.valor || (novo.valor === antigo.valor && novo.tempo < antigo.tempo);
  return novo.valor > antigo.valor;
}
const relogio = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

return { BANDEIRAS, BANDEIRA, BANDEJA, embaralha, baralho, icada, gabarito, primeiroErro, fase, carta, melhor, relogio };
});
