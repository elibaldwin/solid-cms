# Reference

The config, the field kinds and the query language. Everything here is exported by `@cms/core` unless it says otherwise.

## The config

`defineConfig({ … })` takes:

| Key | What it is |
|---|---|
| `types` | Content types: `type(name, fields, options)`. An entry of a type has the fields, a draft and a published row, and versions. |
| `pages` | Page types: `page(name, { route, fields, allow, templates, queries })`. A page is an entry with a path and a block tree. `allow` lists the components its blocks may be. |
| `components` | `component(impl, { name, mode, props, slots, … })` from `@cms/solid`. `mode` is "static" or "interactive" (an island). |
| `plugins` | Each adds types, components, fields on existing types, hooks and access rules; an editor plugin also adds inputs, panels and actions. |
| `hooks` | Per type: `beforeValidate`, `beforeSave`, `afterSave`, `afterPublish` and `afterUnpublish`. |
| `access` | Per type: `read`, `create`, `update` and `publish` rules, functions of the user and the entry. A `read` rule holds on every read (ACCESS-1). |
| `tokens` | Design tokens, nested groups whose leaves have a `$value` (a value per color scheme for colors). |
| `tokenAliases`, `removedComponents` | Renames and removals that `cms migrate` applies to stored content. |
| `styleRules` | What may be styled, by user, page type and component. |
| `richText` | How pasted colors are judged, the retired palette's aliases, highlight themes. |
| `remoteHosts` | The hosts an image may come from by address. |
| `editor` | The editor's theme, viewports, color-scheme attribute. |
| `maxDepth` | How deep a projection may follow references. Default 8. |

## Field kinds

Every builder takes options as its last argument: `label`, `help`, `required`, `default`, `group` and `showIf`.

| Builder | Stores |
|---|---|
| `f.text()`, `f.multiline()` | Text; multi-line keeps its line breaks. |
| `f.number()`, `f.boolean()` | A number; yes or no. |
| `f.date()`, `f.datetime()` | A day (`2026-05-02`); an instant, in UTC. |
| `f.select(choices)`, `f.multiSelect(choices)` | One of fixed choices; several, in the choices' order. |
| `f.json()` | Any JSON. |
| `f.richText(options)` | A TipTap document: the headings, marks, colors, sizes and embedded blocks its options allow. |
| `f.link()` | An external URL or a reference to a page. |
| `f.image()`, `f.file()`, `f.asset()` | A library asset or an address, with alt text and size. |
| `f.color(group)`, `f.token(group)` | A color token or a CSS color of its own; a token of one group, by name. |
| `f.ref(target, { select })`, `f.refs(…)` | A reference, or an ordered list, with the projection a read returns. |
| `f.refAny(targets, { select })`, `f.refsAny(…)` | The same, to any of several types, a projection per type. |
| `f.array(item)`, `f.object(fields)` | A list of one kind; a group of fields. |
| `f.blocks()` | A block tree. |
| `f.external(source)` | An id in another system, resolved by the host's source of that name. |
| `f.query(target, { select, where, orderBy, limit, … })` | A component prop: the entries a query finds, run with the page. Nothing is stored. `tiers` puts the entries that match its first conditions first, then the next; `orderBy: { $publishedAt }` sorts by when each was last published. |
| `f.queryAny(targets, { select, where, byType, types, … })` | The same, over several types at once: one list across them. `byType` holds conditions for one type only, `types` narrows it to those a list prop names. |
| `f.pageQuery(name)` | A prop reading one of the page type's queries. |

## The query language

One syntax for `cms.find`, `count` and query props (DECISIONS 0105).

```ts
where: {
  category: "news",                         // equality
  publishedAt: { gte: "2026-01-01" },       // an operator
  "author.slug": "ada",                     // through a reference, by a dotted name
  tags: { hasAny: ["rain", "rivers"] },     // a list
  $or: [{ featured: true }, { pinned: true }],
  $and: [{ score: { gt: 3 } }, { score: { lt: 9 } }],
  $references: { type: "question", where: { slug: "rain" } }, // entries that reference a matching entry
}
```

- **Operators:** `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains` and `has` for a value; `in`, `hasAny` and `hasAll` for a list. A bare value is `eq`. A literal `null` is `is null`.
- **In a query prop,** a value may come from the block's props (`{ prop: "category" }`), the URL (`{ url: "q" }`) or the page (`{ page: "id" }`). One that comes out empty doesn't filter.
- `cms.find` takes literal values only.
