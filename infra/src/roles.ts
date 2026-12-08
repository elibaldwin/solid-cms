import * as authorization from "@pulumi/azure-native/authorization";
import * as pulumi from "@pulumi/pulumi";

/** Azure's built-in roles, by their ids, which are the same in every subscription. */
export const ROLES = {
  acrPull: "7f951dda-4ed3-4680-a7ca-43fe172d538d",
  acrPush: "8311e382-0749-4cb8-b61a-304f252e45ec",
  blobDataContributor: "ba92f5b4-2d11-453d-a403-e96b0029c9fe",
  keyVaultSecretsUser: "4633458b-17de-408a-b874-0445c86b69e6",
  contributor: "b24988ac-6180-42a0-ab88-20f7382dd24c",
} as const;

export function grant(name: string, args: { role: keyof typeof ROLES; scope: pulumi.Input<string>; principalId: pulumi.Input<string> }, opts?: pulumi.CustomResourceOptions) {
  const client = authorization.getClientConfigOutput();
  return new authorization.RoleAssignment(
    name,
    {
      scope: args.scope,
      principalId: args.principalId,
      principalType: "ServicePrincipal",
      roleDefinitionId: pulumi.interpolate`/subscriptions/${client.subscriptionId}/providers/Microsoft.Authorization/roleDefinitions/${ROLES[args.role]}`,
    },
    opts,
  );
}
