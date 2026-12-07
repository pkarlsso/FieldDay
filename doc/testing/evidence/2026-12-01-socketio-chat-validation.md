# Socket.IO chat integration evidence — 2026-12-01

## Execution environment

PR [#556](https://github.com/pkarlsso/FieldDay/pull/556) passed the GitHub
Actions **Backend test** job on 2026-12-01. That job starts the real FieldDay
backend on `localhost:4000` with its clean MongoDB 7 service, then runs:

```sh
npm run test:chat
```

The passing workflow run is
[46754063267](https://github.com/pkarlsso/FieldDay/actions/runs/46754063267).

## Assertions that passed

- Ten ordinary, authenticated session participants join the actual Socket.IO
  conversation room. A GraphQL-sent message reaches all ten within two seconds.
- One joined client receives 100 sequential messages in their original order;
  any dropped or reordered message fails the test.
- A disconnected participant receives no live event, then reconnects, rejoins
  the authorized room, reads the missed message from persistent history, and
  receives a later live message.
- An authenticated user who is not in the session cannot join the socket room
  and cannot send a GraphQL session-chat message.
- A former participant cannot send after leaving, is removed from the chat
  list, and retains read-only access to the existing conversation history.

## Scope limitation

This is repeatable integration evidence on the CI runner, not a public
staging-network throughput measurement. It proves FieldDay's backend and
Socket.IO path under a clean MongoDB service; it does not measure mobile
carrier latency, load-balancer behavior, or EC2 failover recovery.
