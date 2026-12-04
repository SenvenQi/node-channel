import { test } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { SessionClient } from "../lib/session";
import { BaseChannel } from "../lib/baseChannel";
import { StringFilter } from "../lib/filter";
class FakeChannel extends BaseChannel {
    static count = 0;
    constructor() {
        super(new PassThrough(), new StringFilter());
        FakeChannel.count++;
    }
    async connect() {
        await new Promise((resolve) => setImmediate(resolve));
        return true;
    }
}
class Client extends SessionClient {
    constructor() {
        super(FakeChannel, []);
    }
}
test("concurrent and repeated opens share one transport and one data listener", async () => {
    const client = new Client();
    const before = FakeChannel.count;
    assert.deepEqual(await Promise.all([client.openChannel(), client.openChannel()]), [true, true]);
    await client.openChannel();
    assert.equal(FakeChannel.count - before, 1);
    let messages = 0;
    client.onMessage = () => messages++;
    client.channel.duplex.write(Buffer.from("hello"));
    assert.equal(messages, 1);
    client.channel.close();
});
test("session reports transport failure and closes without an unhandled error", async () => {
    const client = new Client();
    await client.openChannel();
    const error = new Promise<Error>((resolve) => {
        client.onError = resolve;
    });
    client.channel.duplex.destroy(new Error("offline"));
    assert.match((await error).message, /offline/);
    assert.equal(client.channel.destroyed, true);
});
