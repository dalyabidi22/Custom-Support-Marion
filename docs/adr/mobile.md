# Custom-Support-Marion — Mobile ADR

Architecture decisions for the **apps/chatmarion** Expo mobile client.

See also: [Backend ADR](./backend.md) · [RAG ADR](./rag.md) · [ADR index](../ADR.md)

---

## Stack

### Decision: Expo Router + React Native + NativeWind

Single-screen iMessage-style chat: bubbles, typing indicator, pill input.

**Why**

- Expo Router: file-based routing with minimal setup.
- NativeWind (Tailwind for RN): fast modern chat UI.
- React Query: server state, optimistic updates, cache invalidation.

**Key file:** `apps/chatmarion/src/app/index.tsx`

---

## Message list

### Decision: FlashList for the message list (not FlatList)

Uses [@shopify/flash-list](https://shopify.github.io/flash-list/) for variable-height message bubbles.

**Why**

- Message bubbles vary in height (short replies vs long answers).
- FlashList recycles views and keeps scroll performance stable as history grows.
- Same API surface as FlatList for our needs.

**Implementation notes**

- FlashList v2 auto-measures item heights — no `estimatedItemSize` required.
- Auto-scroll to latest message via `scrollToEnd`.
- `ListFooterComponent` hosts the typing indicator while Marion is responding.

---

## Conversation UX

### Decision: Single chat screen (no conversation list)

App opens directly into one chat ("New Message"). On first send it creates a conversation; on reload it resumes the latest conversation.

**Why:** MVP UX is "text Marion" — not a multi-conversation inbox. API still supports multiple conversations for future use.

---

### Decision: Optimistic UI + guarded server sync

When sending a message:

1. User bubble appears immediately (`onMutate`).
2. Typing indicator shows while pending.
3. Assistant bubble appended on `onSuccess` (not only via refetch).
4. Server sync from `GET /conversations/:id` is **skipped while `send.isPending`** to avoid overwriting in-flight local state.

**Why:** Without optimistic assistant append, replies could vanish due to a race between refetch and local state. This was the root cause of "Marion didn't respond" when the API returned 200.

---

## Sources in UI

### Decision: Hide source citations in the chat UI

Source cards were removed from `message-bubble.tsx`. Sources remain stored in API/DB for audit but are not rendered.

**Why:** Cleaner chat UX for MVP; structured SQL answers also return empty sources.

---

## Networking

### Decision: `EXPO_PUBLIC_API_URL` for device networking

Default: `http://localhost:3000`.

**Why**

- Simulator can reach host localhost.
- Physical devices need the machine's LAN IP.

**Setup for phone testing**

```bash
# apps/chatmarion/.env
EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
```

---

## Mobile dev scripts

| Script | Purpose |
| ------ | ------- |
| `dev` / `start` | `expo start` — Metro + QR code |
| `ios` / `android` / `web` | Platform targets |

After `pnpm dev`, in the Expo terminal:

- **`i`** — iOS Simulator
- **`a`** — Android emulator
- **`w`** — web browser
- Or scan QR with **Expo Go**

---

## Testing (mobile)

| Runner | Notes |
| ------ | ----- |
| Jest + jest-expo | Component tests; `--watchman=false` in CI |

---

## Mobile environment variables

| Variable | Purpose | Default |
| -------- | ------- | ------- |
| `EXPO_PUBLIC_API_URL` | API base URL | `http://localhost:3000` |

---

## Deferred (mobile)

| Item | Status |
| ---- | ------ |
| Conversation list UI | Removed |
| Source citation cards | Hidden (may return later) |
| Real-time streaming responses | Not built (single JSON response) |
| Push notifications | Not built |
