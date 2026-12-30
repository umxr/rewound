#!/usr/bin/env bash
# Builds the command into build/rewound and the page into dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
./scripts/prepare.sh
blood build cli_rewound.main --release -o build/rewound
blood build rewound.wasm --emit cdylib --target wasm32-unknown-unknown --opt z -o build/rewound.wasm
mkdir -p dist/demo dist/stripe dist/express dist/licenses
cp web/* build/rewound.wasm dist/
cp demo/*.js dist/demo/
cp examples/stripe/*.js dist/stripe/
cp examples/express/*.js dist/express/
cp LICENSE dist/licenses/rewound.txt
cp vendor/bless/LICENSE dist/licenses/bless.txt
cp vendor/bless/THIRD-PARTY.md dist/licenses/bless-third-party.md
