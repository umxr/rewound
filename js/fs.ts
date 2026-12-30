// `node:fs`, of which a world has only the promises.
export const promises = (globalThis as any)[Symbol.for("rewound")].files;
export default { promises };
