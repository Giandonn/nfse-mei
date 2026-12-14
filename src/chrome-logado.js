// Chrome aberto pela própria pessoa, fora da automação, para entrar pelo gov.br: o captcha do gov.br
// recusa o Chrome controlado pelo Playwright. `nfse-mei chrome` abre esse Chrome no perfil do
// nfse-mei com a porta de depuração (só em 127.0.0.1) e o script se conecta nele em vez de abrir outro.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { PERFIL_CHROME } = require('./config');

const PORTA_PADRAO = 9222;
const ARQ_MARCA = path.join(path.dirname(PERFIL_CHROME), 'chrome-logado.json');

function caminhoDoChrome(plataforma = process.platform, env = process.env, existe = fs.existsSync) {
  const candidatos = plataforma === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      path.join(env.HOME || '', 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')]
    : plataforma === 'win32'
      ? [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean)
        .map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'))
      : ['/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'];
  const achado = candidatos.find(c => existe(c));
  if (!achado) throw new Error('Não achei o Google Chrome instalado. Instale: https://www.google.com/chrome/');
  return achado;
}

function abrirChromeLogado({ url, porta = PORTA_PADRAO }) {
  const { spawn } = require('child_process');
  fs.mkdirSync(PERFIL_CHROME, { recursive: true });
  const filho = spawn(caminhoDoChrome(), [
    `--user-data-dir=${PERFIL_CHROME}`, `--remote-debugging-port=${porta}`,
    '--no-first-run', '--no-default-browser-check', url,
  ], { detached: true, stdio: 'ignore' });
  filho.unref();
  fs.writeFileSync(ARQ_MARCA, JSON.stringify({ porta, pid: filho.pid, abertoEm: new Date().toISOString() }));
}

function portaResponde(porta, timeoutMs = 1500) {
  return new Promise(res => {
    const req = http.get({ host: '127.0.0.1', port: porta, path: '/json/version', timeout: timeoutMs }, r => {
      r.resume();
      res(r.statusCode === 200);
    });
    req.on('timeout', () => { req.destroy(); res(false); });
    req.on('error', () => res(false));
  });
}

function processoVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// Endereço CDP do Chrome logado, ou null. NFSE_MEI_CDP manda; senão, só o Chrome aberto pelo
// `nfse-mei chrome` (marca com o pid): nunca se conecta num Chrome qualquer que use a mesma porta.
async function enderecoCdp() {
  if (process.env.NFSE_MEI_CDP) return process.env.NFSE_MEI_CDP;
  let marca;
  try { marca = JSON.parse(fs.readFileSync(ARQ_MARCA, 'utf8')); } catch { return null; }
  if (!marca.pid || !processoVivo(marca.pid) || !(await portaResponde(marca.porta))) return null;
  return `http://127.0.0.1:${marca.porta}`;
}

module.exports = { caminhoDoChrome, abrirChromeLogado, enderecoCdp, PORTA_PADRAO, ARQ_MARCA };
