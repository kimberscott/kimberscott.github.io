#!/bin/bash
# Starts the recording page with the Node version in .nvmrc.
cd "$(dirname "$0")" || exit 1
. "$HOME/.nvm/nvm.sh" --no-use
nvm use --silent "$(cat ../../.nvmrc)" || exit 1
exec node server.mjs
