import { ManagedIdentityCredential } from "@azure/identity";
import { BlobServiceClient, RestError, type ContainerClient } from "@azure/storage-blob";
import { isStorageKey, type AssetStorage } from "@cms/core/assets";

/**
 * How the site signs in to Blob storage (BLOB-1), from the environment: a connection string where one is given (a
 * machine of your own, Azurite), and otherwise the account's address with the app's managed identity, in Azure.
 */
export type BlobSettings = { connectionString: string } | { accountUrl: string; clientId?: string };

export function blobSettings(env: Record<string, string | undefined> = process.env): BlobSettings | undefined {
  if (env.CMS_BLOB_CONNECTION_STRING) return { connectionString: env.CMS_BLOB_CONNECTION_STRING };
  if (env.CMS_BLOB_ACCOUNT_URL) return { accountUrl: env.CMS_BLOB_ACCOUNT_URL, ...(env.AZURE_CLIENT_ID ? { clientId: env.AZURE_CLIENT_ID } : {}) };
  return undefined;
}

export function blobService(settings: BlobSettings): BlobServiceClient {
  if ("connectionString" in settings) return BlobServiceClient.fromConnectionString(settings.connectionString);
  return new BlobServiceClient(settings.accountUrl, new ManagedIdentityCredential(settings.clientId ? { clientId: settings.clientId } : {}));
}

const missing = (error: unknown) => error instanceof RestError && error.statusCode === 404;
const noContainer = (error: unknown) => missing(error) && (error as RestError).code === "ContainerNotFound";

/**
 * A container in Blob storage, with `fileStorage`'s interface. `prefix` keeps its keys under a folder of the container,
 * and `baseUrl` is still the path the site's server answers them under.
 */
export function azureBlobStorage(options: { container: string; baseUrl?: string; prefix?: string; settings?: BlobSettings; client?: ContainerClient }): AssetStorage {
  const settings = options.settings ?? blobSettings();
  if (!options.client && !settings) throw new Error("Blob storage needs CMS_BLOB_CONNECTION_STRING, or CMS_BLOB_ACCOUNT_URL and a managed identity.");
  const container = options.client ?? blobService(settings!).getContainerClient(options.container);
  const baseUrl = (options.baseUrl ?? "/media").replace(/\/$/, "");
  const prefix = options.prefix ? `${options.prefix.replace(/\/$/, "")}/` : "";
  const nameOf = (key: string) => {
    if (!isStorageKey(key)) throw new Error(`Invalid storage key "${key}".`);
    return prefix + key;
  };
  const names = async (under: string) => {
    const found: string[] = [];
    try {
      for await (const item of container.listBlobsFlat({ prefix: `${nameOf(under)}/` })) found.push(item.name);
    } catch (error) {
      if (!noContainer(error)) throw error;
    }
    return found;
  };
  return {
    baseUrl,
    async put(key, data, putOptions = {}) {
      const headers = { blobHTTPHeaders: { ...(putOptions.contentType ? { blobContentType: putOptions.contentType } : {}), ...(putOptions.cacheControl ? { blobCacheControl: putOptions.cacheControl } : {}) } };
      const blob = container.getBlockBlobClient(nameOf(key));
      try {
        await blob.uploadData(data, headers);
      } catch (error) {
        // A container no one has made yet (a machine of your own) is made, private, on the first file.
        if (!noContainer(error)) throw error;
        await container.createIfNotExists();
        await blob.uploadData(data, headers);
      }
    },
    async get(key) {
      try {
        return new Uint8Array(await container.getBlockBlobClient(nameOf(key)).downloadToBuffer());
      } catch (error) {
        if (missing(error)) return null;
        throw error;
      }
    },
    has: (key) => container.getBlockBlobClient(nameOf(key)).exists(),
    async delete(key) {
      await container.getBlockBlobClient(nameOf(key)).deleteIfExists();
    },
    async deleteAll(under) {
      for (const name of await names(under)) await container.getBlockBlobClient(name).deleteIfExists();
    },
    async list(under) {
      return (await names(under)).map((name) => name.slice(prefix.length)).sort();
    },
    url: (key) => `${baseUrl}/${key}`,
  };
}

/**
 * The store for one kind of file, from the environment: `CMS_BLOB_<KIND>_CONTAINER` names its container, or else the
 * kind does. Undefined when no Blob storage is set, so the caller keeps its folder.
 */
export function storageFromEnv(kind: "media" | "build" | "kept", options: { baseUrl?: string; prefix?: string } = {}, env: Record<string, string | undefined> = process.env): AssetStorage | undefined {
  const settings = blobSettings(env);
  if (!settings) return undefined;
  const container = env[`CMS_BLOB_${kind.toUpperCase()}_CONTAINER`] || kind;
  return azureBlobStorage({ container, settings, ...options });
}
