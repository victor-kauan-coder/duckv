// O Tailscale embutido, com um programa de mentira no lugar do duckv-rede: login, endereco, queda, saida e download conferido.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { criarRede, linkDeEntrada, nomeNaRede } from '../hub/rede-embutida.mjs';
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) process.exitCode = 1; };
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 20))) if (f()) return true; return false; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-rede-'));
const falso = path.join(tmp, 'falso.mjs');
fs.writeFileSync(falso, `
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline';
const pasta = process.argv[process.argv.indexOf('-pasta') + 1];
const dizer = (o) => console.log(typeof o === 'string' ? o : JSON.stringify(o));
fs.mkdirSync(pasta, { recursive: true });
fs.writeFileSync(path.join(pasta, 'args.json'), JSON.stringify(process.argv.slice(2)));
dizer({ t: 'ligando' }); dizer('isto nao e json');
dizer({ t: 'entrar', url: 'https://golpe.exemplo/login' });
dizer({ t: 'entrar', url: 'https://login.tailscale.com/a/abc123' });
const ir = setInterval(() => { if (fs.existsSync(path.join(pasta, 'entrou'))) { clearInterval(ir); dizer({ t: 'ligado', nome: 'duckv-pc.rede.ts.net', https: true }); } }, 20);
setInterval(() => fs.existsSync(path.join(pasta, 'cair')) && (fs.rmSync(path.join(pasta, 'cair')), process.exit(3)), 20);
readline.createInterface({ input: process.stdin }).on('line', (l) => JSON.parse(l).t === 'sair' && process.exit(0)).on('close', () => process.exit(0));
`);

for (const u of ['https://login.tailscale.com/a/1b2c3d', 'https://login.tailscale.com/admin?x=1']) ok(linkDeEntrada(u), `link de login aceito: ${u}`);
for (const u of ['http://login.tailscale.com/a/1', 'https://login.tailscale.com.golpe.com/a', 'https://golpe.com/login.tailscale.com/a', 'javascript:alert(1)', 'https://login.tailscale.com/a"onclick=1', null]) ok(!linkDeEntrada(u), `link de login recusado: ${u}`);
ok(nomeNaRede('PC do João!') === 'duckv-pc-do-joao' && nomeNaRede('///') === 'duckv-pc', `nome na rede: ${nomeNaRede('PC do João!')}`);

{
  const dados = path.join(tmp, 'a');
  const vistos = [];
  const abrir = () => { const r = criarRede({ raiz: tmp, dados, porta: 4321, maquina: 'Casa', programa: [process.execPath, falso], aoMudar: () => setImmediate(() => vistos.push(r.publico())) }); return r; };
  let rede = abrir();
  ok(rede.publico().estado === 'desligada' && !rede.host, 'sem ninguem pedir, nada liga');
  rede.ligar();
  rede.ligar();
  ok(await ate(() => rede.publico().estado === 'entrar'), 'pede para entrar na conta');
  ok(rede.publico().url === 'https://login.tailscale.com/a/abc123' && !vistos.some((v) => v.url?.includes('golpe')), 'so o link do Tailscale chega a janela');
  const id = path.join(dados, 'rede', 'identidade');
  const args = JSON.parse(fs.readFileSync(path.join(id, 'args.json'), 'utf8'));
  ok(args.join(' ').includes('-modo pc') && args.at(-1) === '4321' && args.includes('duckv-casa'), 'o programa recebe modo, nome e porta');
  fs.writeFileSync(path.join(id, 'entrou'), '');
  ok(await ate(() => rede.host === 'duckv-pc.rede.ts.net') && rede.esquema === 'https', 'depois do login, o endereco aparece');
  fs.writeFileSync(path.join(id, 'cair'), '');
  ok(await ate(() => rede.publico().estado === 'erro') && rede.host === null, 'se o programa cai, o endereco deixa de valer');
  ok(await ate(() => rede.host === 'duckv-pc.rede.ts.net'), 'e ele liga de novo sozinho');
  await rede.desligar();
  ok(rede.publico().estado === 'desligada' && fs.existsSync(id), 'desligar guarda a identidade');
  rede = abrir();
  ok(await ate(() => rede.host === 'duckv-pc.rede.ts.net'), 'quem ja entrou volta sozinho quando o duckV abre');
  await rede.desligar(true);
  ok(!fs.existsSync(id) && !fs.existsSync(path.join(dados, 'rede', 'ligada')), 'sair da conta apaga a identidade');
}

{
  const raiz = path.join(tmp, 'raiz');
  fs.mkdirSync(path.join(raiz, 'rede'), { recursive: true });
  const bom = Buffer.from('programa publicado');
  const receita = (sha256) => fs.writeFileSync(path.join(raiz, 'rede', 'arquivos.json'), JSON.stringify({ tag: 'v9', arquivos: { teste: { nome: 'duckv-rede-teste', sha256 } } }));
  const nova = (dados, corpo, pedidos = []) => criarRede({ raiz, dados: path.join(tmp, dados), porta: 1, maquina: 'x', plataforma: 'teste', aoMudar() {}, buscar: async (u) => (pedidos.push(u), new Response(corpo)) });
  receita(crypto.createHash('sha256').update(bom).digest('hex'));
  const pedidos = [];
  let r = nova('b', 'programa trocado no caminho', pedidos);
  ok(r.publico().existe && !pedidos.length, 'nada e baixado antes de a pessoa pedir');
  await r.ligar();
  ok(r.publico().estado === 'erro' && /não confere/.test(r.publico().texto) && !fs.readdirSync(path.join(tmp, 'b', 'rede')).length, 'arquivo com SHA-256 errado nao fica no disco nem roda');
  ok(pedidos[0].endsWith('/releases/download/v9/duckv-rede-teste'), 'o download vem da versao anotada no codigo');
  fs.writeFileSync(path.join(raiz, 'rede', 'arquivos.json'), '{"tag":"","arquivos":{}}');
  r = nova('c', bom);
  await r.ligar();
  ok(!r.publico().existe && r.publico().estado === 'erro', 'sem programa publicado para este sistema, avisa');
}
await fs.promises.rm(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
console.log(process.exitCode ? '\nAlgum teste falhou.' : '\nRede embutida: tudo certo.');
process.exit();
