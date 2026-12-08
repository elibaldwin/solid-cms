import { BlobServiceClient } from "@azure/storage-blob";

/**
 * The tests' Blob store: Azurite, Azure's local emulator, from the repo's compose.yaml, with an account of its own. Its
 * key is the emulator's, not a secret. Never Azure itself.
 */
export const AZURITE = {
  connectionString: `DefaultEndpointsProtocol=http;AccountName=cmsdev;AccountKey=${btoa("cms local emulator key, not a secret")};BlobEndpoint=http://127.0.0.1:10009/cmsdev;`,
  publicUrl: "http://127.0.0.1:10009/cmsdev",
};

/** A container of the test's own, read by anyone (as a CDN would), that `drop` removes with all in it. */
export async function scratchContainer(name: string): Promise<{ name: string; url: string; drop(): Promise<void> }> {
  const service = BlobServiceClient.fromConnectionString(AZURITE.connectionString);
  const unique = `${name}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toLowerCase();
  const container = service.getContainerClient(unique);
  try {
    await container.create({ access: "blob" });
  } catch (error) {
    throw new Error(`Couldn't reach Azurite at ${AZURITE.publicUrl}. Start it with "bun run db:up". (${error instanceof Error ? error.message : String(error)})`);
  }
  // Pages on another origin read the store's scripts, fonts and data: the account lets them (CORS).
  await service.setProperties({ cors: [{ allowedOrigins: "*", allowedMethods: "GET,HEAD", allowedHeaders: "*", exposedHeaders: "*", maxAgeInSeconds: 3600 }] });
  return { name: unique, url: `${AZURITE.publicUrl}/${unique}`, drop: async () => void (await container.deleteIfExists()) };
}
