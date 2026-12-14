import { Duplex, Transform } from "stream";
import { ChannelFilter, Filter, StringFilter } from "./filter";
export interface ChannelConstructor {
    new (...args: any[]): BaseChannel;
}

export interface ChannelConstructorWithDuplex {
    new (duplex: Duplex, filter: Filter): BaseChannel;
}
export abstract class BaseChannel extends Transform {
    public readonly duplex: Duplex;
    // Named with a trailing underscore to avoid clashing with the
    // Stream.prototype.filter() helper present on modern Node runtimes.
    private readonly filter_: Filter;
    public onClose?: () => void;

    protected constructor(duplex: Duplex, filter: ChannelFilter) {
        super({ readableObjectMode: true });
        this.filter_ = typeof filter === "function" ? new filter() : filter || new StringFilter();
        this.duplex = duplex;
        this.duplex.pipe(this);
        this.duplex.on("error", (error) => this.destroy(error));
        this.duplex.on("close", () => {
            // Normal transport closure must let already-decoded data drain.
            if (!this.destroyed && !this.writableEnded) this.end();
            this.onClose?.();
        });
    }

    _transform(chunk: any, encoding: BufferEncoding, callback: (error?: Error | null) => void) {
        try {
            const frames = this.filter_.decodePackage(chunk);
            for (const frame of frames) this.push(frame);
            callback();
        } catch (error) {
            callback(error instanceof Error ? error : new Error(String(error)));
        }
    }

    _destroy(error: Error | null, callback: (error?: Error | null) => void) {
        this.duplex.unpipe(this);
        this.duplex.destroy();
        callback(error);
    }

    send(buffer: any): void {
        this.duplex.write(buffer);
    }

    /**
     * Tear down both the wrapper stream and the underlying transport so
     * sockets/handles are released instead of leaking after a session
     * is removed.
     */
    close(): void {
        const underlying = this.duplex as Duplex;
        if (typeof underlying.destroy === "function") underlying.destroy();
        if (typeof this.destroy === "function") this.destroy();
    }
}
