// Monta o Tailscale embutido (pasta rede/) para os computadores e para o app do celular. Precisa do Go instalado.
//   node tools/montar-rede.mjs            testa e monta tudo
//   node tools/montar-rede.mjs v2.31.0    idem, e anota em rede/arquivos.mjs os SHA-256 que o duckV vai exigir
// Os programas dos computadores ficam em rede/dist (vao para a versao no GitHub); o do celular entra no APK.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REDE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'rede');
const APP = path.join(REDE, '..', 'android', 'app', 'src');
const DIST = path.join(REDE, 'dist');
const tag = process.argv[2];
if (tag && !/^v\d+(\.\d+)*$/.test(tag)) throw new Error(`Versao estranha: ${tag}. Exemplo: v2.31.0`);

// O que o duckV nao usa fica de fora: menos tamanho e menos superficie. logtail e netlog sao os registros
// que o Tailscale enviaria para fora.
const FORA = ['logtail', 'netlog', 'aws', 'bird', 'capture', 'clientupdate', 'desktop_sessions', 'drive', 'kube', 'relayserver', 'ssh', 'synology', 'systray', 'taildrop', 'tap', 'tpm', 'wakeonlan', 'webclient'];
const TAGS = FORA.map((f) => `ts_omit_${f}`).join(',');

function go(args, env = {}, ler = false) {
  const r = spawnSync('go', args, { cwd: REDE, stdio: ['ignore', ler ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, GOFLAGS: '-mod=readonly', CGO_ENABLED: '0', ...env } });
  if (r.error) throw new Error('Nao achei o Go neste computador (https://go.dev/dl).');
  if (r.status) process.exit(r.status);
  return r.stdout;
}
const montar = (saida, GOOS, GOARCH) => {
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  go(['build', '-trimpath', '-tags', TAGS, '-ldflags', '-s -w -buildid=', '-o', saida, '.'], { GOOS, GOARCH });
  console.log(`${path.basename(path.dirname(saida))}/${path.basename(saida)}  ${(fs.statSync(saida).size / 1048576).toFixed(1)} MB`);
};

go(['vet', '-tags', TAGS, '.']);
go(['test', '-tags', TAGS, '.']);

fs.rmSync(DIST, { recursive: true, force: true });
const arquivos = {};
for (const [sistema, GOOS] of [['win32', 'windows'], ['linux', 'linux'], ['darwin', 'darwin']])
  for (const [arq, GOARCH] of [['x64', 'amd64'], ['arm64', 'arm64']]) {
    const nome = `duckv-rede-${sistema}-${arq}${sistema === 'win32' ? '.exe' : ''}`;
    montar(path.join(DIST, nome), GOOS, GOARCH);
    arquivos[`${sistema}-${arq}`] = { nome, sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(DIST, nome))).digest('hex') };
  }
montar(path.join(APP, 'main', 'jniLibs', 'arm64-v8a', 'libduckvrede.so'), 'android', 'arm64');
// So no app de teste: o celular simulado e x86_64, onde o Go para Android exigiria o NDK; o de Linux roda igual.
montar(path.join(APP, 'debug', 'jniLibs', 'x86_64', 'libduckvrede.so'), 'linux', 'amd64');

// As licencas do Tailscale e do que ele usa pedem que o texto acompanhe o programa: vai na versao e dentro do APK.
const modulos = new Map([['Go', go(['env', 'GOROOT'], {}, true).trim()]]);
for (const GOOS of ['windows', 'linux', 'darwin', 'android'])
  for (const l of go(['list', '-deps', '-tags', TAGS, '-f', '{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}}\t{{.Dir}}{{end}}{{end}}', '.'], { GOOS, GOARCH: 'arm64' }, true).split(/\r?\n/))
    if (l.includes('\t')) modulos.set(...l.split('\t'));
const licencas = [...modulos].map(([nome, pasta]) => {
  const textos = fs.readdirSync(pasta).filter((f) => /^(licen[cs]e|copying|notice|patents)/i.test(f) && fs.statSync(path.join(pasta, f)).isFile());
  if (!textos.length) throw new Error(`${nome}: sem arquivo de licenca. Confira antes de publicar.`);
  return `===== ${nome}\n\n${textos.map((f) => fs.readFileSync(path.join(pasta, f), 'utf8').trim()).join('\n\n')}\n`;
});
for (const d of [DIST, path.join(APP, 'main', 'assets')]) {
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'licencas-duckv-rede.txt'), licencas.join('\n'));
}
console.log(`licencas de ${modulos.size} projetos`);

if (tag) {
  fs.writeFileSync(path.join(REDE, 'arquivos.mjs'), `// Escrito por tools/montar-rede.mjs: a versao do GitHub e o SHA-256 que o duckV exige de cada programa.\nexport default ${JSON.stringify({ tag, arquivos }, null, 2)};\n`);
  console.log(`rede/arquivos.mjs anotado para ${tag}: publique junto os arquivos de rede/dist.`);
}
