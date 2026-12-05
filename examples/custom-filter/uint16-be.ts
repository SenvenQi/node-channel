import type { Filter } from "@sevenqi/nodechannel";

// Each pair of bytes encodes one unsigned big-endian value.
export class UInt16BEFilter implements Filter {
    private highByte: number | undefined;

    decodePackage(chunk: Buffer): number[] {
        const values: number[] = [];
        for (const byte of chunk) {
            if (this.highByte === undefined) {
                this.highByte = byte;
            } else {
                values.push(this.highByte * 256 + byte);
                this.highByte = undefined;
            }
        }
        return values;
    }
}
