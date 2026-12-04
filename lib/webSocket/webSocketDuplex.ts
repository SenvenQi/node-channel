import { Duplex } from "stream";
import { WebSocket, RawData } from "ws";

export class WebSocketDuplex extends Duplex {
    private ws: WebSocket;
    constructor(ws: WebSocket) {
        super();
        this.ws = ws;
        this.ws.on("message", (msg: RawData) => {
            const bytes = Array.isArray(msg) ? Buffer.concat(msg) : Buffer.from(msg as ArrayBuffer);
            if (!this.push(bytes)) this.ws.pause();
        });
        this.ws.on("error", (error) => this.destroy(error));
        this.ws.on("close", () => this.push(null));
    }

    _write(chunk: any, encoding: BufferEncoding, callback: (error?: Error | null) => void) {
        if (this.ws.readyState !== WebSocket.OPEN) {
            callback(new Error("WebSocket is not open"));
            return;
        }
        this.ws.send(chunk, (err?: Error) => callback(err ?? null));
    }
    _read() {
        this.ws.resume();
    }
    _destroy(error: Error | null, callback: (error?: Error | null) => void) {
        if (this.ws.readyState !== WebSocket.CLOSED) this.ws.terminate();
        callback(error);
    }
    connect(): Promise<boolean> {
        if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve(true);
        if (this.ws.readyState !== WebSocket.CONNECTING) return Promise.resolve(false);
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                this.ws.removeListener("open", openListener);
                this.ws.removeListener("error", errorListener);
                this.ws.removeListener("close", closeListener);
            };
            const openListener = () => {
                cleanup();
                resolve(true);
            };
            const errorListener = (error: Error) => {
                cleanup();
                reject(error);
            };
            const closeListener = () => {
                cleanup();
                resolve(false);
            };
            this.ws.once("open", openListener);
            this.ws.once("error", errorListener);
            this.ws.once("close", closeListener);
        });
    }
}
