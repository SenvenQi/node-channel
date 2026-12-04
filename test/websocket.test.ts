import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { AddressInfo } from "node:net";
import { WebSocket, WebSocketServer } from "ws";
import { WebSocketDuplex } from "../lib/webSocket/webSocketDuplex";

test("WebSocket preserves binary bytes, handles already-open connections and releases peers", async () => {
    const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    await once(server, "listening");
    const connection = once(server, "connection");
    const socket = new WebSocket(`ws://127.0.0.1:${(server.address() as AddressInfo).port}`);
    const stream = new WebSocketDuplex(socket);
    stream.on("error", () => {});
    try {
        assert.equal(await stream.connect(), true);
        assert.equal(await stream.connect(), true);
        const [peer] = await connection;
        const received = once(stream, "data");
        peer.send(Buffer.from([0, 255, 128]));
        assert.deepEqual((await received)[0], Buffer.from([0, 255, 128]));
        const closed = once(peer, "close");
        stream.destroy();
        await closed;
    } finally {
        stream.destroy();
        for (const peer of server.clients) peer.terminate();
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }
});

test("WebSocket normal EOF preserves bytes before a consumer starts reading", async () => {
    const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    await once(server, "listening");
    const connection = once(server, "connection");
    const socket = new WebSocket(`ws://127.0.0.1:${(server.address() as AddressInfo).port}`);
    const stream = new WebSocketDuplex(socket);
    stream.on("error", () => {});
    try {
        await stream.connect();
        const [peer] = await connection;
        const closed = once(socket, "close");
        peer.send(Buffer.from([255, 1]));
        peer.close();
        await closed;
        const chunks: Buffer[] = [];
        for await (const chunk of stream) chunks.push(chunk);
        assert.deepEqual(Buffer.concat(chunks), Buffer.from([255, 1]));
    } finally {
        stream.destroy();
        for (const peer of server.clients) peer.terminate();
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }
});
