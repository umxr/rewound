// `node:fs/promises` on the simulated disk.
const files = (globalThis as any)[Symbol.for("rewound")].files;
export const { readFile, writeFile, appendFile, rename, unlink, readdir, mkdir } = files;
export default files;
