# Setu web client

This Next.js client brings authentication, microphone input and conversation history into a single chat workspace. The [backend](https://github.com/jamesnagar11/setu-backend) runs separately.

## Start the UI

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js. Visit `/sign-up` or `/sign-in`, then `/chat`. A rendered page only confirms that the frontend is running. Check the [auth client](lib/auth/api.ts) and [socket provider](app/chat/socket-provider.tsx) for connection settings before testing a live session.

## Trace a conversation

- If recording never starts, check microphone permission and use localhost or HTTPS. Inspect [audio handling](app/chat/audio.ts).
- If recording works but messages stall, follow the [transport](app/chat/transport.ts) and check the socket connection in browser developer tools.
- If events arrive but the transcript looks wrong, inspect [conversation state](app/chat/use-conversation.ts) and the [transcript component](app/chat/components/message-transcript.tsx).

Run `npm run lint` and `npm run build` before submitting frontend changes.
