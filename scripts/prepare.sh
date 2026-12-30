#!/usr/bin/env bash
# Fetches Bless, the JavaScript engine, at a fixed commit, and compiles js/runtime.ts into runtime.blood.
set -euo pipefail
cd "$(dirname "$0")/.."
commit=bc4b1bb7b1926b77da3834aee098c25807d13c5f
if [[ "$(cat vendor/bless/.commit 2>/dev/null)" != "$commit" ]]; then
    rm -rf vendor/bless
    mkdir -p vendor/bless
    git -C vendor/bless init -q
    git -C vendor/bless fetch -q --depth 1 https://github.com/ryuzcorp/bless "$commit"
    git -C vendor/bless checkout -q FETCH_HEAD
    git -C vendor/bless apply "$PWD"/patches/*.patch
    # This is one workspace, ours.
    rm vendor/bless/workspace.blood vendor/bless/package.lock
    echo "$commit" >vendor/bless/.commit
fi
[[ -e runtime.blood ]] || printf 'namespace rewound\n\npriv const RUNTIME: str = ""\n' >runtime.blood
mkdir -p build
cp js/runtime.ts vendor/bless/js/guest/rewound.ts
blood build embed.main -o build/embed >/dev/null
(cd vendor/bless && ../../build/embed rewound web clone base streams form global names command/graph guest/rewound) >build/runtime.txt
cmp -s build/runtime.txt runtime.blood || cp build/runtime.txt runtime.blood
