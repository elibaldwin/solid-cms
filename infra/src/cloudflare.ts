import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const path = "http.request.uri.path";

/**
 * INFRA-2's edge: Cloudflare caches pages as the CMS's Cache-Control says (s-maxage, stale-while-revalidate and
 * stale-if-error, by page type), serves a stale page while it refreshes or when the origin fails, asks the origin
 * through tiered cache, and never caches the editor or the server's checks. The purge token may only purge this zone.
 */
export function edge(zoneId: pulumi.Input<string>, prefix: string) {
  new cloudflare.TieredCache("tiered-cache", { zoneId, value: "on" });

  const rules = new cloudflare.Ruleset("cache-rules", {
    zoneId,
    kind: "zone",
    phase: "http_request_cache_settings",
    name: `${prefix} cache rules`,
    rules: [
      {
        description: "Pages and files, as their Cache-Control says, and stale while refreshing or when the origin fails",
        expression: "true",
        action: "set_cache_settings",
        actionParameters: {
          cache: true,
          edgeTtl: { mode: "respect_origin" },
          browserTtl: { mode: "respect_origin" },
          originCacheControl: true,
          serveStale: { disableStaleWhileUpdating: false },
        },
      },
      {
        // The later rule wins where both match.
        description: "The editor and the server's checks, never",
        expression: `starts_with(${path}, "/admin") or starts_with(${path}, "/_cms/")`,
        action: "set_cache_settings",
        actionParameters: { cache: false },
      },
    ],
  });

  const purge = cloudflare.getApiTokenPermissionGroupsListOutput({ name: "Cache Purge", scope: "com.cloudflare.api.account.zone" });
  const token = new cloudflare.ApiToken("purge-token", {
    name: `${prefix} cache purge`,
    policies: [
      {
        effect: "allow",
        permissionGroups: [{ id: purge.apply((list) => list.results[0]?.id ?? "") }],
        resources: pulumi.jsonStringify(pulumi.output(zoneId).apply((zone) => ({ [`com.cloudflare.api.account.zone.${zone}`]: "*" }))),
      },
    ],
  });

  return { rules, token, tokenValue: pulumi.secret(token.value) };
}
