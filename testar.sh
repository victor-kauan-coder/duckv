#!/bin/sh
# Testa o duckV neste computador. Leva cerca de um minuto e nao usa as suas contas.
cd "$(dirname "$0")" || exit 1
# Node.js que a instalacao rapida baixou so para o duckV, se o do computador faltava.
[ -x "$HOME/.duckv/node/bin/node" ] && PATH="$HOME/.duckv/node/bin:$PATH"
exec npm test
