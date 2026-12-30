// `node:tty` in a world. There is no terminal there.
const _none = class { constructor() { throw new Error("There is no terminal in a world"); } };

export const isatty = (_fd: unknown): boolean => false;
export const ReadStream = _none, WriteStream = _none;
export default { isatty, ReadStream, WriteStream };
