# 在 Node.js 中编写、导入协议过滤器

本指南使用 `@sevenqi/nodechannel` 1.2.2。过滤器由你的 Node.js 程序通过模块导入，用于把收到的字节转换为消息。如果你使用的是 NetWorkTool 桌面程序，请参阅它的[协议插件导入指南](https://github.com/SenvenQi/NetWorkTool/blob/main/docs/protocol-plugins.md)。桌面端使用 JSON 描述文件。

## 准备一个可以运行的示例

在空目录中执行以下命令。Node.js 22 和 24 都可以运行示例。1.2.2 的安装包由 GitHub Release 提供。

```sh
npm init -y
npm install https://github.com/SenvenQi/node-channel/releases/download/v1.2.2/sevenqi-nodechannel-1.2.2.tgz
npm install -D typescript@5 @types/node@22
```

将 [uint16-be.ts](../examples/custom-filter/uint16-be.ts) 和 [demo.ts](../examples/custom-filter/demo.ts) 保存到这个目录。运行以下命令，预期输出 `258, 65280`。

```sh
npx tsc --module commonjs --target es2020 --skipLibCheck --outDir build demo.ts
node build/demo.js
```

示例在内存中送入两个数据块，无需连接设备。第一块只有 `01`，过滤器应暂存它并返回 `[]`。第二块为 `02 FF 00`，与暂存的字节合起来正好组成两个大端无符号整数 `0x0102`（258）和 `0xFF00`（65280）。

## 如何写自己的过滤器

从包入口 `import type { Filter } from "@sevenqi/nodechannel"`，在自己的 `.ts` 文件中导出一个实现 `Filter` 的类。实现 `decodePackage(chunk: Buffer)`，返回本次收齐的所有消息，每个数组元素会触发一次 `data` 事件。返回 `[]` 表示继续等下一块数据。返回的帧可以是 `Buffer`、字符串、数字或解析后的对象，避免返回 `null`（Node 流用它表示结束）。

把尚未凑成一帧的状态存在实例上。示例的 `highByte` 最多保留一个字节；如果你改写为可变长度帧，请给未完成报文设置明确的字节上限。每条连接都创建新实例，以免把上一条连接的末尾拼到另一条连接的开头。对按行分隔的 UTF-8 数据，可直接使用包里的 `new DelimiterFilter("\r\n", 4096)`，第二个参数限制单条记录的字节数。

## 在 TCP 连接中导入

下面的客户端连接到你本机 `8889` 端口已有的 TCP 服务。服务端发送 `01 02 FF 00` 时，客户端会分别收到 `258` 和 `65280`。关闭连接时调用 `channel.close()`。

```ts
import { ClientTcpChannel } from "@sevenqi/nodechannel";
import { UInt16BEFilter } from "./uint16-be";

const channel = new ClientTcpChannel({ host: "127.0.0.1", port: 8889 }, new UInt16BEFilter());
channel.on("error", error => console.error(error.message));
channel.on("data", value => console.log(value));
channel.connect().catch(error => console.error(error.message));
```

`ClientTcpChannel` 的第二个参数接收过滤器实例。如果使用 `SessionManager` 管理客户端，从本地模块导入同一个类，将它传给 `channelOptions.filter`。使用这个入口请升级到 1.2.2；1.2.1 用户可以使用上面的直接通道示例。以下为 TypeScript 项目中的异步函数：

```ts
import { ChannelType, SessionManager } from "@sevenqi/nodechannel";
import { UInt16BEFilter } from "./uint16-be";

async function readDevice() {
    const manager = new SessionManager();
    const id = manager.add({
        channelType: ChannelType.Tcp,
        channelOptions: { options: { host: "127.0.0.1", port: 8889 }, filter: UInt16BEFilter },
    });
    manager.onData(id, (value: number) => console.log(value));
    if (!(await manager.connect(id))) throw new Error("连接失败");
    return () => manager.disconnect(id);
}
```

本分支在 1.2.2 之后修复了连接取消。使用本分支构建时，`manager.disconnect(id)` 也可以取消尚未完成的 TCP 连接，此时正在等待的 `connect(id)` 返回 `false`。应用退出时调用 `manager.destroyAll()`，已添加但尚未连接的会话也会被移除。

在自己的 TCP 服务端，`SocketServer` 则接收一个无参数构造器。服务会为每个新连接执行一次 `new UInt16BEFilter()`。需要自定义参数时，可以用一个无参数子类在构造器中传入选定配置。

```ts
import { SocketServer } from "@sevenqi/nodechannel";
import { UInt16BEFilter } from "./uint16-be";

const server = new SocketServer({ host: "127.0.0.1", port: 8889 }, UInt16BEFilter);
server.onServerData((value: number) => console.log(value));
server.listen();
```
