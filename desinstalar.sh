#!/bin/sh
# Desfaz o que a instalacao configurou (atalhos e canal das contas). O login das contas continua.
cd "$(dirname "$0")" || exit 1
# Node.js que a instalacao rapida baixou so para o duckV, se o do computador faltava.
[ -x "$HOME/.duckv/node/bin/node" ] && PATH="$HOME/.duckv/node/bin:$PATH"
exec node setup.mjs --remover
