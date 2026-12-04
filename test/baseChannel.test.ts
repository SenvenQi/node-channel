import { test } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { Buffer } from "buffer";
import { BaseChannel } from "../lib/baseChannel";
import { DelimiterFilter, StringFilter, Filter } from "../lib/filter";

class TestChannel extends BaseChannel {
    constructor(duplex: PassThrough, filter: Filter = new StringFilter()) {
        super(duplex, filter);
    }
}

test("BaseChannel pushes every complete frame from one chunk", async () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying, new DelimiterFilter("\n"));
    const received: string[] = [];
    channel.on("data", (d) => received.push(d.toString()));

    underlying.write(Buffer.from("a\nb\nc\n"));
    await new Promise((r) => setImmediate(r));

    assert.deepEqual(received, ["a", "b", "c"]);
});

test("BaseChannel.onClose fires on underlying close", async () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying);
    let closed = false;
    channel.onClose = () => {
        closed = true;
    };

    underlying.destroy();
    await new Promise((r) => setImmediate(r));

    assert.equal(closed, true);
});

test("BaseChannel does not throw on close when onClose is unset", async () => {
    const underlying = new PassThrough();
    new TestChannel(underlying); // no onClose assigned
    assert.doesNotThrow(() => underlying.destroy());
    await new Promise((r) => setImmediate(r));
});

test("BaseChannel.close tears down the underlying transport", () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying);
    channel.close();
    assert.equal(underlying.destroyed, true);
});

test("decoder errors close the transport and reach stream error listeners", async () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying, {
        decodePackage() {
            throw new Error("invalid frame");
        },
    });
    const error = new Promise<Error>((resolve) => channel.once("error", resolve));
    underlying.write(Buffer.from("bad"));
    assert.match((await error).message, /invalid frame/);
    assert.equal(underlying.destroyed, true);
});

test("transport errors propagate and close the channel", async () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying);
    const error = new Promise<Error>((resolve) => channel.once("error", resolve));
    underlying.destroy(new Error("transport lost"));
    assert.match((await error).message, /transport lost/);
    assert.equal(channel.destroyed, true);
});

test("slow consumers apply backpressure", async () => {
    const underlying = new PassThrough({ highWaterMark: 16 });
    const channel = new TestChannel(underlying);
    let paused = false;
    for (let index = 0; index < 10000; index++) {
        if (!underlying.write(Buffer.alloc(1024, 97))) {
            paused = true;
            break;
        }
    }
    assert.equal(paused, true);
    assert.ok(channel.readableLength <= 16);
    channel.close();
});

test("normal transport close preserves queued frames for a delayed consumer", async () => {
    const underlying = new PassThrough();
    const channel = new TestChannel(underlying);
    underlying.end(Buffer.from("last frame"));
    await new Promise((resolve) => setImmediate(resolve));
    const received: string[] = [];
    for await (const frame of channel) received.push(frame.toString());
    assert.deepEqual(received, ["last frame"]);
});
