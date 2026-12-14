import { strict as assert } from "node:assert";
import { once } from "node:events";
import { PassThrough } from "node:stream";
import { ServerTcpChannel } from "@sevenqi/nodechannel";
import { UInt16BEFilter } from "./uint16-be";

async function main() {
    // A memory stream lets us choose precisely where each read ends.
    const input = new PassThrough();
    const channel = new ServerTcpChannel(input, new UInt16BEFilter());
    const values: number[] = [];
    channel.on("data", (value: number) => values.push(value));
    const finished = once(channel, "end"); // also rejects on stream error
    input.write(Buffer.from([0x01]));
    input.end(Buffer.from([0x02, 0xff, 0x00]));
    await finished;
    assert.deepEqual(values, [258, 65280]);
    console.log(values.join(", "));
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
