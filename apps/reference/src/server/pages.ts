"use server";

import type { PageDoc } from "@cms/core";
import { pages } from "../seed/pages";

export async function getPage(path: string): Promise<PageDoc | null> {
  return pages.find((candidate) => candidate.path === path) ?? null;
}
