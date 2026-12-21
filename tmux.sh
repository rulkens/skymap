#!/usr/bin/env bash
# Convenience wrapper: `./tmux.sh` from the repo root opens (or
# reattaches) the cosmomap tmux session. See tools/dev/cosmomap-tmux.sh
# for the actual layout logic.
exec "$(dirname "$0")/tools/dev/cosmomap-tmux.sh" "$@"
