// Ajudante de tela de mentira, com o mesmo protocolo do agent/tela.cs: a "tela" e uma imagem parada e
// nenhum clique acontece de verdade. Usado nos testes e na demonstracao.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
const jpg = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'tela-de-mentira.jpg'));
const log = process.env.PAINEL_TELA_LOG;
const responder = (tipo, dados = Buffer.alloc(0)) => {
  const cab = Buffer.alloc(5);
  cab.write(tipo, 0, 'ascii');
  cab.writeUInt32BE(dados.length, 1);
  process.stdout.write(Buffer.concat([cab, dados]));
};
const HASH = '0123456789abcdef';
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  if (log) fs.appendFileSync(log, `${l}\n`);
  const p = l.replace(/^@/, '').split(' ');
  // A foto tem 1280x720; a "tela" tem 2560x1440, para as contas de coordenada aparecerem.
  if (p[0] === 'F' && p[5] === HASH) return responder('S');
  if (p[0] === 'F' || p[0] === 'Z') return responder('J', Buffer.concat([Buffer.from(`${HASH}02560014400128000720`), jpg]));
  if (p[0] === 'J') return responder('D', Buffer.from('101\tnotepad\tfrente\tRoteiro da entrega.txt - Bloco de notas\n102\tmsedge\t\tPainel de vendas - Edge\n103\tcalc\tminimizada\tCalculadora\n'));
  if (p[0] === 'N') return responder('D', Buffer.from('2560\t1440\tprincipal\n1920\t1080\t\n'));
  if (l === '@K win+r') return responder('E', Buffer.from('esse atalho do Windows é bloqueado'));
  responder('O');
});
