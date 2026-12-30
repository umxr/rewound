// `node:fs/promises` on the simulated disk.
const files = (globalThis as any)[Symbol.for("rewound")].files;
export const { readFile, writeFile, appendFile, rename, unlink, readdir, mkdir } = files;
export const constants = { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 };

/// What a world cannot do. Packages may import it, but not call it.
const no = (name: string) => function (): never { throw Object.assign(new Error(`node:fs/promises: ${name} does not work in a world. It has readFile, writeFile, appendFile, rename, unlink, readdir and mkdir.`), { code: "ERR_NOT_SUPPORTED" }); };
const rest: any = Object.fromEntries(["access", "copyFile", "cp", "glob", "open", "opendir", "truncate", "rm", "rmdir", "readlink",
  "symlink", "lstat", "stat", "statfs", "link", "chmod", "lchmod", "lchown", "chown", "utimes", "lutimes", "realpath", "mkdtemp",
  "mkdtempDisposable", "watch"].map((name) => [name, no(name)]));
export const { access, copyFile, cp, glob, open, opendir, truncate, rm, rmdir, readlink, symlink, lstat, stat, statfs, link, chmod,
  lchmod, lchown, chown, utimes, lutimes, realpath, mkdtemp, mkdtempDisposable, watch } = rest;
export default { ...files, constants, ...rest };
