# Third-party software

This repository holds no code of others. `scripts/prepare.sh` fetches Bless, and what `scripts/build.sh` makes contains it.

- [Bless](https://github.com/ryuzcorp/bless), a JavaScript engine written in Blood, at commit `bc4b1bb7b1926b77da3834aee098c25807d13c5f`, under the Apache License 2.0. `patches/bless-0.0.28.patch` changes two lines of it. `scripts/build.sh` puts its licence, and its notices for the parts that it took over from others, into `dist/licenses`. They have to stay with the page.
