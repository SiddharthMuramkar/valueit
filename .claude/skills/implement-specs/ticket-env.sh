#!/bin/sh
# Runs a command with this worktree's own database copy and browser-test port:
#
#   sh .claude/skills/implement-specs/ticket-env.sh pnpm check
#
# Parallel worktrees share one machine and one Neon project. Without their own
# copy they would migrate one shared database with different schemas, and the
# database tests would skip instead of fail when no copy is set.
set -eu

if [ ! -f .env.ticket ]; then
  echo "ticket-env: no .env.ticket in $(pwd). Run from the worktree's root." >&2
  exit 1
fi

set -a
. ./.env.ticket
set +a

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ticket-env: .env.ticket sets no DATABASE_URL. Put each value in single quotes: a connection string holds '&'." >&2
  exit 1
fi

exec "$@"
