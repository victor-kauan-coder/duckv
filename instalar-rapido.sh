#!/bin/sh
# Instalacao rapida do duckV no Linux e no macOS, com um comando so:
#
#   curl -fsSL https://raw.githubusercontent.com/victor-kauan-coder/duckv/main/instalar-rapido.sh | sh
#
# Baixa o duckV para ~/duckv (ou atualiza, se ja estiver la), traz um Node.js 22 so para o duckV
# quando o do computador falta ou e antigo (sem sudo, conferido pelo SHA-256) e roda a instalacao
# sem perguntas: as contas entram depois pelo celular, no botao "Entrar nesta conta".
#
# Opcoes, por variavel de ambiente:
#   DUCKV_PASTA=/outra/pasta   onde instalar (padrao: ~/duckv)
#   DUCKV_BRANCH=nome          branch do GitHub a baixar (padrao: main)
#   DUCKV_PERGUNTAR=1          faz as perguntas de sempre (S ou N) em vez de usar as respostas padrao
set -eu

REPO="victor-kauan-coder/duckv"
BRANCH="${DUCKV_BRANCH:-main}"
PASTA="${DUCKV_PASTA:-$HOME/duckv}"
NODE_DIR="$HOME/.duckv/node"

say() { printf ' %s\n' "$*"; }
falha() { printf '\n Erro: %s\n' "$*" >&2; exit 1; }
tem() { command -v "$1" >/dev/null 2>&1; }

echo
say "duckV - instalacao rapida"
say "========================="
echo

tem curl || falha "preciso do curl para baixar o duckV."
tem tar || falha "preciso do tar para abrir o arquivo baixado."

# ---------------------------------------------------------------- Node.js 22+
versao_node() { "$1" -e 'process.stdout.write(process.versions.node.split(".")[0])' 2>/dev/null || true; }
node_ok() { v="$(versao_node "$1")"; [ -n "$v" ] && [ "$v" -ge 22 ]; }

if [ -x "$NODE_DIR/bin/node" ] && node_ok "$NODE_DIR/bin/node"; then
  PATH="$NODE_DIR/bin:$PATH"
elif tem node && node_ok node; then
  :
else
  case "$(uname -s)" in
    Linux) so=linux ;;
    Darwin) so=darwin ;;
    *) falha "sistema nao reconhecido ($(uname -s)). No Windows, use instalar-rapido.ps1." ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) arq=x64 ;;
    aarch64 | arm64) arq=arm64 ;;
    *) falha "processador nao suportado ($(uname -m)). Instale o Node.js 22 em https://nodejs.org e rode de novo." ;;
  esac
  say "O Node.js 22 nao esta neste computador. Vou baixar um so para o duckV, em $NODE_DIR."
  base="https://nodejs.org/dist/latest-v22.x"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt" || falha "nao consegui falar com nodejs.org."
  arquivo="$(grep -o "node-v[0-9.]*-$so-$arq\.tar\.gz" "$tmp/SHASUMS256.txt" | head -n 1)"
  [ -n "$arquivo" ] || falha "nao achei o Node.js 22 para $so-$arq."
  curl -fSL --progress-bar "$base/$arquivo" -o "$tmp/$arquivo" || falha "o download do Node.js falhou."
  esperado="$(grep " $arquivo\$" "$tmp/SHASUMS256.txt" | cut -d' ' -f1)"
  if tem sha256sum; then obtido="$(sha256sum "$tmp/$arquivo" | cut -d' ' -f1)"; else obtido="$(shasum -a 256 "$tmp/$arquivo" | cut -d' ' -f1)"; fi
  [ "$esperado" = "$obtido" ] || falha "o Node.js baixado nao confere com o SHA-256 publicado. Tente de novo."
  rm -rf "$NODE_DIR"
  mkdir -p "$NODE_DIR"
  tar -xzf "$tmp/$arquivo" -C "$NODE_DIR" --strip-components=1
  PATH="$NODE_DIR/bin:$PATH"
  say "Node.js $(node -v) pronto."
fi
export PATH

# ---------------------------------------------------------------- codigo do duckV
if [ -d "$PASTA/.git" ] && tem git; then
  say "Atualizando o duckV em $PASTA..."
  git -C "$PASTA" pull --ff-only --quiet || say "Nao consegui atualizar pelo git; sigo com a versao que ja esta la."
elif [ -f "$PASTA/setup.mjs" ] && [ ! -d "$PASTA/.git" ]; then
  # Instalado antes sem git: o arquivo novo vai por cima, e contas.json, data/ e os atalhos ficam.
  say "Atualizando o duckV em $PASTA..."
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$PASTA" --strip-components=1 \
    || falha "o download do duckV falhou."
elif [ -e "$PASTA" ] && [ -n "$(ls -A "$PASTA" 2>/dev/null)" ]; then
  falha "a pasta $PASTA ja existe e nao e do duckV. Escolha outra com DUCKV_PASTA=/outra/pasta."
else
  say "Baixando o duckV para $PASTA..."
  if tem git; then
    git clone --quiet --depth 1 --branch "$BRANCH" "https://github.com/$REPO.git" "$PASTA" || falha "o download do duckV falhou."
  else
    mkdir -p "$PASTA"
    curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$PASTA" --strip-components=1 \
      || falha "o download do duckV falhou."
  fi
fi

cd "$PASTA"
say "Baixando as dependencias, isso leva um minuto..."
npm install --omit=dev --no-fund --no-audit --loglevel=error || falha "a instalacao das dependencias falhou. Confira a internet e tente de novo."

# Com "curl | sh" o teclado nao chega pelo stdin: as perguntas leem do terminal.
modo="--rapido"
[ "${DUCKV_PERGUNTAR:-}" = "1" ] && modo=""
if [ -r /dev/tty ] && (: </dev/tty) 2>/dev/null; then
  exec node setup.mjs $modo </dev/tty
else
  exec node setup.mjs $modo
fi
