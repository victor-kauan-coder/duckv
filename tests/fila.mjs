// O que acaba sem aviso nao fica preso no celular: turno interrompido, pedido respondido no terminal,
// comando local e fila de mensagens. No lugar do Claude Code roda o terminal de mentira.
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { parseEntry } from '../hub/transcript.mjs';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(AQUI, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-teste-fila-'));
const PORT = '18777';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };
const proj = fs.mkdtempSync(path.join(os.homedir(), 'duckv-teste-fila-'));
fs.writeFileSync(path.join(TMP, 'contas.json'), JSON.stringify([{ id: 'conta1', nome: 'Conta 1', cor: '#ff7a1a', dir: path.join(TMP, 'c1') }]));

// ---- leitura do historico
const linhaCmd = { type: 'system', subtype: 'local_command', uuid: 'u1', timestamp: new Date().toISOString(), content: '<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>opus</command-args>' };
ok(parseEntry(linhaCmd).items[0]?.text === '/model opus', 'comando local (/model) entra na conversa, e o "Enviando" do celular some');
ok(parseEntry({ ...linhaCmd, content: '<local-command-stdout>Set model</local-command-stdout>' }).items.length === 0, 'a saida do comando local fica de fora');
const interrompido = (ts) => ({ type: 'user', uuid: `i${ts}`, timestamp: new Date(ts).toISOString(), message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } });
ok(parseEntry(interrompido(5000)).interrompido === 5000, 'a interrupcao e reconhecida, com a hora');
ok(!parseEntry({ type: 'user', uuid: 'x', message: { content: 'explique "[Request interrupted by user]"' } }).interrompido, 'citar a frase numa mensagem nao interrompe nada');

// ---- com o servidor
const env = { ...process.env, PAINEL_CODIGO: 'codigo-de-teste-fila-0123456789', PAINEL_PORT: PORT, PAINEL_DATA: TMP, PAINEL_CONTAS: path.join(TMP, 'contas.json'), FAKE_HOOK: path.join(ROOT, 'agent/hook.mjs'), PAINEL_CLAUDE_CMD: JSON.stringify([process.execPath, path.join(AQUI, 'terminal-de-mentira.mjs')]) };
const hub = spawn(process.execPath, [path.join(ROOT, 'hub/server.mjs'), '--sem-qr'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const base = `http://127.0.0.1:${PORT}`;
const ate = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await cond()) return true; } catch { /* ainda nao */ } await sleep(100); } return false; };
let par = null;
await ate(async () => (par = await fetch(`${base}/parear?k=codigo-de-teste-fila-0123456789`, { redirect: 'manual' })), 20000);
const cookie = par.headers.get('set-cookie').split(';')[0];
const cfg = JSON.parse(fs.readFileSync(path.join(TMP, 'config.json'), 'utf8'));
const phone = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { cookie } });
let state = null, screen = null, ref = 0;
const replies = new Map();
phone.on('message', (r) => { const m = JSON.parse(r); if (m.t === 'state') state = m; else if (m.t === 'screen') screen = m; else if (m.ref) replies.get(m.ref)?.(m); });
await new Promise((r) => phone.on('open', r));
const ask = (o) => new Promise((res) => { o.ref = ++ref; replies.set(o.ref, res); phone.send(JSON.stringify(o)); });
const texto = () => (screen?.lines || []).join('\n');
const st = await ask({ t: 'start', account: 'conta1', cwd: proj, model: 'sonnet', cols: 90, rows: 30 });
const id = st.instance;
const s = () => state.instances.find((i) => i.id === id);
await ate(() => s()?.pergunta);
await ask({ t: 'key', instance: id, key: '1' });
await ate(() => s().pergunta === null);
phone.send(JSON.stringify({ t: 'term', instance: id, on: true, cols: 90, rows: 30 }));

const CONVERSA = path.join(TMP, 'conversa.jsonl');
fs.writeFileSync(CONVERSA, '');
const grava = (o) => fs.appendFileSync(CONVERSA, `${JSON.stringify(o)}\n`);
const post = (p, event) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-painel-secret': cfg.agentSecret }, body: JSON.stringify({ account: 'conta1', instance: id, event }) });
const gancho = (nome, extra = {}) => post('/ingest/hook', { hook_event_name: nome, session_id: 'sessao-fila', transcript_path: CONVERSA, cwd: proj, ...extra });

// 1. turno interrompido sem Stop: a fila anda e a sessao volta a esperar voce
await gancho('UserPromptSubmit');
await ate(() => s().status === 'working');
await ask({ t: 'send', instance: id, text: 'depois da interrupcao' });
ok(await ate(() => s().fila.length === 1), 'com o agente trabalhando, a mensagem espera na fila');
ok((await ask({ t: 'send', instance: id, text: 'mais uma' })).t === 'ack' && await ate(() => s().fila.length === 2), 'com uma na fila, da para mandar outra');
await ask({ t: 'filaTirar', instance: id, id: s().fila[1].id });
grava(interrompido(Date.now() - 60_000));
await sleep(1600);
ok(s().status === 'working' && s().fila.length === 1, 'uma interrupcao antiga nao mexe no turno de agora');
grava(interrompido(Date.now()));
ok(await ate(() => s().fila.length === 0 && /got: "depois da interrupcao"/.test(texto())), 'interrompido sem aviso de fim: a mensagem da fila segue');

// 2. pedido recusado no terminal: o cartao sai do celular
await gancho('UserPromptSubmit');
await gancho('PermissionRequest', { tool_name: 'Bash', tool_use_id: 'tu9', tool_summary: 'npm test' });
ok(s().status === 'waiting' || await ate(() => s().status === 'waiting'), 'o pedido do terminal aparece como espera');
grava(interrompido(Date.now()));
ok(await ate(() => s().status === 'idle' && !s().localAsk), 'recusado no terminal, o pedido some do celular');

// 3. pedido aceito no terminal enquanto o celular tambem o mostrava
await ask({ t: 'send', instance: id, text: 'pergunta' });
await ate(() => s().pergunta?.titulo.includes('proceed'));
const pedido = post('/ingest/permission', { tool_name: 'Bash', tool_use_id: 'tu10', tool_summary: 'demora muito', tool_preview: '{}' });
await ate(() => s().perms.length === 1);
await sleep(1500);
ok(s().perms.length === 1, 'com a pergunta na tela, o pedido continua no celular');
await ask({ t: 'key', instance: id, key: '1' });
ok(await ate(() => s().perms.length === 0 && s().status === 'working', 6000), 'respondido no terminal, o pedido sai do celular sem esperar a ferramenta acabar');
await pedido;
ok(!s().localAsk, 'e nao vira "espera uma resposta na tela"');

// 4. respondido pelo celular: a mesma pergunta nao pisca de novo
await gancho('Stop');
await ate(() => s().status === 'idle');
await ask({ t: 'send', instance: id, text: 'pergunta' });
await ate(() => s().pergunta);
const pedido2 = post('/ingest/permission', { tool_name: 'Bash', tool_use_id: 'tu11', tool_summary: 'x', tool_preview: '{}' });
await ate(() => s().perms.length === 1);
phone.send(JSON.stringify({ t: 'term', instance: id, on: true, cols: 91, rows: 30 }));
await sleep(700);
await ask({ t: 'verdict', instance: id, request_id: s().perms[0].id, behavior: 'allow' });
await ate(() => s().perms.length === 0);
ok(s().pergunta === null, 'respondido pelo celular, a mesma pergunta nao reaparece');
await pedido2;
ok(await ate(() => s().pergunta !== null, 7000), 'se a pergunta continuar na tela, ela volta para o celular');
await ask({ t: 'key', instance: id, key: '1' });
await ate(() => s().pergunta === null);

// 5. "enviar agora": passa na frente e interrompe
await gancho('UserPromptSubmit');
await ate(() => s().status === 'working');
await ask({ t: 'send', instance: id, text: 'primeira' });
await ask({ t: 'send', instance: id, text: 'urgente' });
await ate(() => s().fila.length === 2);
const r = await ask({ t: 'filaAgora', instance: id, id: s().fila[1].id });
ok(r.t === 'ack' && await ate(() => /got: "primeira"/.test(texto())), 'a fila inteira segue depois de "enviar agora"');
const tela = texto();
ok(/esc/.test(tela) && tela.indexOf('got: "urgente"') >= 0 && tela.indexOf('got: "urgente"') < tela.indexOf('got: "primeira"'), 'a escolhida vai antes das outras');
ok((await ask({ t: 'filaAgora', instance: id, id: 'f999' })).t === 'err', 'mensagem que ja saiu da fila responde com erro');

// 6. o painel de um comando (/cost) toma o lugar da caixa: nada cai dentro dele, e o que vem depois o fecha
await gancho('Stop');
await ate(() => s().fila.length === 0);
await sleep(2200);
await ask({ t: 'send', instance: id, text: '/cost' });
ok(await ate(() => /esc to close/.test(texto())), 'o comando abre o painel dele');
await sleep(1500);
ok(/esc to close/.test(texto()) && !/caiu no painel/.test(texto()), 'o painel fica aberto, sem Enter a mais');
await ask({ t: 'send', instance: id, text: 'depois do painel' });
ok(await ate(() => /got: "depois do painel"/.test(texto())) && !/caiu no painel/.test(texto()), 'a mensagem seguinte fecha o painel e entra inteira');

// 7. campo da tela do terminal: nao gruda no que ja estava na caixa
await sleep(2200);
for (const k of 'abc') await ask({ t: 'key', instance: id, key: k });
await ate(() => /> abc/.test(texto()));
await ask({ t: 'digitar', instance: id, text: '/model opus' });
ok(await ate(() => /Model set to opus/.test(texto())), 'comando digitado no terminal nao gruda no rascunho');

phone.close();
hub.kill();
await sleep(500);
for (const p of [TMP, proj]) try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* o terminal ainda segura a pasta */ }
console.log(process.exitCode ? '\nAlgum teste falhou.' : '\nFila e pedidos: tudo certo.');
process.exit(process.exitCode || 0);
