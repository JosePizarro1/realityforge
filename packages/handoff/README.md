# @realityforge/handoff

Hands one GLB from one page to another in the **same browser tab and origin** through `sessionStorage`. Nothing is sent over the network. It has no dependencies.

## Install

```bash
npm install @realityforge/handoff
```

## Use

```ts
import { offerModel, takeModel } from '@realityforge/handoff';

// Page A
const sent = offerModel(glbBytes, 'pumpkin.glb'); // { status: 'ok' | 'blocked' | 'invalid' }
if (sent.status === 'ok') location.assign(new URL('../other-app/', location.href).href);
else showFallback(); // e.g. offer a download instead

// Page B, at startup
const got = takeModel(); // removes the entry first, so it is used at most once
if (got.status === 'ok') useModel(got.glb, got.name);
// 'empty' (nothing waiting), 'blocked' (storage unavailable) or 'invalid' (with a reason)
```

## Rules

- Only glTF 2.0 binaries up to 1 MB (`MAX_GLB_BYTES`) whose header length matches are accepted.
- The entry is a versioned JSON envelope with base64 data, size, an FNV-1a checksum, a sanitized `.glb` name and a creation time. It expires after 10 minutes (`MAX_AGE_MS`).
- The checksum catches truncation or edits. It is not a security boundary.
- Neither function throws. Blocked storage, a `SecurityError` on access and a full quota all become `blocked`.
- Pass `{ storage }` to inject your own storage, for tests or another backend.

## License

MIT
