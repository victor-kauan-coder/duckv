// Entrar numa conta Claude sem codigo: a pagina volta para uma porta local, o celular entrega a volta ao servidor
// e ele ao Claude Code. Usa um "claude" de mentira no PATH: nenhuma pagina abre e nenhuma conta e tocada.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import WebSocket from 'ws';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { lerRetorno } = await import(pathToFileURL(path.join(ROOT, 'hub/hosted.mjs')).href);
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORTA = 18803;
const CODIGO = 'codigo-de-teste-entrar-0123456789';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv entrar ')); // com espaco, como em "C:\Users\Nome Sobrenome"
const bin = path.join(TMP, 'bin');
fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'mentira.mjs'), `
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const entrou = (email) => { fs.writeFileSync(path.join(process.env.CLAUDE_CONFIG_DIR, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: email } })); setTimeout(() => process.exit(0), 100); };
const s = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  const certo = u.pathname === '/callback' && u.searchParams.get('code') === 'codigo-da-pagina' && u.searchParams.get('state') === 'estado-de-teste-123';
  r.writeHead(certo ? 302 : 400, { location: 'https://claude.ai/fim' }).end(); if (certo) entrou('sem-codigo@exemplo.com');
}).listen(0, '127.0.0.1', () => {
  const url = 'https://claude.com/cai/oauth/authorize?code=true&client_id=x&redirect_uri=' + encodeURIComponent('http://localhost:' + s.address().port + '/callback') + '&scope=a+b&state=estado-de-teste-123';
  if (!process.env.SEM_NAVEGADOR) spawn('"' + process.env.BROWSER + '" "' + url + '"', { shell: true, stdio: 'ignore' });
  console.log('visit: https://claude.ai/oauth/authorize?z-manual');
});
process.stdin.on('data', (d) => (String(d).includes('codigo-colado#1') ? entrou('com-codigo@exemplo.com') : process.exit(1)));
`);
if (process.platform === 'win32') fs.writeFileSync(path.join(bin, 'claude.cmd'), `@"${process.execPath}" "%~dp0mentira.mjs" %*\r\n`);
else fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/mentira.mjs" "$@"\n`, { mode: 0o755 });
for (const c of ['c1', 'c2']) fs.mkdirSync(path.join(TMP, c));
fs.writeFileSync(path.join(TMP, 'contas.json'), JSON.stringify([1, 2].map((n) => ({ id: `conta${n}`, nome: `Conta ${n}`, cor: '#ff7a1a', dir: path.join(TMP, `c${n}`) }))));
const chavePath = Object.keys(process.env).find((k) => k.toLowerCase() === 'path');
const env = { ...process.env, [chavePath]: bin + path.delimiter + process.env[chavePath], PAINEL_CODIGO: CODIGO, PAINEL_PORT: String(PORTA), PAINEL_DATA: TMP, PAINEL_CONTAS: path.join(TMP, 'contas.json'), TEMP: TMP, TMP, TMPDIR: TMP };
const base = `http://127.0.0.1:${PORTA}`;

const bom = 'https://claude.com/cai/oauth/authorize?redirect_uri=http%3A%2F%2Flocalhost%3A5123%2Fcallback&state=abc';
ok(lerRetorno(`"${bom}"\r\n`)?.porta === 5123, 'le a porta e o estado do link direto');
ok(![bom.replace('claude.com', 'evilclaude.com'), bom.replace('localhost', 'evil.example'), bom.replace('http%3A', 'https%3A'), bom.replace('5123', '80'), bom.replace('&state=abc', ''), '', null].some(lerRetorno), 'recusa link de outro site, volta para fora do computador e link sem estado');

let hub;
const ligar = async (extra = {}) => {
  hub = spawn(process.execPath, [path.join(ROOT, 'hub/server.mjs'), '--sem-qr'], { env: { ...env, ...extra }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < 200 && !(await fetch(base).then(() => true, () => false)); i++) await sleep(50);
  const par = await fetch(`${base}/parear?k=${CODIGO}`, { redirect: 'manual' });
  const ws = new WebSocket(`ws://127.0.0.1:${PORTA}/ws`, { headers: { cookie: par.headers.get('set-cookie').split(';')[0] } });
  const espera = new Map();
  let ref = 0;
  ws.on('message', (r) => { const m = JSON.parse(r); if (m.ref && espera.has(m.ref)) espera.get(m.ref)(m); });
  await new Promise((r) => ws.on('open', r));
  return (o) => Promise.race([new Promise((r) => { espera.set(++ref, (m) => r(m)); ws.send(JSON.stringify({ ...o, ref })); }), sleep(20000).then(() => ({ t: 'tempo' }))]);
};
const desligar = () => new Promise((r) => { if (hub.exitCode !== null) return r(); hub.on('exit', r); hub.kill(); });
try {
  let pedir = await ligar();
  const a = await pedir({ t: 'login', account: 'conta1' });
  ok(a.url === 'https://claude.ai/oauth/authorize?z-manual' && a.direto?.porta > 1023 && a.direto.url.includes('redirect_uri=') && !a.direto.estado, 'o celular recebe o link direto e a porta da volta');
  const errado = await pedir({ t: 'loginVolta', account: 'conta1', code: 'codigo-da-pagina', state: 'estado-de-outro-login' });
  ok(errado.t === 'err', 'volta com o estado de outra entrada e recusada');
  ok((await pedir({ t: 'loginVolta', account: 'conta1', code: 'codigo-da-pagina', state: 'estado-de-teste-123' })).t === 'err', 'e encerra aquela entrada: e preciso comecar de novo');
  await pedir({ t: 'login', account: 'conta1' });
  ok((await pedir({ t: 'loginVolta', account: 'conta1', code: 'x y&z=1\r\nabc', state: 'estado-de-teste-123' })).t === 'err', 'volta com caracteres estranhos nem chega ao Claude Code');
  const certo = await pedir({ t: 'loginVolta', account: 'conta1', code: 'codigo-da-pagina', state: 'estado-de-teste-123' });
  ok(certo.t === 'ack' && certo.email === 'sem-codigo@exemplo.com', `autorizou, entrou, sem codigo nenhum${certo.t === 'ack' ? '' : ': ' + certo.t}`);

  // no proprio computador, a pagina volta direto para o Claude Code
  const b = await pedir({ t: 'login', account: 'conta2' });
  const fim = pedir({ t: 'loginEsperar', account: 'conta2' });
  await fetch(`http://127.0.0.1:${b.direto.porta}/callback?code=codigo-da-pagina&state=estado-de-teste-123`, { redirect: 'manual' });
  ok((await fim).t === 'ack', 'no computador, o duckV percebe sozinho que a conta entrou');
  await sleep(500);
  ok(!fs.readdirSync(TMP).some((x) => x.startsWith('duckv-entrar-')), 'o ajudante e o link anotado sao apagados');
  await desligar();

  pedir = await ligar({ SEM_NAVEGADOR: '1' });
  const c = await pedir({ t: 'login', account: 'conta2' });
  ok(c.t === 'ack' && c.url && !c.direto, 'sem o link direto, sobra o caminho do codigo');
  ok((await pedir({ t: 'loginCodigo', account: 'conta2', codigo: 'codigo-colado#1' })).t === 'ack', 'e ele continua funcionando');
} finally {
  await desligar();
  await sleep(300);
  fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(process.exitCode ? '\nAlgum teste falhou.' : '\nEntrar na conta: tudo certo.');
process.exit(process.exitCode || 0);
