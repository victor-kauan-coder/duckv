// Tela do computador: quem pode ver e mexer, a liberacao por sessao, a pausa quando a pessoa assume e o
// que fica no registro. O ajudante e de mentira (tela-de-mentira.mjs): nenhum clique acontece de verdade.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { limiteDaFoto, normalizarTecla, traduzir } from '../hub/tela.mjs';
import { FERRAMENTAS_TELA, acoesDe } from '../agent/ferramentas-tela.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 4000) => { for (const fim = Date.now() + ms; Date.now() < fim; await sleep(30)) { const v = await f(); if (v) return v; } return null; };

// ---------------------------------------------------------------- contas de coordenada e teclas
const foto = { mon: 1, w: 2560, h: 1440, iw: 1280, ih: 720 };
ok(traduzir({ acao: 'clicar', x: 100, y: 50 }, foto).ordem === 'L 1 e 201 101 1', 'coordenada da foto vira pixel da tela');
ok(traduzir({ acao: 'clicar', x: 1280, y: 720, botao: 'direito', vezes: 2 }, foto).ordem === 'L 1 d 2559 1439 2', 'o canto da foto nao passa da borda da tela');
ok(/fora da foto/.test(traduzir({ acao: 'clicar', x: 1400, y: 5 }, foto).erro) && /ver_tela/.test(traduzir({ acao: 'clicar', x: 1, y: 1 }, null).erro), 'clique fora da foto, ou sem foto, e recusado');
ok(/coordenadas/.test(traduzir({ acao: 'clicar', x: true, y: null }, foto).erro) && !!traduzir({ acao: 'X' }, foto).erro, 'coordenada que nao e numero e acao inventada sao recusadas');
ok(traduzir({ acao: 'rolar', x: 0, y: 0, direcao: 'cima', passos: 999 }, foto).ordem.endsWith(' 20 0'), 'rolagem tem teto');
ok(normalizarTecla('Control+Return') === 'ctrl+enter' && traduzir({ acao: 'tecla', tecla: 'Escape' }, null).ordem === 'K esc', 'nomes de tecla em ingles valem');
ok(!!traduzir({ acao: 'tecla', tecla: 'a\nX' }, null).erro && !!traduzir({ acao: 'focar', janela: '1\nX' }, null).erro, 'quebra de linha nao injeta outra ordem no ajudante');
ok(!/segredo/.test(traduzir({ acao: 'digitar', texto: 'segredo' }, null).resumo), 'o resumo nao repete o que foi digitado');
ok(limiteDaFoto('claude-opus-5-6').tokens === 4784 && limiteDaFoto('Opus 4.6').tokens === 1568 && limiteDaFoto('haiku').tokens === 1568, 'tamanho da foto acompanha o modelo');
ok(FERRAMENTAS_TELA.every((f) => f.description && f.inputSchema.required.every((r) => r in f.inputSchema.properties)) && acoesDe('ver_tela', {})[0].acao === 'ver', 'ferramentas bem formadas');

// ---------------------------------------------------------------- um duckV de verdade, com o ajudante de mentira
const PORTA = 18798;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-tela-'));
const LOG = path.join(tmp, 'ordens.log');
fs.writeFileSync(LOG, '');
fs.writeFileSync(path.join(tmp, 'contas.json'), JSON.stringify([{ id: 'conta1', nome: 'Conta 1', cor: '#ff7a1a', dir: path.join(tmp, 'c1') }]));
const CODIGO = 'codigo-de-teste-tela-0123456789';
const hub = spawn(process.execPath, [path.join(ROOT, 'hub/server.mjs'), '--sem-qr'], {
  env: { ...process.env, PAINEL_DATA: tmp, PAINEL_CONTAS: path.join(tmp, 'contas.json'), PAINEL_PORT: String(PORTA), PAINEL_CODIGO: CODIGO, PAINEL_TELA: path.join(ROOT, 'tests/tela-de-mentira.mjs'), PAINEL_TELA_LOG: LOG },
  stdio: ['pipe', 'ignore', 'inherit'],
});
const base = `http://127.0.0.1:${PORTA}`;
await ate(() => fetch(base).then(() => true, () => false), 12000);
const cookie = (await fetch(`${base}/parear?k=${CODIGO}`, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0];
const segredo = JSON.parse(fs.readFileSync(path.join(tmp, 'config.json'), 'utf8')).agentSecret;
const ordens = () => fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean);

// Um aparelho. "longe" chega como pelo Tailscale (com X-Forwarded-For); sem ele, e o proprio computador.
async function aparelho(longe) {
  const headers = { cookie, ...(longe ? { 'x-forwarded-for': '100.64.0.9' } : {}) };
  const ws = new WebSocket(`ws://127.0.0.1:${PORTA}/ws`, { headers });
  const a = { headers, estado: null, ws };
  const espera = new Map();
  let ref = 0;
  ws.on('message', (r) => {
    const m = JSON.parse(r);
    if (m.t === 'state') a.estado = m;
    else if (m.ref) espera.get(m.ref)?.(m);
  });
  await new Promise((r) => ws.on('open', r));
  a.pedir = (o) => new Promise((r) => { espera.set(++ref, r); ws.send(JSON.stringify({ ...o, ref })); });
  a.tela = (q = '') => fetch(`${base}/api/tela?${q}`, { headers });
  await ate(() => a.estado);
  return a;
}
const celular = await aparelho(true);
const aqui = await aparelho(false);
async function sessao(id) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORTA}/agent`, { headers: { 'x-painel-secret': segredo } });
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'hello', account: 'conta1', instance: id, sessionId: `sid-${id}`, cwd: ROOT }));
  await ate(() => celular.estado.instances.some((i) => i.id === id));
  return ws;
}
const agente = (instancia, ferramenta, args = {}, headers = {}) =>
  fetch(`${base}/ingest/tela`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-painel-secret': segredo, ...headers }, body: JSON.stringify({ instancia, ferramenta, motivo: args.motivo, acoes: acoesDe(ferramenta, args) }) });
const usar = async (...a) => (await agente(...a)).json();
const pedido = (id) => ate(() => celular.estado.instances.find((i) => i.id === id)?.perms.find((p) => p.tool === 'Usar a tela'));
const responder = async (id, behavior, note) => celular.pedir({ t: 'verdict', instance: id, request_id: (await pedido(id)).id, behavior, note });

// --- ver pelo celular
ok((await fetch(`${base}/api/tela`)).status === 401, 'sem parear, nada de tela');
ok((await celular.tela()).status === 403 && celular.estado.tela.celular === 'nao', 'de fabrica, o celular pareado nao ve a tela');
ok((await celular.pedir({ t: 'telaPermissao', celular: 'controlar' })).t === 'err' && celular.estado.tela.celular === 'nao' && !celular.estado.tela.maquina, 'o celular nao consegue se dar a permissao');
ok(aqui.estado.tela.maquina === true && (await aqui.pedir({ t: 'telaPermissao', celular: 'ver' })).t === 'ack', 'no proprio computador a permissao muda');
const r1 = await celular.tela('lado=800');
ok(r1.status === 200 && r1.headers.get('content-type') === 'image/jpeg' && r1.headers.get('cache-control') === 'no-store' && r1.headers.get('x-tela') === '2560x1440', 'liberado para ver: recebe a foto, sem cache');
ok(!!(await ate(() => aqui.estado.tela.vendo.length)), 'o computador mostra quem esta olhando');
ok((await celular.pedir({ t: 'telaAcao', a: { acao: 'clicar', x: 0.5, y: 0.5 } })).t === 'err' && !ordens().some((l) => l.startsWith('L')), 'so ver nao deixa clicar');
ok((await celular.pedir({ t: 'telaAcao', a: { acao: 'bloquear' } })).t === 'err', 'so ver nao deixa bloquear o computador');
await aqui.pedir({ t: 'telaPermissao', celular: 'controlar' });
ok((await celular.pedir({ t: 'telaAcao', a: { acao: 'clicar', x: 0.5, y: 0.5 } })).t === 'ack' && ordens().includes('L 0 e 1280 720 1'), 'liberado para controlar: o toque vira clique no lugar certo');
ok((await celular.pedir({ t: 'telaAcao', a: { acao: 'clicar', x: 9, y: -3 } })).t === 'ack' && ordens().includes('L 0 e 2559 0 1'), 'toque fora da imagem e contido na tela');
ok((await celular.pedir({ t: 'telaJanelas' })).janelas.length === 3, 'lista as janelas');
const anexo = await celular.pedir({ t: 'telaFoto' });
ok(anexo.t === 'ack' && fs.existsSync(anexo.caminho) && anexo.caminho.startsWith(path.join(tmp, 'anexos')), 'foto pedida pela pessoa vira anexo');

// --- o agente
await sessao('s1');
await sessao('s2');
ok((await agente('s1', 'ver_tela', {}, { 'x-painel-secret': 'errado' })).status === 403 && (await agente('s1', 'ver_tela', {}, { 'x-forwarded-for': '100.64.0.9' })).status === 403, 'sem o segredo, ou de fora do computador, a rota do agente nao abre');
ok(/não está ligada/.test((await usar('inventada', 'ver_tela')).erro), 'sessao inventada nao usa a tela');
const antes = ordens().length;
const p1 = usar('s1', 'ver_tela', { motivo: 'Conferir a planilha' });
ok((await pedido('s1')).preview === 'Conferir a planilha' && ordens().length === antes, 'o agente pede, com o motivo, e nada e fotografado antes da resposta');
await responder('s1', 'deny', 'agora não');
ok(/não liberou.*agora não/s.test((await p1).erro), 'a recusa volta com o recado');
ok(/acabou de receber um não/.test((await usar('s1', 'ver_tela')).erro) && !!(await ate(() => !celular.estado.instances.find((i) => i.id === 's1').perms.length)), 'insistir logo depois do nao nao gera outro pedido');

const p2 = usar('s2', 'ver_tela', { motivo: 'Conferir a planilha' });
await responder('s2', 'allow');
const f2 = await p2;
ok(!!f2.imagem && /1280x720/.test(f2.texto) && !!(await ate(() => celular.estado.tela.uso?.sessao === 's2')), 'liberado: a foto chega com o tamanho dela');
ok(/Outra conversa/.test((await usar('s1', 'clicar', { x: 1, y: 1 })).erro), 'uma sessao por vez');
await usar('s2', 'clicar', { x: 100, y: 50 });
ok(ordens().includes('@L 0 e 201 101 1'), 'as ordens do agente vao marcadas para passar pelas travas');
const lote = await usar('s2', 'varias_acoes', { acoes: [{ acao: 'clicar', x: 10, y: 10 }, { acao: 'tecla', tecla: 'win+r' }, { acao: 'digitar', texto: 'segredo-digitado' }] });
ok(/bloqueado/.test(lote.erro) && /1 de 3 ações não foram executadas/.test(lote.erro) && !ordens().some((l) => l.startsWith('@T')), 'a primeira trava para o resto da lista');
await usar('s2', 'digitar', { texto: 'segredo-digitado' });
ok(ordens().some((l) => l.startsWith('@T')) && !JSON.stringify(celular.estado).includes('segredo-digitado'), 'o texto digitado nao aparece no registro');

// --- a pessoa assume e devolve
await celular.pedir({ t: 'telaAcao', a: { acao: 'colar', texto: 'olá\nPC' } });
ok(ordens().includes(`C ${Buffer.from('olá\nPC').toString('base64')}`), 'a pessoa cola no computador o texto do celular');
ok((await celular.pedir({ t: 'telaAcao', a: { acao: 'colar', texto: '' } })).t === 'err', 'colar sem texto e recusado');
await celular.pedir({ t: 'telaAcao', a: { acao: 'mover', x: 0.1, y: 0.1 } });
ok(!!(await ate(() => celular.estado.tela.uso?.pausada)), 'a pessoa mexeu: o agente fica em pausa');
let voltou = false;
const p3 = usar('s2', 'clicar', { x: 5, y: 5 }).then((r) => ((voltou = true), r));
await sleep(700);
const segurou = !voltou;
await celular.pedir({ t: 'telaDevolver' });
ok(segurou && /devolver/.test((await p3).texto), 'o agente espera e segue quando a pessoa devolve');
const p4 = usar('s2', 'pedir_pessoa', { motivo: 'Digite a senha do banco' });
ok((await ate(() => celular.estado.tela.uso?.pedido)) === 'Digite a senha do banco', 'pedir_pessoa mostra o que falta fazer');
await celular.pedir({ t: 'telaDevolver' });
ok(!!(await p4).imagem, 'depois de devolver, o agente recebe a tela nova');

// --- encerrar
await celular.pedir({ t: 'telaParar' });
ok(!celular.estado.tela.uso || !!(await ate(() => !celular.estado.tela.uso)), 'qualquer aparelho encerra o controle');
const p5 = usar('s2', 'clicar', { x: 5, y: 5 });
ok(!!(await pedido('s2')), 'depois de encerrado, precisa liberar de novo');
await responder('s2', 'deny');
await p5;
await aqui.pedir({ t: 'telaPermissao', agentes: false });
ok(/desligou/.test((await usar('s1', 'ver_tela')).erro), 'com o uso por agentes desligado, nem o pedido aparece');
ok(!fs.readdirSync(tmp, { recursive: true }).some((f) => /\.jpg$/.test(f) && !f.includes('anexos')), 'nenhuma foto do agente ficou no disco');

hub.kill();
celular.ws.terminate();
aqui.ws.terminate();
await sleep(300);
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit();
