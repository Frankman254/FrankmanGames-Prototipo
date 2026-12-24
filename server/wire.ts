// Lector y escritor binario del protocolo (little-endian). El lector no lanza ante datos cortos
// o con sobra: marca `bad`, y quien decodifica descarta el mensaje.
const enc = new TextEncoder();
const dec = new TextDecoder();

export class Writer {
    private buf = new Uint8Array(256);
    private view = new DataView(this.buf.buffer);
    private n = 0;

    /** Reserva `k` bytes. Puede cambiar `view`: se pide el sitio antes de escribir. */
    private room(k: number): number {
        const at = this.n;
        if (at + k > this.buf.length) {
            const next = new Uint8Array(Math.max(this.buf.length * 2, at + k));
            next.set(this.buf);
            this.buf = next;
            this.view = new DataView(next.buffer);
        }
        this.n = at + k;
        return at;
    }
    u8(v: number): this {
        const at = this.room(1);
        this.view.setUint8(at, v);
        return this;
    }
    u16(v: number): this {
        const at = this.room(2);
        this.view.setUint16(at, v, true);
        return this;
    }
    u32(v: number): this {
        const at = this.room(4);
        this.view.setUint32(at, v, true);
        return this;
    }
    /** Entero con signo de 3 bytes: ±83 km en centímetros. */
    i24(v: number): this {
        const at = this.room(3);
        this.view.setUint16(at, v & 0xffff, true);
        this.view.setUint8(at + 2, (v >> 16) & 0xff);
        return this;
    }
    f32(v: number): this {
        const at = this.room(4);
        this.view.setFloat32(at, v, true);
        return this;
    }
    /** Texto de hasta `max` bytes, con su largo delante. No parte una letra por la mitad. */
    str(s: string, max: number): this {
        let b = enc.encode(s);
        while (b.length > max) b = enc.encode((s = s.slice(0, -1)));
        this.u8(b.length);
        const at = this.room(b.length);
        this.buf.set(b, at);
        return this;
    }
    done(): Uint8Array {
        return this.buf.slice(0, this.n);
    }
}

export class Reader {
    private readonly view: DataView;
    private at = 0;
    bad = false;

    constructor(private readonly b: Uint8Array) {
        this.view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    }
    private take(k: number): number {
        if (this.bad || this.at + k > this.b.length) {
            this.bad = true;
            return -1;
        }
        const at = this.at;
        this.at += k;
        return at;
    }
    u8(): number {
        const at = this.take(1);
        return at < 0 ? 0 : this.view.getUint8(at);
    }
    u16(): number {
        const at = this.take(2);
        return at < 0 ? 0 : this.view.getUint16(at, true);
    }
    u32(): number {
        const at = this.take(4);
        return at < 0 ? 0 : this.view.getUint32(at, true);
    }
    i24(): number {
        const at = this.take(3);
        return at < 0 ? 0 : (this.view.getInt8(at + 2) << 16) | this.view.getUint16(at, true);
    }
    /** Un número no finito también es un mensaje malo. */
    f32(): number {
        const at = this.take(4);
        const v = at < 0 ? 0 : this.view.getFloat32(at, true);
        if (!Number.isFinite(v)) this.bad = true;
        return v;
    }
    str(max: number): string {
        const len = this.u8();
        if (len > max) this.bad = true;
        const at = this.take(len);
        return at < 0 ? '' : dec.decode(this.b.subarray(at, at + len));
    }
    /** ¿Se leyó todo, sin faltar ni sobrar? */
    get clean(): boolean {
        return !this.bad && this.at === this.b.length;
    }
}
