const test = require('node:test');
const assert = require('node:assert');
const { ehTelaDaNotaEmitida } = require('../src/portal');

const url = s => new URL(s, 'https://www.nfse.gov.br');

test('reconhece a tela da nota emitida (formato antigo e novo)', () => {
  assert.ok(ehTelaDaNotaEmitida(url('/EmissorNacional/DPS/NFSe')));
  assert.ok(ehTelaDaNotaEmitida(url('/emissornacional/DPS/NFSe/Index?idr=aHMyc1duRlhNUk9jMHEzTmtEMnEwdz090')));
  assert.ok(ehTelaDaNotaEmitida(url('/EmissorNacional/DPS/NFSe/')));
});

test('não confunde com as etapas do formulário', () => {
  for (const p of ['/EmissorNacional/DPS/Pessoas', '/EmissorNacional/DPS/Servico', '/EmissorNacional/DPS/Valores', '/EmissorNacional/DPS/Revisao', '/EmissorNacional/Notas/Emitidas']) {
    assert.ok(!ehTelaDaNotaEmitida(url(p)), p);
  }
});
