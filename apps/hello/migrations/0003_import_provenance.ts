import { defineMigration } from "@cms/core/migrate";

export default defineMigration({
  id: "0003_import_provenance",
  sql: [
    "CREATE TABLE \"cms_provenance\" (\n\t\"entry_id\" text PRIMARY KEY NOT NULL,\n\t\"source\" text NOT NULL,\n\t\"source_id\" text NOT NULL,\n\t\"source_revision\" text,\n\t\"hash\" text NOT NULL,\n\t\"revision\" text NOT NULL,\n\t\"imported_at\" timestamp with time zone DEFAULT now() NOT NULL\n)",
    "ALTER TABLE \"cms_provenance\" ADD CONSTRAINT \"cms_provenance_entry_id_cms_entries_id_fk\" FOREIGN KEY (\"entry_id\") REFERENCES \"public\".\"cms_entries\"(\"id\") ON DELETE cascade ON UPDATE no action",
    "CREATE INDEX \"cms_provenance_source_idx\" ON \"cms_provenance\" USING btree (\"source\")",
    "ALTER TABLE \"cms_versions\" DROP COLUMN \"origin\""
  ],
  renames: {"types":{},"fields":{}},
  needsTransform: {},
  snapshot: {"system":7,"types":{"asset":{"fields":{"url":{"kind":"text","column":"text","required":true},"mime":{"kind":"text","column":"text","required":false},"filename":{"kind":"text","column":"text","required":false},"alt":{"kind":"text","column":"text","required":false},"width":{"kind":"number","column":"float8","required":false},"height":{"kind":"number","column":"float8","required":false},"size":{"kind":"number","column":"float8","required":false},"folder":{"kind":"text","column":"text","required":false},"credit":{"kind":"text","column":"text","required":false},"license":{"kind":"text","column":"text","required":false},"focalX":{"kind":"number","column":"float8","required":false},"focalY":{"kind":"number","column":"float8","required":false},"storageKey":{"kind":"text","column":"text","required":false}}},"page":{"fields":{"title":{"kind":"text","column":"text","required":true},"path":{"kind":"text","column":"text","required":true},"blocks":{"kind":"blocks","column":"jsonb","required":false}}}},"components":{"Box":{"version":1},"Stack":{"version":1},"Columns":{"version":1},"Grid":{"version":1},"Spacer":{"version":1},"Divider":{"version":1},"Heading":{"version":1},"Text":{"version":1},"RichText":{"version":1},"Image":{"version":1},"Video":{"version":1},"Button":{"version":1},"Embed":{"version":1},"Form":{"version":1}},"tokens":["breakpoint.md","color.accent","color.ink","color.paper","spacing.2","spacing.4","spacing.8"]},
});
