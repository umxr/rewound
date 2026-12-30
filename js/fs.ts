// `node:fs`, of which a world has only the promises.
export const promises = (globalThis as any)[Symbol.for("rewound")].files;
export const constants = { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 };

/// What a world cannot do. Packages may import it, but not call it.
const no = (name: string) => function (): never { throw Object.assign(new Error(`node:fs: ${name} does not work in a world. Use node:fs/promises.`), { code: "ERR_NOT_SUPPORTED" }); };
const rest: any = Object.fromEntries(["appendFile", "appendFileSync", "access", "accessSync", "chown", "chownSync", "chmod", "chmodSync",
  "close", "closeSync", "copyFile", "copyFileSync", "cp", "cpSync", "createReadStream", "createWriteStream", "exists", "existsSync",
  "fchown", "fchownSync", "fchmod", "fchmodSync", "fdatasync", "fdatasyncSync", "fstat", "fstatSync", "fsync", "fsyncSync", "ftruncate",
  "ftruncateSync", "futimes", "futimesSync", "glob", "globSync", "lchown", "lchownSync", "lchmod", "lchmodSync", "link", "linkSync",
  "lstat", "lstatSync", "lutimes", "lutimesSync", "mkdir", "mkdirSync", "mkdtemp", "mkdtempSync", "mkdtempDisposableSync", "open",
  "openSync", "openAsBlob", "readdir", "readdirSync", "read", "readSync", "readv", "readvSync", "readFile", "readFileSync", "readlink",
  "readlinkSync", "realpath", "realpathSync", "rename", "renameSync", "rm", "rmSync", "rmdir", "rmdirSync", "stat", "statfs", "statSync",
  "statfsSync", "symlink", "symlinkSync", "truncate", "truncateSync", "unwatchFile", "unlink", "unlinkSync", "utimes", "utimesSync",
  "watch", "watchFile", "writeFile", "writeFileSync", "write", "writeSync", "writev", "writevSync", "Dirent", "Stats", "ReadStream",
  "WriteStream", "FileReadStream", "FileWriteStream", "Utf8Stream", "Dir", "opendir", "opendirSync"].map((name) => [name, no(name)]));
export const { appendFile, appendFileSync, access, accessSync, chown, chownSync, chmod, chmodSync, close, closeSync, copyFile,
  copyFileSync, cp, cpSync, createReadStream, createWriteStream, exists, existsSync, fchown, fchownSync, fchmod, fchmodSync, fdatasync,
  fdatasyncSync, fstat, fstatSync, fsync, fsyncSync, ftruncate, ftruncateSync, futimes, futimesSync, glob, globSync, lchown, lchownSync,
  lchmod, lchmodSync, link, linkSync, lstat, lstatSync, lutimes, lutimesSync, mkdir, mkdirSync, mkdtemp, mkdtempSync,
  mkdtempDisposableSync, open, openSync, openAsBlob, readdir, readdirSync, read, readSync, readv, readvSync, readFile, readFileSync,
  readlink, readlinkSync, realpath, realpathSync, rename, renameSync, rm, rmSync, rmdir, rmdirSync, stat, statfs, statSync, statfsSync,
  symlink, symlinkSync, truncate, truncateSync, unwatchFile, unlink, unlinkSync, utimes, utimesSync, watch, watchFile, writeFile,
  writeFileSync, write, writeSync, writev, writevSync, Dirent, Stats, ReadStream, WriteStream, FileReadStream, FileWriteStream,
  Utf8Stream, Dir, opendir, opendirSync } = rest;
export default { promises, constants, ...rest };
