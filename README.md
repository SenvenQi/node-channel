# node-channel

A small unified abstraction over TCP / UDP / WebSocket / HID / SerialPort
transports. Every transport is wrapped as a `channel` and managed through a
`SessionManager`, so application code talks to one consistent send/receive API
regardless of the underlying protocol.

## Supported Protocols

| Protocol Name | Supported |
| ------------- | :-------: |
| TcpSocket     |    ☑      |
| UdpSocket     |    ☑      |
| WebSocket     |    ☑      |
| Hid           |    ☑      |
| SerialPort    |    ☑      |

## Used libs

- [node-serialport](https://github.com/serialport/node-serialport)
- [node-hid](https://github.com/node-hid/node-hid)
- [uuid](https://github.com/uuidjs/uuid)
- [ws](https://github.com/websockets/ws)

---

## Install

Install the v1.2.2 package attached to the GitHub release (Node.js 22 or 24):

```shell
npm install https://github.com/SenvenQi/node-channel/releases/download/v1.2.2/sevenqi-nodechannel-1.2.2.tgz
```

---

## Client usage

The flow is always the same: `add` a session, register an `onData` handler,
`connect`, then `send`.

### WebSocket

```typescript
import { SessionManager, ChannelType, StringFilter } from "@sevenqi/nodechannel";

const sessionManager = new SessionManager();

const sessionId = sessionManager.add({
    channelType: ChannelType.WebSocket,
    channelOptions: {
        options: { address: "ws://127.0.0.1:8888" },
        filter: StringFilter,
    },
});

sessionManager.onData(sessionId, (message: any) => {
    console.log("message:", message);
});

const isConnected = await sessionManager.connect(sessionId);
if (isConnected) {
    sessionManager.send(sessionId, Buffer.from("hello world"));
}
```

### TCP

```typescript
const sessionId = sessionManager.add({
    channelType: ChannelType.Tcp,
    channelOptions: {
        options: { port: 8889, host: "127.0.0.1" },
        filter: StringFilter,
    },
});
```

### UDP

```typescript
const sessionId = sessionManager.add({
    channelType: ChannelType.Udp,
    channelOptions: {
        options: { port: 8890, host: "127.0.0.1" },
        filter: StringFilter,
    },
});
```

### SerialPort

```typescript
const sessionId = sessionManager.add({
    channelType: ChannelType.Serial,
    channelOptions: {
        options: { path: "/dev/tty.usbserial-XXXX", baudRate: 115200, autoOpen: false },
        filter: StringFilter,
    },
});
```

### HID

```typescript
const sessionId = sessionManager.add({
    channelType: ChannelType.Hid,
    channelOptions: {
        options: "/dev/hidraw0",
        filter: StringFilter,
    },
});
```

### Cleaning up

```typescript
sessionManager.disconnect(sessionId); // close one session's channel and remove it
sessionManager.destroyAll();          // close and remove every session
```

---

## Framing / filters

[中文指南：编写、导入并运行自定义协议过滤器](docs/custom-filters.zh-CN.md)

Raw TCP and serial streams have no message boundaries, so consecutive writes
may be merged ("sticky packets") or split ("partial packets"). A `Filter`
turns the byte stream into application frames. `decodePackage` returns an array
of the complete frames found in a chunk, buffering any remainder internally.

- **`StringFilter`** — decodes incoming bytes to UTF-8 text. Multi-byte
  characters split across chunk boundaries are handled correctly. No framing;
  emits text as it arrives.
- **`DelimiterFilter`** — splits the stream on a delimiter (default `"\n"`) and
  only emits complete frames. Use this for line/record based protocols.

```typescript
import { DelimiterFilter } from "@sevenqi/nodechannel";

sessionManager.add({
    channelType: ChannelType.Tcp,
    channelOptions: {
        options: { port: 8889, host: "127.0.0.1" },
        // each "\n"-terminated record is delivered as one message
        filter: DelimiterFilter,
    },
});
```

Pass a zero-argument filter **class** to `SessionManager.add()` and `SocketServer`.
For a configured delimiter, define a class such as `class CrLf extends DelimiterFilter { constructor() { super("\r\n", 4096); } }` and pass `filter: CrLf`.
Direct channels such as `ClientTcpChannel` take a filter **instance** as their second argument.

The [UInt16BEFilter example](examples/custom-filter/uint16-be.ts) implements `Filter`
and decodes a stream of two-byte big-endian integers. It retains one byte when the
chunk ends mid-frame. Its [runnable demo](examples/custom-filter/demo.ts) sends two
chunks and checks both output frames; the [guide](docs/custom-filters.zh-CN.md) includes the commands.

---

## Server usage

### TCP server

```typescript
import { SocketServer, StringFilter } from "@sevenqi/nodechannel";

const server = new SocketServer({ port: 8888, host: "0.0.0.0" }, StringFilter);
server.onServerData((message) => {
    console.log(message);
});
server.listen();

// broadcast to every connected client
server.sessions.forEach((session) => session.send(Buffer.from("hello")));
```

### WebSocket server

```typescript
import { WebSocketServer, StringFilter } from "@sevenqi/nodechannel";

const server = new WebSocketServer({ port: 8888 }, StringFilter);
server.onServerData((message) => {
    console.log(message);
});
server.listen();
```

---

## Development

```shell
npm ci
npm run build        # type-check + emit to dist/
npm test         # run the test suite
npm run lint         # eslint
npm run format       # prettier --write
```

## 1.2.0 stability changes

- `DelimiterFilter(delimiter, maxFrameBytes)` defaults to a 1 MiB frame limit and rejects empty delimiters. Oversized complete or partial frames throw and reset buffered data. Allocate one filter per connection.
- `BaseChannel` uses Transform backpressure and routes decoder/transport failures through the stream `error` event. Direct channel users must attach an `error` listener. Session clients/servers provide an optional assignable `onError` callback.
- Concurrent/repeated `openChannel()` calls share the active connection rather than leaking transports or duplicating message listeners.
- WebSocket streams preserve arbitrary binary bytes, pause slow reads, and close the actual socket when destroyed.
- npm lockfile and Node 22/24 CI make builds reproducible; generated declarations are excluded from subsequent builds.

Validation: `npm ci`, `npm test`, `npm run lint`, `npm run format:check`, `npm run build`, `npm pack --dry-run`. Hardware adapters require real-device validation separately.

A matching `v<package version>` tag runs CI and publishes the tested `.tgz` archive to GitHub Releases. Publishing to the npm registry remains a separate authenticated `npm publish` step; a GitHub release does not imply npm publication.
