// O Tailscale embutido: em vez de instalar o Tailscale, a pessoa entra na conta dela pelo duckV.
// Quem fala com a rede e o programa duckv-rede (pasta rede/), filho deste processo. Ele so e baixado quando a
// pessoa toca em "Entrar com Tailscale", e so roda se o SHA-256 for o que veio junto com o codigo do duckV.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { spawn } from 'node:child_process';

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const linkDeEntrada = (u) => /^https:\/\/login\.tailscale\.com\/[\w\-./?=&%]+$/.test(String(u || ''));
/** Nome deste computador na rede: so o que o Tailscale aceita num nome de aparelho. */
export const nomeNaRede = (maquina) =>
  `duckv-${String(maquina).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'pc'}`.replace(/-+$/, '');

export function criarRede({ raiz, dados, porta, maquina, aoMudar, programa = null, buscar = fetch, plataforma = `${process.platform}-${process.arch}` }) {
  const pasta = path.join(dados, 'rede');
  const marca = path.join(pasta, 'ligada');
  let filho = null;
  let quer = false;
  let espera = 5000;
  let relogio = null;
  // estado: desligada | baixando | ligando | entrar | aprovar | ligada | erro
  let s = { estado: 'desligada' };
  const situar = (n) => {
    s = n;
    aoMudar();
  };

  function receita() {
    try {
      const { tag, arquivos } = JSON.parse(fs.readFileSync(path.join(raiz, 'rede', 'arquivos.json'), 'utf8'));
      const a = arquivos[plataforma];
      return tag && a && /^[a-f0-9]{64}$/.test(a.sha256) ? { ...a, tag } : null;
    } catch {
      return null;
    }
  }

  async function obterPrograma() {
    if (programa) return programa;
    const r = receita();
    if (!r) throw new Error('O Tailscale embutido ainda não existe para este computador. Instale o Tailscale.');
    const destino = path.join(pasta, `duckv-rede-${r.sha256.slice(0, 12)}${process.platform === 'win32' ? '.exe' : ''}`);
    // Conferido a cada vez que liga, e nao so ao baixar: o arquivo fica no disco.
    if (fs.existsSync(destino) && sha256(await fs.promises.readFile(destino)) === r.sha256) return [destino];
    situar({ estado: 'baixando' });
    const res = await buscar(`https://github.com/victor-kauan-coder/duckv/releases/download/${r.tag}/${r.nome}`, { signal: AbortSignal.timeout(300_000) }).catch(() => null);
    if (!res?.ok) throw new Error('Não consegui baixar o Tailscale embutido. Confira a internet e tente de novo.');
    const conteudo = Buffer.from(await res.arrayBuffer());
    if (sha256(conteudo) !== r.sha256) throw new Error('O arquivo baixado não confere com o publicado. Nada foi instalado.');
    for (const f of fs.readdirSync(pasta)) if (f.startsWith('duckv-rede-')) fs.rmSync(path.join(pasta, f), { force: true });
    fs.writeFileSync(`${destino}.parcial`, conteudo, { mode: 0o700 });
    fs.renameSync(`${destino}.parcial`, destino);
    return [destino];
  }

  async function ligar() {
    quer = true;
    clearTimeout(relogio);
    if (filho || s.estado === 'baixando') return;
    let bin;
    try {
      fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
      bin = await obterPrograma();
    } catch (e) {
      quer = false;
      return situar({ estado: 'erro', texto: e.message });
    }
    if (!quer || filho) return;
    situar({ estado: 'ligando' });
    const f = spawn(bin[0], [...bin.slice(1), '-modo', 'pc', '-pasta', path.join(pasta, 'identidade'), '-nome', nomeNaRede(maquina), '-porta', String(porta)], {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    filho = f;
    f.stdin.on('error', () => {});
    readline.createInterface({ input: f.stdout }).on('line', (l) => f === filho && ouvir(l));
    let foi = false;
    const saiu = (texto) => {
      if (foi) return;
      foi = true;
      if (f !== filho) return;
      filho = null;
      if (!quer) return situar({ estado: 'desligada' });
      situar({ estado: 'erro', texto: texto || s.texto || 'O Tailscale embutido parou. Ligo de novo sozinho.' });
      relogio = setTimeout(ligar, espera);
      relogio.unref();
      espera = Math.min(espera * 2, 300_000);
    };
    f.on('error', () => saiu('Não consegui abrir o Tailscale embutido.'));
    f.on('exit', () => saiu());
  }

  function ouvir(linha) {
    let m;
    try {
      m = JSON.parse(linha);
    } catch {
      return;
    }
    if (m.t === 'entrar' && linkDeEntrada(m.url)) situar({ estado: 'entrar', url: m.url });
    else if (m.t === 'aprovar' || m.t === 'ligando') situar({ estado: m.t });
    else if (m.t === 'erro') situar({ estado: 'erro', texto: String(m.texto).slice(0, 300) });
    else if (m.t === 'ligado' && /^[a-z0-9.:-]{1,253}$/.test(m.nome || '')) {
      espera = 5000;
      fs.writeFileSync(marca, '');
      situar({ estado: 'ligada', host: m.nome, esquema: m.https ? 'https' : 'http' });
    }
  }

  /** Desliga sem sair da conta; com `sair`, tira este computador da conta e apaga a identidade dele. */
  async function desligar(sair = false) {
    quer = false;
    clearTimeout(relogio);
    const f = filho;
    if (f) {
      const fim = new Promise((r) => f.once('exit', r));
      if (sair) f.stdin.write('{"t":"sair"}\n');
      else f.stdin.end();
      const morrer = setTimeout(() => f.kill(), 12_000);
      await fim;
      clearTimeout(morrer);
    }
    if (sair) for (const p of [marca, path.join(pasta, 'identidade')]) fs.rmSync(p, { recursive: true, force: true });
    situar({ estado: 'desligada' });
  }

  process.once('exit', () => filho?.kill());
  if (fs.existsSync(marca)) ligar();

  return {
    ligar,
    desligar,
    get host() {
      return s.estado === 'ligada' ? s.host : null;
    },
    get esquema() {
      return s.estado === 'ligada' ? s.esquema : null;
    },
    publico: () => ({ ...s, existe: Boolean(programa || receita()) }),
  };
}
