#!/bin/sh
# Modo demonstracao: contas e numeros de mentira, nada toca nas suas contas.
# Abra no navegador o link que aparecer abaixo.
cd "$(dirname "$0")" || exit 1
# Node.js que a instalacao rapida baixou so para o duckV, se o do computador faltava.
[ -x "$HOME/.duckv/node/bin/node" ] && PATH="$HOME/.duckv/node/bin:$PATH"
exec node tools/simular.mjs "$@"
