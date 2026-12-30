// `Error.prepareStackTrace`, with which packages ask for the places in a stack one by one. V8 gives them as these objects.

const _site = (name: string, file: string, line: number, column: number): Record<string, () => unknown> => {
  const isTop = name === "" || name === "<anonymous>", at = `${file}:${line}:${column}`;
  const no = () => false, nothing = () => null, unknown = () => undefined;
  return {
    getThis: unknown, getFunction: unknown, getEvalOrigin: unknown, getMethodName: nothing, getPromiseIndex: nothing,
    getTypeName: () => isTop ? "Object" : null, getFunctionName: () => isTop ? null : name,
    getFileName: () => file, getScriptNameOrSourceURL: () => file, getLineNumber: () => line, getColumnNumber: () => column,
    isToplevel: () => isTop, isConstructor: () => name.startsWith("new "), isEval: no, isNative: no, isAsync: no, isPromiseAll: no,
    toString: () => isTop ? at : `${name} (${at})`,
  };
};

(Error as any).stackTraceLimit = 10;
(globalThis as any).__ps_stack_hook((error: unknown, stack: unknown): unknown => {
  const prepare = (Error as any).prepareStackTrace;
  if (typeof prepare !== "function") return stack;
  const sites = [];
  for (const line of String(stack).split("\n")) {
    const found = /^\s*at (?:(.*) \((.*):(\d+):(\d+)\)|(.*):(\d+):(\d+))$/.exec(line);
    if (found) sites.push(_site(found[1] ?? "", found[2] ?? found[5]!, Number(found[3] ?? found[6]), Number(found[4] ?? found[7])));
  }
  return prepare(error, sites);
});
