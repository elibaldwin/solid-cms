import type { BlockProps } from "@cms/solid";
import type { EditorApi, EditorContext, FieldInputProps } from "@cms/editor";
import type { EntryTransform } from "@cms/core/migrate";
import type { Cms, PageResult, StoredEntry } from "@cms/core/server";
import type { AccessContext, HookContext, InferFields, Op } from "@cms/core";
import config from "../cms.config";

// Type-level fixture for QUAL-3: what host code gets from the public API is never `any`.
// `notAny<T>()` only compiles when T is not `any`.
type IsAny<T> = 0 extends 1 & T ? true : false;
declare function notAny<T>(...proof: IsAny<T> extends true ? [never] : []): void;

// @ts-expect-error the check itself rejects any
notAny<any>(); // oxlint-disable-line typescript/no-explicit-any

type Found = Awaited<ReturnType<Cms["find"]>>[number];
type HeroDef = NonNullable<ReturnType<typeof config.components.get>>;

notAny<typeof config>();
notAny<HeroDef["props"]>();
notAny<InferFields<HeroDef["props"]>>();
notAny<BlockProps<HeroDef["props"]>>();
notAny<PageResult["page"]>();
notAny<NonNullable<PageResult["page"]>["fields"][string]>();
notAny<NonNullable<PageResult["page"]>["blocks"][number]["props"][string]>();
notAny<PageResult["globals"]>();
notAny<Found>();
notAny<Found[string]>();
notAny<StoredEntry["data"][string]>();
notAny<HookContext["data"][string]>();
notAny<AccessContext["data"]>();
notAny<Parameters<EntryTransform>[0][string]>();
notAny<Extract<Op, { type: "setProp" }>["value"]>();
notAny<Awaited<ReturnType<EditorApi["loadEntry"]>>>();
notAny<Awaited<ReturnType<EditorApi["listEntries"]>>["rows"][number]["values"][string]>();
notAny<FieldInputProps["value"]>();
notAny<EditorContext["fields"][string]>();
