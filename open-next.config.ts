import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

// R2 guarda los datos en caché y D1 anota cuándo se renovó cada etiqueta
// (updateTag desde el panel). Ver src/lib/public-data.ts. No hace falta una
// "queue": solo sirve para regenerar páginas ISR y acá no hay ninguna.
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  tagCache: d1NextTagCache,
});
