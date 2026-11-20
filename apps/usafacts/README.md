# usafacts

A local test bed for importing a Builder.io export (v3): the schema in `src/generated` is generated from the export,
every component renders as a placeholder, and nothing here is published. The export archives are never in the
repository: put them in its root.

```sh
bunx cms import builder analyze ../../builder-export-<date>.zip --app .
bunx cms import builder generate ../../builder-export-<date>.zip --app .
bunx cms migrate:generate --name <change>
bun run dev   # http://localhost:4600/admin
```
