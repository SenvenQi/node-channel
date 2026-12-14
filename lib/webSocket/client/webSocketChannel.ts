import { BaseChannel } from "../../baseChannel";
import { ChannelFilter } from "../../filter";
import { WebSocket } from "ws";
import { WebSocketDuplex } from "../webSocketDuplex";
import { WebSocketOptions } from "../../options";

export class WebSocketChannel extends BaseChannel {
    constructor(options: WebSocketOptions, filter: ChannelFilter) {
        super(new WebSocketDuplex(new WebSocket(options.address)), filter);
    }
    async connect(): Promise<boolean> {
        const socket = this.duplex as WebSocketDuplex;
        return socket.connect();
    }
}
