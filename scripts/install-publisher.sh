#!/usr/bin/env bash
# Install an event-driven publisher for just this Linux user and checkout.
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
root="$PWD"
case "$root" in *[!A-Za-z0-9._/-]*) echo 'Use a checkout path without spaces or shell metacharacters.' >&2; exit 1 ;; esac
export PATH="$root/.runtime/bin:$PATH"
node_bin="$(command -v node)"
npm_bin="$(command -v npm)"
command -v git >/dev/null
node --check scripts/publish.mjs
node -e 'if (+process.versions.node.split(".")[0] < 22) process.exit(1)'
test "$(git remote get-url origin)" = 'https://github.com/Ludwiguwo/chronicallycronline.git'
test "$(git remote get-url --push origin)" = 'https://github.com/Ludwiguwo/chronicallycronline.git'
test -d .git
unit=chronicallycronline-publish.service
lib="$HOME/.local/lib/chronicallycronline"
units="$HOME/.config/systemd/user"
mkdir -p "$lib" "$units"
install -m 0700 scripts/publish.mjs "$lib/publish.mjs.new"
mv "$lib/publish.mjs.new" "$lib/publish.mjs"
cat > "$units/$unit.new" <<UNIT
[Unit]
Description=Publish tested ChronicallyCronline changes to GitHub

[Service]
Type=exec
WorkingDirectory=$root
Environment="PATH=$(dirname "$node_bin"):$(dirname "$npm_bin"):/usr/local/bin:/usr/bin:/bin"
Environment=GH_PROMPT_DISABLED=1 GIT_TERMINAL_PROMPT=0
ExecStart=$node_bin %h/.local/lib/chronicallycronline/publish.mjs --watch
Restart=on-failure
RestartSec=20s
UMask=0077
PrivateTmp=yes
NoNewPrivileges=yes
Nice=8

[Install]
WantedBy=default.target
UNIT
mv "$units/$unit.new" "$units/$unit"
systemd-analyze --user verify "$units/$unit"
systemctl --user daemon-reload
systemctl --user enable "$unit"
systemctl --user restart "$unit"
systemctl --user is-active "$unit"
