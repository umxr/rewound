#!/usr/bin/env bash
# Fetches Bless, the JavaScript engine, at a fixed commit, and compiles js/runtime.ts into runtime.blood.
set -euo pipefail
cd "$(dirname "$0")/.."
commit=bc4b1bb7b1926b77da3834aee098c25807d13c5f
stamp="$commit $(cat patches/*.patch | shasum)"
if [[ "$(cat vendor/bless/.stamp 2>/dev/null)" != "$stamp" ]]; then
    rm -rf vendor/bless
    mkdir -p vendor/bless
    git -C vendor/bless init -q
    git -C vendor/bless fetch -q --depth 1 https://github.com/ryuzcorp/bless "$commit"
    git -C vendor/bless checkout -q FETCH_HEAD
    git -C vendor/bless apply "$PWD"/patches/*.patch
    # This is one workspace, ours.
    rm vendor/bless/workspace.blood vendor/bless/package.lock
    echo "$stamp" >vendor/bless/.stamp
fi
grep -qs compiled_module runtime.blood || printf 'namespace rewound\n\npriv const RUNTIME: str = ""\npriv fn compiled_module(_name: str) -> Option<str> { .None }\n' >runtime.blood
mkdir -p build
# How Node finds a module is in Bless too. Here it looks at the files of a world, and not at a disk.
sed -e 's/^namespace command$/namespace rewound.modules/' -e 's/std\.sys\.Fs\.stat_follow_os(std\.path\.OsPath\.from_str(path))/rewound.Drive.stat(path)/' -e 's/std\.sys\.Fs/rewound.Drive/g' \
    vendor/bless/pkg/command/resolve.blood >build/modules.txt
cmp -s build/modules.txt modules.blood || cp build/modules.txt modules.blood
cp js/runtime.ts vendor/bless/js/guest/rewound.ts
cp js/fs.ts vendor/bless/js/guest/rewound_fs.ts
cp js/fs_promises.ts vendor/bless/js/guest/rewound_fs_promises.ts
blood build embed.main -o build/embed >/dev/null
(cd vendor/bless && ../../build/embed rewound web clone base streams form global names command/graph guest/rewound) >build/runtime.txt
cmp -s build/runtime.txt runtime.blood || cp build/runtime.txt runtime.blood
