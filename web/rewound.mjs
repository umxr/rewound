/// Opens a world in WebAssembly. The module imports nothing, so a run depends on the scenario and the faults alone.
const text = new TextDecoder(), bytes = new TextEncoder();

export class World {
    #wasm;
    #handle = 0n;

    /// `scenario` is `{ name, nodes: [{ name, code, crashes, env }], files: [{ path, text }], faults, until_ms }`.
    static async open(module, scenario) {
        const world = new World();
        world.#wasm = (await WebAssembly.instantiate(module, {})).exports;
        world.#wasm.__wasm_call_ctors?.();
        world.#handle = world.#lend(JSON.stringify(scenario), (at, size) => world.#wasm.rw_open(at, size));
        if (world.#handle === 0n) throw new Error('the world does not start');
        return world;
    }

    /// Tries `count` worlds from `seed` on: `{ tried, broken, first, fewest, shrink_runs }`.
    search(seed, count) { return JSON.parse(this.#answer(this.#wasm.rw_search(this.#handle, BigInt(seed), BigInt(count)))); }

    /// The JSON text of the run with the faults in `faults`, such as `crash:shop.3=1`.
    replay(faults) {
        const size = this.#lend(faults, (at, length) => this.#wasm.rw_replay(this.#handle, at, length));
        if (size === 0n) throw new Error('that is no list of faults');
        return this.#answer(size);
    }

    close() { this.#wasm.rw_close(this.#handle); this.#handle = 0n; }

    #lend(value, use) {
        const given = bytes.encode(value), at = this.#wasm.blood_alloc(given.length || 1, 16) >>> 0;
        new Uint8Array(this.#wasm.memory.buffer, at, given.length).set(given);
        try { return BigInt.asUintN(64, use(at, given.length)); } finally { this.#wasm.blood_free(at, given.length || 1); }
    }

    #answer(size) {
        const length = Number(size), at = this.#wasm.blood_alloc(length || 1, 16) >>> 0;
        this.#wasm.rw_answer(this.#handle, at, length);
        const out = text.decode(new Uint8Array(this.#wasm.memory.buffer, at, length));
        this.#wasm.blood_free(at, length || 1);
        return out;
    }
}
