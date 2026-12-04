# @realityforge/capture

Optional photo-to-GLB for RealityForge. It turns the silhouette of a round object (ball, fruit, bottle) on a plain, contrasting background into an **approximate** mesh by revolving it around the vertical axis. The back of the object mirrors the front. Everything runs locally, with no services or keys and no runtime dependencies.

## Install

```bash
npm install @realityforge/capture
```

## Use

```ts
import { photoToGlb, CaptureError } from '@realityforge/capture';
import { fileToRgba, downloadGlb } from '@realityforge/capture/browser'; // browser only

try {
  const image = await fileToRgba(file); // checks the type and the 15 MB limit, decodes locally, downscales to 512 px
  const { glb, triangles } = photoToGlb(image); // pure and synchronous; also runs in Node
  downloadGlb(glb, 'my-ball.glb');
} catch (err) {
  if (err instanceof CaptureError) console.warn(err.code, err.message);
}
```

To show the result with `@realityforge/core`, call `normalizeModel(await loadGlb(glb.slice().buffer), { diameter })`.

## API

- `photoToGlb(image, options?)` returns `{ silhouette, mesh, glb, triangles }`.
- The same work in separate steps: `extractSilhouette(image, { threshold? })`, then `revolveSilhouette(image, silhouette, { sides?, steps? })`, then `encodeGlb(mesh)`.
- `CaptureError.code` is one of: `invalid-image`, `no-silhouette`, `touches-edge`, `too-small`, `file-type`, `file-size`, `decode-failed`.
- The GLB is glTF 2.0 with `POSITION`, `NORMAL` and `COLOR_0`, and a double-sided PBR material.
- `assets/sample-photo.png` is a synthetic pumpkin photo you can try it with.

## Provenance

This is a TypeScript adaptation of an HTML prototype created outside the repository. See `NOTICE-prototype.md` in the RealityForge repository.

## License

MIT
