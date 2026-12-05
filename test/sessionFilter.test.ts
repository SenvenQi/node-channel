import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { AddressInfo, createServer, Socket } from "node:net";
import { ChannelType, DelimiterFilter, SessionManager } from "../index";

test(
    "SessionManager constructs a separate protocol filter for each connection",
    { timeout: 5000 },
    async () => {
        const peers: Socket[] = [];
        const server = createServer((peer) => peers.push(peer));
        const manager = new SessionManager();
        try {
            server.listen(0, "127.0.0.1");
            await once(server, "listening");
            const options = { host: "127.0.0.1", port: (server.address() as AddressInfo).port };
            class PipeFilter extends DelimiterFilter {
                constructor() {
                    super("|");
                }
            }
            const connect = async () => {
                const id = manager.add({
                    channelType: ChannelType.Tcp,
                    channelOptions: { options, filter: PipeFilter },
                });
                const received: string[] = [];
                const firstFrame = new Promise<void>((resolve) => {
                    manager.onData(id, (frame: string) => {
                        received.push(frame);
                        resolve();
                    });
                });
                assert.equal(await manager.connect(id), true);
                return { id, received, firstFrame };
            };
            const first = await connect();
            const second = await connect();
            peers[0].write("ready|half");
            await first.firstFrame;
            peers[1].write("other|");
            await second.firstFrame;
            assert.deepEqual(second.received, ["other"]);
            const completed = new Promise<string>((resolve) => manager.onData(first.id, resolve));
            peers[0].write(" frame|");
            assert.equal(await completed, "half frame");
        } finally {
            manager.destroyAll();
            for (const peer of peers) peer.destroy();
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    },
);
