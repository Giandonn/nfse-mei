// Chave de acesso no formato de dez/2026, nota anotada sem chave e o Chrome logado pelo gov.br.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const h = require('../src/historico');

// Desde dez/2026: 40 dígitos + código final de 10 posições com letras.
const CHAVE_NOVA = '411520022692791400001470000000000003261270000YALD6';

test('chave com letras no código final: número e linha do portal', () => {
  assert.strictEqual(h.numeroDaChave(CHAVE_NOVA), '3');
  const n = h.notaDaLinha({
    situacao: 'P107_NFSE_MEI_GERADA', valor: '7500,00', cnpj: '57.041.482/0001-45', nome: ' - CLIENTE ',
    competencia: '12/2026', link: `/EmissorNacional/Notas/Visualizar/Index/${CHAVE_NOVA}`,
  });
  assert.strictEqual(n.chave, CHAVE_NOVA);
  assert.strictEqual(n.numero, '3');
});

test('nota anotada sem chave conta uma vez e some quando o portal traz a mesma', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'nfse-mei-semchave-'));
  const cfg = { pastaNotas: pasta, tomadores: { cli: { cnpj: '57041482000145', nome: 'CLIENTE' } } };
  h.registrar(cfg, { competencia: '04/12/2026', apelido: 'cli', tomador: cfg.tomadores.cli, centavos: 750000 }, '');
  assert.strictEqual(h.todasAsNotas(cfg).length, 1);
  assert.ok(h.jaEmitida(cfg, '57041482000145', '2026-12'), 'sem chave ainda impede emitir de novo');

  const doPortal = h.notaDaLinha({
    situacao: 'P107_NFSE_MEI_GERADA', valor: '7500,00', cnpj: '57.041.482/0001-45', nome: ' - CLIENTE ',
    competencia: '12/2026', link: `/EmissorNacional/Notas/Visualizar/Index/${CHAVE_NOVA}`,
  });
  h.salvarPortal(cfg, [doPortal], new Date(2026, 11, 1), new Date(2026, 11, 14));
  const todas = h.todasAsNotas(cfg);
  assert.strictEqual(todas.length, 1);
  assert.strictEqual(todas[0].chave, CHAVE_NOVA);
});

test('acha o Chrome em cada sistema', () => {
  const { caminhoDoChrome } = require('../src/chrome-logado');
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  assert.strictEqual(caminhoDoChrome('darwin', { HOME: '/Users/x' }, p => p === mac), mac);
  const win = path.join('C:\\PF', 'Google', 'Chrome', 'Application', 'chrome.exe');
  assert.strictEqual(caminhoDoChrome('win32', { PROGRAMFILES: 'C:\\PF' }, p => p === win), win);
  assert.throws(() => caminhoDoChrome('linux', {}, () => false), /Não achei o Google Chrome/);
});

test('Chrome logado: NFSE_MEI_CDP manda; sem marca, não se conecta em nada', async () => {
  const { enderecoCdp, ARQ_MARCA } = require('../src/chrome-logado');
  const antes = process.env.NFSE_MEI_CDP;
  try {
    process.env.NFSE_MEI_CDP = 'http://127.0.0.1:9999';
    assert.strictEqual(await enderecoCdp(), 'http://127.0.0.1:9999');
    delete process.env.NFSE_MEI_CDP;
    if (!fs.existsSync(ARQ_MARCA)) assert.strictEqual(await enderecoCdp(), null);
  } finally {
    if (antes === undefined) delete process.env.NFSE_MEI_CDP; else process.env.NFSE_MEI_CDP = antes;
  }
});
