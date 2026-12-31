// Previas e arquivos de uma sessao: so o que apareceu nela, nada fora da pasta do projeto, nada escondido.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import WebSocket, { WebSocketServer, createWebSocketStream } from 'ws';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pv = await import(pathToFileURL(path.join(ROOT, 'hub/previas.mjs')).href);
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };

const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-previa-'));
fs.writeFileSync(path.join(proj, 'index.html'), '<h1>oi</h1>');
fs.writeFileSync(path.join(proj, '.env'), 'SEGREDO=1');
fs.writeFileSync(path.join(proj, 'app.ts'), 'codigo');
const inst = { cwd: proj };

// texto da conversa
pv.lerTexto(inst, 'Pronto! Local: http://localhost:5173/ e tambem http://127.0.0.1:8765', 8765);
ok(inst.previas.portas.includes(5173), 'porta de localhost na conversa vira previa');
ok(!inst.previas.portas.includes(8765), 'a porta do proprio duckV nunca vira previa');
pv.lerTexto(inst, 'http://localhost:22 e http://localhost:80', 8765);
ok(!inst.previas.portas.includes(22) && !inst.previas.portas.includes(80), 'portas de sistema ficam de fora');
pv.lerTexto(inst, 'Publiquei: https://claude.ai/code/artifact/abc123-def', 8765);
ok(inst.previas.artefatos[0] === 'https://claude.ai/code/artifact/abc123-def', 'link de artefato do claude.ai entra na lista');

// arquivos criados
ok(pv.lerArquivo(inst, path.join(proj, 'index.html')) && inst.previas.arquivos[0] === 'index.html', 'HTML criado no projeto entra na lista');
ok(!pv.lerArquivo(inst, path.join(proj, 'app.ts')), 'codigo-fonte nao entra na lista');
ok(!pv.lerArquivo(inst, path.join(os.tmpdir(), 'fora.html')), 'arquivo fora do projeto nao entra');
ok(pv.dentroDoProjeto(inst, '../fora.html') === null, 'caminho com .. e recusado');
ok(pv.dentroDoProjeto(inst, '.env') === null && pv.dentroDoProjeto(inst, 'node_modules/x/a.js') === null, '.env e node_modules sao recusados');

// servir da pasta
const res = () => {
  const r = { code: 0, body: '', writeHead(c) { r.code = c; return r; }, end(b) { r.body += b || ''; r.feito(); }, write(b) { r.body += b; return true; }, on() { return r; }, once() { return r; }, emit() { return true; }, removeListener() { return r; } };
  r.pronto = new Promise((f) => (r.feito = f));
  return r;
};
const q0 = { headers: {}, on() {} };
let r = res();
pv.servirDaPasta(q0, r, inst, '.env', {});
ok(r.code === 404, '.env nao e servido');
r = res();
pv.servirDaPasta(q0, r, inst, '..%2F..%2Fwindows%2Fwin.ini', {});
ok(r.code === 404, 'caminho para fora do projeto nao e servido');

r = res();
pv.servirDaPasta(q0, r, inst, 'index.html', {}, [path.join(proj, 'nao-existe'), proj]);
ok(r.code === 404, 'nada sai da pasta de login das contas nem da pasta de chaves do duckV');
{
  fs.writeFileSync(path.join(proj, 'vazio.css'), '');
  const s = http.createServer((q, x) => pv.servirDaPasta(q, x, inst, q.url.slice(1), {}, [path.join(proj, 'nao-existe')])).listen(0);
  await new Promise((f) => s.once('listening', f));
  const v = await fetch(`http://127.0.0.1:${s.address().port}/vazio.css`);
  ok(v.status === 200 && (await v.text()) === '', 'arquivo vazio abre vazio, sem derrubar o servidor');
  s.close();
}

// repasse para o servidor de desenvolvimento
const dev = http.createServer((q, s) => s.end(`pagina ${q.url} cookie=${q.headers.cookie || 'nenhum'}`)).listen(0);
await new Promise((f) => dev.once('listening', f));
const porta = dev.address().port;
const hub = http.createServer((q, s) => {
  const [, p, ...resto] = q.url.split('/');
  pv.repassar(q, s, inst, Number(p), '/' + resto.join('/'), {});
}).listen(0);
await new Promise((f) => hub.once('listening', f));
const base = `http://127.0.0.1:${hub.address().port}`;
let resp = await fetch(`${base}/${porta}/src/main.js?v=1`, { headers: { cookie: 'painel=chave-do-celular' } });
ok(resp.status === 404, 'porta que nao apareceu na sessao e recusada');
pv.lerTexto(inst, `rodando em http://localhost:${porta}`, 8765);
resp = await fetch(`${base}/${porta}/src/main.js?v=1`, { headers: { cookie: 'painel=chave-do-celular' } });
const txt = await resp.text();
ok(resp.status === 200 && txt.startsWith('pagina /src/main.js?v=1'), 'a previa repassa caminho e consulta');
ok(txt.endsWith('cookie=nenhum'), 'a chave do celular nao chega ao servidor de desenvolvimento');

// tunel: os bytes passam como sao, e o que uma pagina de verdade precisa funciona
{
  const visto = [];
  const site = http.createServer(async (q, s) => {
    let corpo = '';
    for await (const p of q) corpo += p;
    visto.push(q.method);
    if (q.url === '/entrar') return s.writeHead(302, { Location: '/dentro', 'Set-Cookie': 'login=sim; Path=/' }).end();
    s.writeHead(200, { 'content-type': 'text/plain' }).end(`${q.method} ${q.url} ${corpo.length} ${q.headers.cookie || ''}`);
  });
  const eco = new WebSocketServer({ server: site });
  eco.on('connection', (w) => w.on('message', (d) => w.send(`eco ${d}`)));
  // so em ::1, como o Vite no Windows; sem IPv6 na maquina, em 127.0.0.1
  await new Promise((f) => site.once('error', () => site.listen(0, '127.0.0.1', f)).listen(0, '::1', f));
  const destino = site.address().port;
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  let alvo = destino;
  wss.on('connection', (w) => pv.tunel(w, alvo));
  await new Promise((f) => wss.once('listening', f));
  // o que o celular faz: uma porta local em que cada conexao vira um tunel
  const celular = net.createServer((s) => {
    const d = createWebSocketStream(new WebSocket(`ws://127.0.0.1:${wss.address().port}`));
    d.on('error', () => s.destroy());
    s.on('error', () => d.destroy());
    s.pipe(d).pipe(s);
  }).listen(0, '127.0.0.1');
  await new Promise((f) => celular.once('listening', f));
  const url = `http://127.0.0.1:${celular.address().port}`;
  const grande = 'x'.repeat(3_000_000);
  ok((await (await fetch(`${url}/enviar`, { method: 'POST', body: grande })).text()) === 'POST /enviar 3000000 ', 'tunel: formulario e envio grande chegam inteiros');
  const e = await fetch(`${url}/entrar`, { redirect: 'manual' });
  ok(e.status === 302 && e.headers.get('location') === '/dentro' && e.headers.get('set-cookie')?.startsWith('login=sim'), 'tunel: redirecionamento e login da pagina passam');
  const vivo = new WebSocket(url.replace('http', 'ws'));
  const volta = await new Promise((f) => { vivo.on('open', () => vivo.send('oi')); vivo.on('message', (m) => f(String(m))); vivo.on('error', (x) => f(x.message)); });
  ok(volta === 'eco oi', 'tunel: a atualizacao ao vivo (WebSocket) funciona');
  vivo.terminate();
  alvo = 1; // ninguem atende
  // conexao nova: o fetch reaproveitaria uma que ja estava aberta
  const fora = await new Promise((f) => http.get(url, { agent: false }, async (x) => { let t = ''; for await (const c of x) t += c; f(`${x.statusCode} ${t}`); }).on('error', (x) => f(x.message)));
  ok(fora.startsWith('502') && fora.includes('não respondeu'), `tunel: servidor desligado vira um aviso claro (${fora.slice(0, 40)})`);
  celular.close();
  wss.close();
  site.closeAllConnections();
  site.close();
}

// video: o celular pede um trecho
{
  fs.writeFileSync(path.join(proj, 'v.mp4'), '0123456789');
  const s = http.createServer((q, x) => pv.servirDaPasta(q, x, inst, 'v.mp4', {})).listen(0);
  await new Promise((f) => s.once('listening', f));
  const t = await fetch(`http://127.0.0.1:${s.address().port}/`, { headers: { range: 'bytes=2-4' } });
  ok(t.status === 206 && t.headers.get('content-range') === 'bytes 2-4/10' && (await t.text()) === '234', 'arquivo da pasta aceita pedir so um trecho (video)');
  s.closeAllConnections();
  s.close();
}

dev.close();
hub.close();
fs.rmSync(proj, { recursive: true, force: true });
