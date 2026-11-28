#!/usr/bin/env bash
set -eu
exec node "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/sync.mjs" "$@"