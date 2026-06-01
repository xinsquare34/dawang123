# Paper Replay Clock Policy

Paper Replay Clock plays offline rows forward one bar at a time.

At each step, the replay may only access rows up to the current index. Future data access is prohibited.

Signals are written to Signal Registry and failures may be written to Failure Memory.

Paper replay is not live trading, does not connect to an exchange, and does not submit orders.
