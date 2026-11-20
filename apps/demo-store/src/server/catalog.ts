"use server";

import type { CatalogItem } from "../../commerce/catalog";
import { currentUser } from "@cms/host/auth";
import { commerceSource, searchCatalog } from "./commerce";

// What the editor's product picker asks of the commerce platform. Only for whoever is signed in.
function signedIn() {
  if (!currentUser()) throw new Error("Sign in to use the editor.");
}

export async function searchProducts(words: string): Promise<CatalogItem[]> {
  signedIn();
  return searchCatalog(words);
}

export async function productsById(ids: string[]): Promise<CatalogItem[]> {
  signedIn();
  const found = await commerceSource.resolve(ids);
  return ids.flatMap((id) => (found[id] ? [found[id] as CatalogItem] : []));
}
