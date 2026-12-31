// Roda todas as baterias de teste, quatro por vez, mesmo se uma falhar, e mostra o resumo no fim.
//   node tests/rodar.mjs              todas
//   node tests/rodar.mjs seguranca    so as que tem esse nome
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
// Da mais rapida para a mais lenta; cada uma usa uma porta propria, entao nao se atrapalham.
const SUITES = ['unidade', 'rede', 'portabilidade', 'previas', 'nuvem', 'github', 'servidor', 'pareamento', 'aparelhos', 'particular', 'entrar', 'sessoes', 'fila', 'equipe', 'seguranca', 'tela', 'desktop', 'rapido', 'retomar', 'servico', 'diff', 'automacoes', 'worktrees'];
const LIMITE = 5 * 60_000;
const filtro = process.argv.slice(2);
const escolhidas = filtro.length ? SUITES.filter((s) => filtro.some((f) => s.includes(f))) : SUITES;

// Quatro ao mesmo tempo, cada uma na propria porta e pasta; a saida de cada uma sai inteira, sem misturar.
const JUNTAS = 4;
const rodar = (s) =>
  new Promise((resolve) => {
    const t0 = Date.now();
    let saida = '';
    const p = spawn(process.execPath, [path.join(AQUI, `${s}.mjs`)], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', (d) => (saida += d));
    p.stderr.on('data', (d) => (saida += d));
    const prazo = setTimeout(() => {
      saida += `\n[${s}] passou de ${LIMITE / 60000} minutos: interrompido.\n`;
      p.kill();
    }, LIMITE);
    p.on('close', (code) => {
      clearTimeout(prazo);
      console.log(`\n=== ${s} ===\n${saida.trimEnd()}`);
      const conta = (r) => (saida.match(r) || []).length;
      resolve({ s, passou: conta(/^PASS/gm), falhou: conta(/^FAIL/gm), code, ms: Date.now() - t0 });
    });
  });
const resultados = [];
const espera = [...escolhidas];
await Promise.all(Array.from({ length: JUNTAS }, async () => {
  while (espera.length) resultados.push(await rodar(espera.shift()));
}));
resultados.sort((a, b) => escolhidas.indexOf(a.s) - escolhidas.indexOf(b.s));

console.log('\n================ resumo ================');
let total = 0, falhas = 0;
for (const r of resultados) {
  const ok = r.code === 0 && r.falhou === 0;
  total += r.passou + r.falhou;
  falhas += r.falhou + (ok || r.falhou ? 0 : 1);
  console.log(`${ok ? 'ok   ' : 'FALHA'}  ${r.s.padEnd(14)} ${String(r.passou).padStart(3)} passaram  ${String(r.falhou).padStart(2)} falharam  ${(r.ms / 1000).toFixed(1).padStart(6)} s`);
}
console.log(`\n${total} verificacoes em ${process.platform} (Node ${process.versions.node}): ${falhas ? `${falhas} com problema` : 'todas certas'}.`);
process.exit(falhas ? 1 : 0);
