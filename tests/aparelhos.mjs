// Varios celulares num computador: cada um com a propria chave, permissao e avisos, e tirar um corta na hora.
// Roda contra um duckV de verdade numa pasta temporaria; a tela e de mentira.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 4000) => { for (const fim = Date.now() + ms; Date.now() < fim; await sleep(30)) { const v = await f(); if (v) return v; } return null; };

const PORTA = 18799;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-aparelhos-'));
const LOG = path.join(tmp, 'ordens.log');
fs.writeFileSync(LOG, '');
const segredo = crypto.randomBytes(32).toString('base64url');
fs.writeFileSync(path.join(tmp, 'config.json'), JSON.stringify({ port: PORTA, agentSecret: segredo }));
fs.writeFileSync(path.join(tmp, 'contas.json'), JSON.stringify([{ id: 'conta1', nome: 'Conta 1', cor: '#ff7a1a', dir: path.join(tmp, 'c1') }]));
// Um celular pareado antes desta versao, quando a permissao da tela era uma so para todos.
const hashDe = (t) => crypto.createHash('sha256').update(t).digest('hex');
const chaveVelha = crypto.randomBytes(32).toString('base64url');
const ARQ = path.join(tmp, 'aparelhos.json');
fs.writeFileSync(ARQ, JSON.stringify([{ id: 'velho', nome: 'Celular velho', hash: hashDe(chaveVelha), criado: 1 }]));
fs.writeFileSync(path.join(tmp, 'prefs.json'), JSON.stringify({ tela: { celular: 'ver', agentes: true } }));

const env = { ...process.env, PAINEL_DATA: tmp, PAINEL_CONTAS: path.join(tmp, 'contas.json'), PAINEL_PORT: String(PORTA), PAINEL_TELA: path.join(ROOT, 'tests/tela-de-mentira.mjs'), PAINEL_TELA_LOG: LOG };
delete env.PAINEL_CODIGO;
const hub = spawn(process.execPath, [path.join(ROOT, 'hub/server.mjs'), '--sem-qr', '--desktop'], { env, stdio: ['pipe', 'ignore', 'inherit', 'ipc'] });
const CHAVE_APP = crypto.randomBytes(32).toString('base64url');
hub.send({ t: 'desktop', chave: CHAVE_APP });
const base = `http://127.0.0.1:${PORTA}`;
const ordens = () => fs.readFileSync(LOG, 'utf8').split('\n').filter((l) => /^[LKTC] /.test(l));
const guardados = () => JSON.parse(fs.readFileSync(ARQ, 'utf8'));

// longe: chega como pelo Tailscale
async function ligar(chave, longe = true) {
  const headers = { cookie: `painel=${chave}`, ...(longe ? { 'x-forwarded-for': '100.64.0.9' } : {}) };
  const a = { headers, estado: null, fechou: null, ws: new WebSocket(`ws://127.0.0.1:${PORTA}/ws`, { headers }) };
  const espera = new Map();
  let ref = 0;
  a.ws.on('message', (r) => {
    const m = JSON.parse(r);
    if (m.t === 'state') a.estado = m;
    else if (m.ref) espera.get(m.ref)?.(m);
  });
  a.ws.on('close', (c) => (a.fechou = c));
  a.ws.on('error', () => (a.fechou ||= 'erro'));
  a.pedir = (o, ms = 8000) => Promise.race([new Promise((r) => { espera.set(++ref, r); a.ws.send(JSON.stringify({ ...o, ref })); }), sleep(ms).then(() => null)]);
  a.http = (c, corpo) => fetch(base + c, { headers, ...(corpo ? { method: 'POST', body: JSON.stringify(corpo) } : {}) });
  await ate(() => a.estado || a.fechou);
  return a;
}
const clicar = { t: 'telaAcao', a: { acao: 'clicar', x: 0.5, y: 0.5 } };

try {
  await ate(() => fetch(base).then(() => true, () => false), 15000);
  const app = await ligar(CHAVE_APP, false);

  // ------------------------------------------------------------ parear dois celulares, um depois do outro
  const link = () => new URL(app.estado.desktop.link).searchParams.get('k');
  const pedir = async (nome) => (await fetch(`${base}/api/parear`, { method: 'POST', body: JSON.stringify({ k: link(), nome }) })).json();
  async function parear(nome) {
    const antes = link();
    const p = await pedir(nome);
    const lib = fetch(`${base}/api/parear/espera`, { method: 'POST', body: JSON.stringify({ espera: p.espera }) }).then((r) => r.json());
    await app.pedir({ t: 'parear', numeros: p.sas });
    await ate(() => link() !== antes);
    return (await lib).chave;
  }
  const tres = [await pedir('X'), await pedir('Y'), await pedir('Z')];
  ok(new Set(tres.map((p) => p.sas)).size === 3, 'pedidos abertos ao mesmo tempo nunca mostram os mesmos numeros');
  await app.pedir({ t: 'parearRecusar' });
  const [ka, kb] = [await parear('Pixel'), await parear('Galaxy')];
  ok(ka && kb && ka !== kb, 'dois celulares pareiam no mesmo computador, cada um com a propria chave');
  const [a, b, velho] = [await ligar(ka), await ligar(kb), await ligar(chaveVelha)];
  ok(a.estado && b.estado && velho.estado, 'os tres ficam ligados ao mesmo tempo');
  ok(typeof a.estado.maquina === 'string' && a.estado.maquina === os.hostname(), 'o celular recebe o nome do computador');
  const idDe = (nome) => app.estado.desktop.aparelhos.find((x) => x.nome === nome)?.id;
  await ate(() => app.estado.desktop.aparelhos.filter((x) => x.ligado).length === 3);
  ok(app.estado.desktop.aparelhos.length === 3 && app.estado.desktop.aparelhos.every((x) => x.ligado && x.visto), 'o computador mostra os tres, ligados agora');
  ok(![a, b].some((x) => /Galaxy|Pixel|Celular velho/.test(JSON.stringify(x.estado))), 'um celular nao fica sabendo dos outros');
  ok(!JSON.stringify(app.estado).includes(guardados()[0].hash), 'nem o resumo da chave sai do servidor');

  // ------------------------------------------------------------ permissao da tela por aparelho
  ok(velho.estado.tela.celular === 'ver', 'quem ja estava pareado fica com a permissao que tinha');
  ok(a.estado.tela.celular === 'nao' && b.estado.tela.celular === 'nao' && (await a.http('/api/tela')).status === 403, 'aparelho novo comeca sem ver a tela');
  ok((await app.pedir({ t: 'telaPermissao', aparelho: idDe('Pixel'), celular: 'controlar' }))?.t === 'ack', 'o computador libera um celular so');
  await ate(() => a.estado.tela.celular === 'controlar');
  ok(a.estado.tela.celular === 'controlar' && b.estado.tela.celular === 'nao' && velho.estado.tela.celular === 'ver', 'so aquele muda');
  ok((await a.pedir(clicar))?.t === 'ack' && ordens().length === 1, 'o liberado clica');
  ok((await b.pedir(clicar))?.t === 'err' && (await velho.pedir(clicar))?.t === 'err' && ordens().length === 1, 'os outros dois nao clicam');
  ok((await b.pedir({ t: 'telaPermissao', aparelho: idDe('Galaxy'), celular: 'controlar' }))?.t === 'err' && b.estado.tela.celular === 'nao', 'um celular nao se libera sozinho');
  ok((await (await a.http('/api/state')).json()).tela.celular === 'controlar' && (await (await b.http('/api/state')).json()).tela.celular === 'nao', 'a rota HTTP conta a mesma permissao');

  // ------------------------------------------------------------ nome
  ok((await app.pedir({ t: 'aparelhoNome', id: idDe('Galaxy'), nome: '  Trabalho\n ' }))?.t === 'ack' && !!(await ate(() => idDe('Trabalho'))), 'o computador muda o nome de um aparelho');
  ok((await app.pedir({ t: 'aparelhoNome', id: idDe('Trabalho'), nome: ' ' }))?.t === 'err', 'nome vazio e recusado');
  ok((await a.pedir({ t: 'aparelhoNome', id: idDe('Trabalho'), nome: 'x' }, 1000)) === null && (await a.pedir({ t: 'aparelhoTirar', id: idDe('Trabalho') }, 1000)) === null, 'um celular nao renomeia nem desconecta outro');

  // ------------------------------------------------------------ tirar um
  await app.pedir({ t: 'telaPermissao', aparelho: idDe('Trabalho'), celular: 'controlar' });
  const feitas = ordens().length;
  // uma mensagem mandada pela metade: o resto so chega depois de o aparelho ser tirado
  const meia = http.request(`${base}/api/verdict`, { method: 'POST', headers: { ...b.headers, 'content-length': 2 } });
  const meiaFim = new Promise((r) => { meia.on('error', () => r('cortada')); meia.on('response', (x) => r(x.statusCode)); });
  meia.write('{');
  // uma foto segurada esperando a tela mudar, no momento em que o aparelho e tirado
  const segurada = b.http('/api/tela?h=0123456789abcdef').then((r) => r.status, () => 'cortada');
  await sleep(400);
  await app.pedir({ t: 'aparelhoTirar', id: idDe('Trabalho') });
  try { for (let i = 0; i < 20; i++) b.ws.send(JSON.stringify(clicar)); } catch { /* ja fechou */ }
  ok((await segurada) !== 200, 'a foto que estava a caminho nao sai');
  ok(!!(await ate(() => b.fechou === 4001)), 'a ligacao dele cai na hora');
  meia.end('}');
  ok((await meiaFim) === 'cortada', 'o que ele tinha mandado pela metade tambem cai');
  await sleep(300);
  ok(ordens().length === feitas, 'nada do que ele mandou depois disso foi feito');
  ok((await b.http('/api/state')).status === 401 && (await ligar(kb)).fechou, 'a chave dele nao entra mais');
  ok(a.fechou === null && (await a.pedir(clicar))?.t === 'ack' && velho.fechou === null, 'os outros continuam ligados');
  ok(!guardados().some((x) => x.nome === 'Trabalho') && guardados().length === 2, 'some do disco tambem');

  // o proprio celular sai sozinho, sem levar os outros
  ok((await velho.http('/api/desparear', {})).status === 200 && (await velho.http('/api/state')).status === 401 && (await a.http('/api/state')).status === 200, 'desparear num celular nao mexe no outro');

  // ------------------------------------------------------------ quem respondeu
  const kc = await parear('Tablet');
  const c = await ligar(kc);
  const ag = new WebSocket(`ws://127.0.0.1:${PORTA}/agent`, { headers: { 'x-painel-secret': segredo } });
  await new Promise((r) => ag.on('open', r));
  ag.send(JSON.stringify({ t: 'hello', account: 'conta1', instance: 's1', sessionId: 'sid-1', cwd: ROOT }));
  ag.send(JSON.stringify({ t: 'perm', request_id: 'abcde', tool_name: 'Bash', description: 'Testa', input_preview: '{"command":"npm test"}' }));
  const tem = (x) => x.estado.instances.find((i) => i.id === 's1')?.perms.length;
  await ate(() => tem(a) && tem(c));
  const msgs = [];
  c.ws.on('message', (r) => { const m = JSON.parse(r); if (m.t === 'msgs' || m.t === 'history') msgs.push(...m.items); });
  c.ws.send(JSON.stringify({ t: 'open', instance: 's1' }));
  const [r1, r2] = await Promise.all([a.pedir({ t: 'verdict', instance: 's1', request_id: 'abcde', behavior: 'allow' }), c.pedir({ t: 'verdict', instance: 's1', request_id: 'abcde', behavior: 'deny' })]);
  ok([r1, r2].filter((r) => r?.t === 'ack').length === 1 && [r1, r2].some((r) => /já foi respondido/.test(r?.msg || '')), 'dois celulares respondem ao mesmo pedido: so o primeiro vale');
  ok(!!(await ate(() => !tem(a) && !tem(c))), 'o pedido some dos dois');
  ok(!!(await ate(() => msgs.some((m) => /^Você (aceitou \(Pixel\)|recusou \(Tablet\)): rodar um comando/.test(m.text)))), 'a conversa diz de qual aparelho veio a resposta');
  // 401 faz o app esquecer o computador: um nome que o duckV ainda nao reconhece tem de dar outra resposta
  const recusa = (headers) => new Promise((r) => {
    const w = new WebSocket(`ws://127.0.0.1:${PORTA}/ws`, { headers });
    w.on('unexpected-response', (_q, res) => (res.resume(), r(res.statusCode)));
    w.on('open', () => (w.close(), r(101)));
    w.on('error', () => {});
  });
  ok((await recusa({ ...a.headers, host: 'duckv-pc.rede.ts.net' })) === 421, 'nome da rede ainda desconhecido nao desconecta o celular (421)');
  ok((await recusa({ cookie: 'painel=inventada', 'x-forwarded-for': '100.64.0.9' })) === 401, 'chave invalida continua dando 401');

  // ------------------------------------------------------------ tunel da previa
  const site = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/plain' }).end(`site ${q.url}`)).listen(0, '127.0.0.1');
  await new Promise((r) => site.once('listening', r));
  const pt = site.address().port;
  const conversa = path.join(tmp, 'conversa.jsonl');
  fs.writeFileSync(conversa, JSON.stringify({ type: 'assistant', uuid: 'u1', timestamp: new Date().toISOString(), message: { id: 'm1', content: [{ type: 'text', text: `Pronto: http://localhost:${pt}` }] } }) + '\n');
  await fetch(`${base}/ingest/hook`, { method: 'POST', headers: { 'x-painel-secret': segredo }, body: JSON.stringify({ account: 'conta1', instance: 's1', event: { hook_event_name: 'UserPromptSubmit', session_id: 'sid-1', transcript_path: conversa } }) });
  ok(!!(await ate(() => a.estado.instances.find((i) => i.id === 's1')?.previas?.portas.includes(pt), 6000)), 'o endereco localhost da conversa vira previa');
  const tunel = (chave, porta, extra = { 'x-duckv-previa': '1' }) => new Promise((r) => {
    const w = new WebSocket(`ws://127.0.0.1:${PORTA}/api/tunel/s1/${porta}`, { headers: { cookie: `painel=${chave}`, 'x-forwarded-for': '100.64.0.9', ...extra } });
    w.on('open', () => r(w));
    w.on('unexpected-response', (_, x) => r(x.statusCode));
    w.on('error', () => r('erro'));
  });
  const tu = await tunel(kc, pt);
  let veio = '';
  tu.on?.('message', (d) => (veio += d));
  tu.send?.('GET /oi HTTP/1.1\r\nHost: localhost\r\n\r\n');
  ok(!!(await ate(() => veio.includes('site /oi'))), 'o celular pareado chega ao site pelo tunel');
  ok((await tunel(kc, PORTA)) === 404 && (await tunel(kc, 22)) === 404, 'so as portas que apareceram na conversa');
  ok((await tunel('chave-inventada', pt)) === 401, 'aparelho sem chave nao abre tunel');
  ok(typeof (await tunel(kc, pt, {})) !== 'object', 'uma pagina no navegador, sem a marca do app, nao abre tunel');
  await c.http('/api/desparear', {});
  ok(!!(await ate(() => tu.readyState === 3)), 'desconectar o celular corta o tunel aberto');
  site.closeAllConnections();
  site.close();

  // ------------------------------------------------------------ app fechado: so o que vira aviso sai na hora
  {
    let chegou = 0;
    a.ws.on('message', (r) => JSON.parse(r).t === 'state' && chegou++);
    const gancho = (event) => fetch(`${base}/ingest/hook`, { method: 'POST', headers: { 'x-painel-secret': segredo }, body: JSON.stringify({ account: 'conta1', instance: 's1', event }) });
    a.ws.send(JSON.stringify({ t: 'vis', visible: false }));
    ag.send(JSON.stringify({ t: 'perm', request_id: 'antes', tool_name: 'Bash', description: 'Primeiro', input_preview: '{}' }));
    await ate(() => tem(a) === 1);
    await sleep(600);
    chegou = 0;
    for (const f of ['a.js', 'b.js', 'c.js']) {
      await gancho({ hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: f }, tool_use_id: f });
      await sleep(400);
    }
    ok(chegou <= 1, `com o app fechado, o passo a passo do agente nao gasta a bateria do celular (${chegou} envios)`);
    ag.send(JSON.stringify({ t: 'perm', request_id: 'fghij', tool_name: 'Bash', description: 'Testa', input_preview: '{"command":"npm test"}' }));
    ok(!!(await ate(() => tem(a) === 2, 2000)), 'mas um pedido de permissao chega na hora');
    a.ws.send(JSON.stringify({ t: 'vis', visible: true }));
    await a.pedir({ t: 'verdict', instance: 's1', request_id: 'fghij', behavior: 'deny' });
  }

  // uma conversa longa abre so com o fim dela, e diz quanto falta
  let hist = null;
  a.ws.on('message', (r) => { const m = JSON.parse(r); if (m.t === 'history' && m.instance === 's1') hist = m; });
  a.ws.send(JSON.stringify({ t: 'open', instance: 's1' }));
  const inteira = (await ate(() => hist)).items.length;
  hist = null;
  a.ws.send(JSON.stringify({ t: 'open', instance: 's1', ultimas: 1 }));
  await ate(() => hist);
  ok(inteira >= 2 && hist?.items.length === 1 && hist.faltam === inteira - 1, `conversa longa abre pelo fim (${hist?.items.length} de ${inteira}, faltam ${hist?.faltam})`);

  // ------------------------------------------------------------ tirar todos
  const antigo = link();
  const pendente = await pedir('Intruso');
  ok((await a.pedir({ t: 'aparelhoTirarTodos' }, 1000)) === null && guardados().length === 1, 'um celular nao desconecta todos');
  ok((await app.pedir({ t: 'aparelhoTirarTodos' }))?.t === 'ack' && guardados().length === 0, 'o computador desconecta todos de uma vez');
  ok(!!(await ate(() => a.fechou === 4001 && c.fechou === 4001)) && (await a.http('/api/state')).status === 401 && (await c.http('/api/state')).status === 401, 'todos caem na hora e nenhuma chave entra mais');
  const intruso = await (await fetch(`${base}/api/parear/espera`, { method: 'POST', body: JSON.stringify({ espera: pendente.espera }) })).json();
  await ate(() => link() !== antigo);
  ok(link() !== antigo && intruso.estado === 'negado' && !intruso.chave, 'o codigo muda e quem esperava e recusado');
  ok(app.fechou === null, 'a janela do computador continua');
} finally {
  hub.kill();
  await sleep(300);
  fs.rmSync(tmp, { recursive: true, force: true });
}
