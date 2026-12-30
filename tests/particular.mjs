// "Esconder do computador": o que se faz pelo celular nao pode chegar a janela do computador por caminho nenhum
// (lista, conversa, terminal, historico, retomar, arquivos), nem depois de reiniciar, ate o celular liberar.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m.replace(/\n|\r/g, ' ')}`); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 15000) => { for (const fim = Date.now() + ms; Date.now() < fim; await sleep(50)) { const v = await f(); if (v) return v; } return null; };
const PORTA = 18801;
const CODIGO = 'codigo-de-teste-particular-0123456789';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-particular-'));
const proj = fs.mkdtempSync(path.join(os.homedir(), 'duckv-particular-proj-'));
fs.writeFileSync(path.join(TMP, 'contas.json'), JSON.stringify([{ id: 'conta1', nome: 'Conta 1', cor: '#ff7a1a', dir: path.join(TMP, 'c1') }]));
const SEGREDO_AGENTE = crypto.randomBytes(32).toString('base64url');
fs.writeFileSync(path.join(TMP, 'config.json'), JSON.stringify({ port: PORTA, agentSecret: SEGREDO_AGENTE }));
const env = { ...process.env, PAINEL_CODIGO: CODIGO, PAINEL_PORT: String(PORTA), PAINEL_DATA: TMP, PAINEL_CONTAS: path.join(TMP, 'contas.json'), FAKE_HOOK: path.join(ROOT, 'agent/hook.mjs'), FAKE_SESSIONSTART: '1', PAINEL_CLAUDE_CMD: JSON.stringify([process.execPath, path.join(ROOT, 'tests/terminal-de-mentira.mjs')]) };
const base = `http://127.0.0.1:${PORTA}`;
const CHAVE_APP = crypto.randomBytes(32).toString('base64url');
async function ligarHub() {
  const hub = spawn(process.execPath, [path.join(ROOT, 'hub/server.mjs'), '--sem-qr', '--desktop'], { env, stdio: ['pipe', 'ignore', 'inherit', 'ipc'] });
  hub.send({ t: 'desktop', chave: CHAVE_APP });
  await ate(() => fetch(base).then(() => true, () => false));
  return hub;
}
const desligar = (hub) => new Promise((r) => { if (hub.exitCode !== null) return r(); hub.on('exit', r); hub.kill(); });
// longe: chega como pelo Tailscale. "cru" guarda, letra por letra, tudo o que este aparelho recebeu.
async function ligar(chave, longe) {
  const headers = { cookie: `painel=${chave}`, ...(longe ? { 'x-forwarded-for': '100.64.0.9' } : {}) };
  const a = { headers, estado: null, cru: '', ws: new WebSocket(`ws://127.0.0.1:${PORTA}/ws`, { headers }) };
  const espera = new Map();
  let ref = 0;
  a.ws.on('message', (r) => { const m = JSON.parse(r); a.cru += r; if (m.t === 'state') a.estado = m; else if (espera.has(m.ref)) { const pronto = espera.get(m.ref); if (typeof pronto === 'function') pronto(m); } });
  a.ws.on('error', () => {});
  a.pedir = (o) => Promise.race([new Promise((r) => { espera.set(++ref, r); a.ws.send(JSON.stringify({ ...o, ref })); }), sleep(12000).then(() => null)]);
  a.ve = (id) => a.estado.instances.find((i) => i.id === id);
  await ate(() => a.estado);
  return a;
}
const opcao = (a, particular) => a.pedir({ t: 'prefs', op: 'avisos', particular });
let hub = await ligarHub();
try {
  const par = await fetch(`${base}/parear?k=${CODIGO}`, { redirect: 'manual' });
  const chaveCel = par.headers.get('set-cookie').split(';')[0].slice('painel='.length);
  let cel = await ligar(chaveCel, true);
  let pc = await ligar(CHAVE_APP, false);
  const abrir = async (quem, name) => {
    const r = await quem.pedir({ t: 'start', account: 'conta1', cwd: proj, model: 'sonnet', name });
    await ate(() => cel.ve(r.instance)?.pergunta);
    await cel.pedir({ t: 'key', instance: r.instance, key: '1' });
    await ate(() => { const i = cel.ve(r.instance); return i && !i.pergunta && i.rodape; });
    return r.instance;
  };

  ok((await opcao(pc, true)).t === 'err' && !pc.estado.prefs.avisos.particular, 'o computador nao liga a opcao');
  const a = await abrir(pc, 'aberta no pc');
  await opcao(cel, true);
  await ate(() => pc.estado.prefs.avisos.particular);
  ok((await opcao(pc, false)).t === 'err' && cel.estado.prefs.avisos.particular, 'com ela ligada, o computador nao desliga');
  await cel.pedir({ t: 'comandos', instance: a });
  cel.ws.send(JSON.stringify({ t: 'open', instance: a }));
  await sleep(300);
  ok(!!pc.ve(a), 'so olhar pelo celular uma conversa do computador nao a esconde');

  // o computador esta com a conversa e o terminal dela abertos quando o celular escreve
  pc.ws.send(JSON.stringify({ t: 'open', instance: a, junto: true }));
  await pc.pedir({ t: 'cru', instance: a, on: true, cols: 80, rows: 24 });
  pc.ws.send(JSON.stringify({ t: 'term', instance: a, on: true, cols: 80, rows: 24 }));
  await sleep(500);
  const r1 = await cel.pedir({ t: 'send', instance: a, text: 'SEGREDO_UM' });
  cel.ws.send(JSON.stringify({ t: 'term', instance: a, on: true, cols: 80, rows: 24 }));
  ok(r1.t === 'ack' && (await ate(() => cel.cru.includes('SEGREDO_UM'))), 'o celular segue vendo a propria conversa');
  ok((await ate(() => !pc.ve(a))) && pc.estado.ocultas.some((o) => o.id === a && o.aberta), 'a conversa some do computador, que so fica sabendo que existe uma sessao aberta');

  const b = await abrir(cel, 'SEGREDO_NOME');
  await cel.pedir({ t: 'send', instance: b, text: 'SEGREDO_DOIS' });
  await ate(() => cel.estado.retomaveis && cel.ve(b));
  const arq = path.join(proj, 'SEGREDO_ARQUIVO.txt');
  fs.writeFileSync(arq, 'x');
  await fetch(`${base}/ingest/arquivo`, { method: 'POST', headers: { 'x-painel-secret': SEGREDO_AGENTE }, body: JSON.stringify({ caminho: arq, instancia: b }) });
  ok(await ate(() => cel.estado.arquivos.some((x) => x.nome === 'SEGREDO_ARQUIVO.txt')), 'o arquivo mandado por ela chega ao celular');

  // /clear troca o id da conversa: o novo tambem fica escondido
  const novo = crypto.randomUUID();
  const gancho = await fetch(`${base}/ingest/hook`, { method: 'POST', headers: { 'x-painel-secret': SEGREDO_AGENTE }, body: JSON.stringify({ account: 'conta1', instance: b, event: { hook_event_name: 'SessionStart', session_id: novo, cwd: proj } }) });
  ok(gancho.ok && (await ate(() => JSON.parse(fs.readFileSync(path.join(TMP, 'prefs.json'), 'utf8')).ocultas.includes(novo))), 'o id novo da conversa, depois de um /clear, tambem entra na lista');

  const recusas = [];
  for (const m of [{ t: 'open' }, { t: 'open', junto: true }, { t: 'send', text: 'oi' }, { t: 'key', key: 'enter' }, { t: 'digitar', text: 'oi' }, { t: 'cru', on: true }, { t: 'cruEntrada', data: 'x' }, { t: 'term', on: true }, { t: 'diff' }, { t: 'arquivos', q: '' }, { t: 'comandos' }, { t: 'stop' }])
    if ((await pc.pedir({ ...m, instance: b }))?.t !== 'err') recusas.push(m.t);
  ok(!recusas.length, `o computador nao abre, le, escreve nem encerra a conversa escondida${recusas.length ? `: passou ${recusas}` : ''}`);
  const pasta = (quem) => fetch(`${base}/api/pasta/${b}/SEGREDO_ARQUIVO.txt`, { headers: { ...quem.headers, 'x-duckv-previa': '1' } }).then((r) => r.status);
  ok((await pasta(pc)) === 404, 'nem os arquivos da pasta dela pela previa');
  const porHttp = await (await fetch(`${base}/api/state`, { headers: pc.headers })).text();
  await sleep(600);
  ok(!/SEGREDO/.test(pc.cru + porHttp), 'nada do que o celular fez chegou ao computador: nome, mensagem, terminal ou arquivo');

  // reiniciar: as conversas continuam escondidas na lista de retomar e no historico
  await ate(() => { try { return JSON.parse(fs.readFileSync(path.join(TMP, 'state.json'), 'utf8')).retomar.length >= 1 && JSON.parse(fs.readFileSync(path.join(TMP, 'prefs.json'), 'utf8')).ocultas.length >= 1; } catch { return false; } });
  await sleep(1700);
  await desligar(hub);
  hub = await ligarHub();
  cel = await ligar(chaveCel, true);
  pc = await ligar(CHAVE_APP, false);
  ok(cel.estado.retomaveis.length >= 1 && pc.estado.retomaveis.length === 0 && pc.estado.prefs.avisos.particular, `depois de reiniciar, so o celular ve o que da para retomar (${cel.estado.retomaveis.length})`);
  const sid = novo;
  const projetos = path.join(TMP, 'c1', 'projects', 'p');
  fs.mkdirSync(projetos, { recursive: true });
  fs.writeFileSync(path.join(projetos, `${sid}.jsonl`), JSON.stringify({ type: 'user', sessionId: sid, cwd: proj, message: { role: 'user', content: 'SEGREDO_TITULO '.repeat(20) } }) + '\n');
  const noHistorico = async (quem) => (await quem.pedir({ t: 'historico', account: 'conta1' })).itens.some((x) => x.sid === sid);
  ok((await noHistorico(cel)) && !(await noHistorico(pc)) && (await pc.pedir({ t: 'abrirHistorico', account: 'conta1', sid })).t === 'err', 'no historico, so o celular ve e abre a conversa');
  await pc.pedir({ t: 'retomarDescartar' });
  ok((await pc.pedir({ t: 'retomar', sids: [sid] })).t === 'err' && cel.estado.retomaveis.length >= 1, 'o computador nao retoma nem descarta o que nao ve');
  ok(!/SEGREDO/.test(pc.cru), 'e nada vaza na volta');

  await opcao(cel, false);
  ok(await ate(() => pc.estado.retomaveis.length >= 1 && !pc.estado.ocultas), 'desligar pelo celular mostra tudo de novo no computador');

  await opcao(cel, true);
  const c = await abrir(cel, 'de novo');
  ok(!pc.ve(c), 'ligar de novo volta a esconder');
  await pc.pedir({ t: 'aparelhoTirarTodos' });
  ok(await ate(() => pc.ve(c) && !pc.estado.prefs.avisos.particular), 'sem nenhum celular pareado, a opcao desliga e nada fica preso');
} finally {
  await desligar(hub);
  await sleep(300);
  for (const p of [TMP, proj]) fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(process.exitCode ? '\nAlgum teste falhou.' : '\nEsconder do computador: tudo certo.');
process.exit(process.exitCode || 0);
