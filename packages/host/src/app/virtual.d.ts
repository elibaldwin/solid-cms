declare module "virtual:cms-app" {
  import type { CmsConfig } from "@cms/core";
  import type { AnyComponent, IslandMap } from "@cms/solid";
  import type { JSX } from "@solidjs/web";
  import type { Component } from "solid-js";
  import type { Site } from "../site";
  export const config: CmsConfig<AnyComponent>;
  export const site: Site;
  export const islands: IslandMap;
  export const PageView: Component<{ type: string; fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly import("@cms/core").Block[]; children: JSX.Element }>;
}
