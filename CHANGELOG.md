# Unreleased

Disconnecting a session before `connect()` is safe, including during `destroyAll()`. Cancelling an in-progress TCP connection resolves waiting `connect()` calls with `false`.

# 1.2.2

Client channels now instantiate the filter class supplied through SessionManager when each channel opens. Custom filters keep independent framing state across connections. See the README for a working filter and local loopback example.

# 1.2.1

Preserve queued decoded frames when the transport closes normally. A delayed consumer now receives the final frame instead of ERR_STREAM_PREMATURE_CLOSE. Add a delayed-consumption EOF regression test.

# 1.2.0

Fix empty-delimiter infinite loops, unbounded partial frames, decoder exception handling, transport teardown, duplicate session connections, and WebSocket binary corruption. Apply readable backpressure through Transform streams. Add frame-boundary, lifecycle, and real WebSocket regression tests.

DelimiterFilter now defaults to a 1 MiB maximum frame length; pass a larger positive maxFrameBytes as its second constructor argument if your protocol requires it. Direct BaseChannel users should subscribe to `error`; session users can assign `onError`.

Switch CI to npm with a committed lockfile and Node 22/24. Fix test imports and repeated builds reading generated declarations.
