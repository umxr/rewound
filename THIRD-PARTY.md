# Third-party software

This repository holds no code of others. `scripts/prepare.sh` fetches Bless, and what `scripts/build.sh` makes contains it.

- [Bless](https://github.com/ryuzcorp/bless), a JavaScript engine written in Blood, at commit `bc4b1bb7b1926b77da3834aee098c25807d13c5f`, under the Apache License 2.0. `patches/bless-0.0.28.patch` corrects a mistake in it, lets the host ask about the state of a program, lets it compile code ahead, takes away two looks at the clock that nothing needs, and makes it leave out the parts that need a machine. `scripts/prepare.sh` makes `modules.blood` from its `pkg/command/resolve.blood`. `scripts/build.sh` puts its licence, and its notices for the parts that it took over from others, into `dist/licenses`. They have to stay with the page.
- The page gets the packages that a handler imports from the npm registry, in the browser. None of them are in this repository or in `dist`.
