declare module "virtual:cms-islands" {
  export const islands: Record<string, () => Promise<unknown>>;
}
