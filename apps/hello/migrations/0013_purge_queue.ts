import { defineMigration } from "@cms/core/migrate";

export default defineMigration({
  id: "0013_purge_queue",
  sql: [
    "CREATE TABLE \"cms_purges\" (\n\t\"target\" text NOT NULL,\n\t\"tag\" text NOT NULL,\n\t\"queued_at\" timestamp with time zone NOT NULL,\n\t\"claim\" text,\n\t\"claimed_at\" timestamp with time zone,\n\tCONSTRAINT \"cms_purges_target_tag_pk\" PRIMARY KEY(\"target\",\"tag\")\n)",
    "CREATE TABLE \"cms_purge_targets\" (\n\t\"target\" text PRIMARY KEY NOT NULL,\n\t\"tokens\" double precision NOT NULL,\n\t\"refilled_at\" timestamp with time zone NOT NULL,\n\t\"failures\" integer DEFAULT 0 NOT NULL,\n\t\"next_at\" timestamp with time zone,\n\t\"failing_since\" timestamp with time zone,\n\t\"reported\" boolean DEFAULT false NOT NULL\n)",
    "CREATE INDEX \"cms_purges_queued_idx\" ON \"cms_purges\" USING btree (\"target\",\"queued_at\")"
  ],
  renames: {"types":{},"fields":{}},
  needsTransform: {},
  snapshot: {"system":17,"types":{"asset":{"fields":{"url":{"kind":"text","column":"text","required":true},"mime":{"kind":"text","column":"text","required":false},"filename":{"kind":"text","column":"text","required":false},"alt":{"kind":"text","column":"text","required":false},"width":{"kind":"number","column":"float8","required":false},"height":{"kind":"number","column":"float8","required":false},"size":{"kind":"number","column":"float8","required":false},"folder":{"kind":"text","column":"text","required":false},"credit":{"kind":"text","column":"text","required":false},"license":{"kind":"text","column":"text","required":false},"focalX":{"kind":"number","column":"float8","required":false},"focalY":{"kind":"number","column":"float8","required":false},"storageKey":{"kind":"text","column":"text","required":false}}},"page":{"fields":{"title":{"kind":"text","column":"text","required":true},"path":{"kind":"text","column":"text","required":true},"blocks":{"kind":"blocks","column":"jsonb","required":false}}}},"components":{"Box":{"version":1},"Stack":{"version":1},"Columns":{"version":1},"Grid":{"version":1},"Spacer":{"version":1},"Divider":{"version":1},"Heading":{"version":1},"Text":{"version":1},"RichText":{"version":1},"Image":{"version":1},"Video":{"version":1},"Button":{"version":1},"Embed":{"version":1},"Form":{"version":1}},"tokens":["breakpoint.md","color.accent","color.ink","color.paper","spacing.2","spacing.4","spacing.8"]},
});
