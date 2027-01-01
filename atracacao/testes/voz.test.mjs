// A voz do instrutor: quando fala, quando espera e como lê as unidades
import test from 'node:test';
import assert from 'node:assert/strict';

let agora = 0; const falas = [], cortes = [];
Object.defineProperty(globalThis, 'performance', { value: { now: () => agora }, configurable: true });
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = { speaking: false, pending: false, getVoices: () => [{ lang: 'en-US', name: 'en' }, { lang: 'pt-BR', name: 'br' }], speak: u => falas.push(u), cancel: () => cortes.push(agora) };
const { Voz, dizivel } = await import('../voz.js');

test('lê unidades e bordos por extenso', () => {
  assert.equal(dizivel('Popa a 25 m da boca, 0,3 m/s para BB.'), 'Popa a 25 metros da boca, 0,3 metros por segundo para bombordo.');
  assert.equal(dizivel('Giro de 12°/min para BE; azimutais a 30 a 40%.'), 'Giro de 12 graus por minuto para boreste; azimutais a 30 a 40 por cento.');
  assert.equal(dizivel('Rumo 061°'), 'Rumo 061 graus');
});

test('fala ao começar, com o modo de fazer, em voz do Brasil', () => {
  const v = new Voz(); agora = 1000; v.ouvir('re', 'Dê ré devagar.', 'Os dois azimutais para ré.', false);
  assert.equal(falas.length, 1); assert.equal(falas[0].text, 'Dê ré devagar. Os dois azimutais para ré.'); assert.equal(falas[0].lang, 'pt-BR'); assert.equal(falas[0].voice.name, 'br');
});

test('não repete a cada quadro; repete a mesma fase só depois de 25 s, sem o modo de fazer', () => {
  falas.length = 0; const v = new Voz(); agora = 0; v.ouvir('re', 'Dê ré: 25 m.', 'Azimutais para ré.', false);
  for (agora = 50; agora < 24000; agora += 50) v.ouvir('re', 'Dê ré: 20 m.', 'Azimutais para ré.', false);
  assert.equal(falas.length, 1); agora = 25100; v.ouvir('re', 'Dê ré: 12 m.', 'Azimutais para ré.', false);
  assert.equal(falas.length, 2); assert.equal(falas[1].text, 'Dê ré: 12 metros.');
});

test('fase nova espera a frase anterior (2,5 s); alerta fala na hora', () => {
  falas.length = 0; const v = new Voz(); agora = 0; v.ouvir('re', 'Dê ré.', '', false);
  agora = 1000; v.ouvir('entra', 'Entrando no slip.', '', false); assert.equal(falas.length, 1);
  agora = 2600; v.ouvir('entra', 'Entrando no slip.', '', false); assert.equal(falas.length, 2);
  agora = 2700; v.ouvir('perto!', 'Perto demais de BB.', 'Bow thruster para BE.', true); assert.equal(falas.length, 3); assert.equal(falas[2].text, 'Perto demais de bombordo. Bow thruster para boreste.');
});

test('calar corta a fala e a próxima orientação é dita de novo', () => {
  falas.length = 0; cortes.length = 0; const v = new Voz(); agora = 0; v.ouvir('re', 'Dê ré.', '', false); v.calar(); assert.equal(cortes.length > 0, true);
  agora = 3000; v.ouvir('re', 'Dê ré.', '', false); assert.equal(falas.length, 2);
});

test('sem voz no navegador, não faz nada', () => {
  const s = globalThis.speechSynthesis; delete globalThis.speechSynthesis; const v = new Voz(); globalThis.speechSynthesis = s; falas.length = 0;
  v.ouvir('re', 'Dê ré.', '', false); v.calar(); assert.equal(falas.length, 0);
});
