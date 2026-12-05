import { Socket } from "net";
import { BaseChannel } from "../../baseChannel";
import { ChannelFilter } from "../../filter";
import { TcpOptions } from "../../options";

export class TcpChannel extends BaseChannel {
    private readonly port: number;
    private readonly host: string;

    constructor(options: TcpOptions & { ipEndpoint?: string }, filter: ChannelFilter) {
        super(new Socket(), filter);
        this.port = options.port;
        // `host` is the canonical name; `ipEndpoint` kept for back-compat.
        this.host = options.host ?? options.ipEndpoint;
    }
    async connect(): Promise<boolean> {
        const socket = this.duplex as Socket;
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                socket.off("connect", onConnect);
                socket.off("error", onError);
                socket.off("close", onClose);
            };
            const onConnect = () => {
                cleanup();
                resolve(true);
            };
            const onError = (error: Error) => {
                cleanup();
                reject(error);
            };
            const onClose = () => {
                cleanup();
                resolve(false);
            };
            socket.once("connect", onConnect);
            socket.once("error", onError);
            socket.once("close", onClose);
            try {
                socket.connect(this.port, this.host);
            } catch (error) {
                cleanup();
                reject(error);
            }
        });
    }
}
