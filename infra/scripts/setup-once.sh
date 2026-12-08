#!/usr/bin/env bash
# The owner's one-time steps (INFRA-1), for review. It has not been run.
#
#   infra/scripts/setup-once.sh state      before any stack: the store for Pulumi's state and the keys for its secrets
#   infra/scripts/setup-once.sh trust      after the shared stack's first run: what GitHub's workflows may use
#   infra/scripts/setup-once.sh secrets    the editors' accounts, from files kept outside the repository
#   infra/scripts/setup-once.sh check      after prod's first run: the server's connection limit the draft assumes
#   infra/scripts/setup-once.sh backfill   after prod's first deploy: M89's media sizes, once
#
# Before it: a subscription for the CMS (made in the Azure portal, which needs the billing account), and "az login" as
# its owner. Every setting comes from the environment; none is written here.
set -euo pipefail

: "${CMS_SUBSCRIPTION_ID:?Set CMS_SUBSCRIPTION_ID to the subscription the CMS runs in.}"
: "${CMS_LOCATION:?Set CMS_LOCATION to the Azure region.}"
: "${CMS_PREFIX:?Set CMS_PREFIX to the short lowercase name the resources start with (cms:prefix in the stacks).}"

az account set --subscription "$CMS_SUBSCRIPTION_ID"
state_group="${CMS_PREFIX}-state"
state_account="${CMS_PREFIX}state"
state_vault="${CMS_PREFIX}statekeys"
me="$(az ad signed-in-user show --query id --output tsv)"
scope_of() { az "$@" --query id --output tsv; }

case "${1:-}" in
  state)
    az group create --name "$state_group" --location "$CMS_LOCATION" --output none
    # Every stack's state, in one container, versioned so an earlier state can be taken back.
    az storage account create --name "$state_account" --resource-group "$state_group" --location "$CMS_LOCATION" \
      --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 --allow-blob-public-access false --allow-shared-key-access false --output none
    az storage account blob-service-properties update --account-name "$state_account" --resource-group "$state_group" --enable-versioning true --output none
    account_id="$(scope_of storage account show --name "$state_account" --resource-group "$state_group")"
    az role assignment create --assignee-object-id "$me" --assignee-principal-type User --role "Storage Blob Data Contributor" --scope "$account_id" --output none
    az storage container create --name state --account-name "$state_account" --auth-mode login --output none
    # One key per kind of stack encrypts its secrets in the state: non-prod's workflows get only non-prod's.
    az keyvault create --name "$state_vault" --resource-group "$state_group" --location "$CMS_LOCATION" --enable-rbac-authorization true --enable-purge-protection true --output none
    vault_id="$(scope_of keyvault show --name "$state_vault")"
    az role assignment create --assignee-object-id "$me" --assignee-principal-type User --role "Key Vault Crypto Officer" --scope "$vault_id" --output none
    for key in shared prod nonprod; do az keyvault key create --vault-name "$state_vault" --name "$key" --kty RSA --size 4096 --output none; done
    cat <<EOF
The state store is ready. Next, from infra/:
  pulumi login "azblob://state?storage_account=$state_account"
  pulumi stack init shared --secrets-provider "azurekeyvault://$state_vault.vault.azure.net/keys/shared"
  pulumi stack init prod --secrets-provider "azurekeyvault://$state_vault.vault.azure.net/keys/prod"
  pulumi stack init nonprod --secrets-provider "azurekeyvault://$state_vault.vault.azure.net/keys/nonprod"
Copy each of stacks/*.example.yaml to Pulumi.<stack>.yaml, fill it in, and run "pulumi up" on shared, then prod and nonprod.
EOF
    ;;
  trust)
    : "${CMS_GITHUB_REPOSITORY:?Set CMS_GITHUB_REPOSITORY to owner/repository.}"
    container_id="$(scope_of storage account show --name "$state_account" --resource-group "$state_group")/blobServices/default/containers/state"
    for environment in prod nonprod; do
      identity="${CMS_PREFIX}-${environment}-deploy"
      principal="$(az identity show --name "$identity" --resource-group "${CMS_PREFIX}-shared" --query principalId --output tsv)"
      client="$(az identity show --name "$identity" --resource-group "${CMS_PREFIX}-shared" --query clientId --output tsv)"
      # A deploy reads its stack's outputs; a branch's workflow also writes branch stacks.
      role="Storage Blob Data Reader"
      [ "$environment" = nonprod ] && role="Storage Blob Data Contributor"
      az role assignment create --assignee-object-id "$principal" --assignee-principal-type ServicePrincipal --role "$role" --scope "$container_id" --output none
      az role assignment create --assignee-object-id "$principal" --assignee-principal-type ServicePrincipal --role "Key Vault Crypto User" \
        --scope "$(scope_of keyvault show --name "$state_vault")/keys/$environment" --output none
      # The workflow's environment of the same name is what the shared stack's federated credential trusts.
      gh api --method PUT "repos/$CMS_GITHUB_REPOSITORY/environments/$environment" --silent
      gh variable set AZURE_CLIENT_ID --env "$environment" --repo "$CMS_GITHUB_REPOSITORY" --body "$client"
      gh variable set AZURE_TENANT_ID --env "$environment" --repo "$CMS_GITHUB_REPOSITORY" --body "$(az account show --query tenantId --output tsv)"
      gh variable set AZURE_SUBSCRIPTION_ID --env "$environment" --repo "$CMS_GITHUB_REPOSITORY" --body "$CMS_SUBSCRIPTION_ID"
    done
    echo "GitHub's prod and nonprod environments can sign in as their deploy identities."
    ;;
  secrets)
    # Each file holds CMS_USERS' value, as in the README: [{"id":"…","password":"…","role":"admin"}].
    : "${CMS_USERS_PROD_FILE:?Set CMS_USERS_PROD_FILE to a file outside the repository with the editors for prod.}"
    : "${CMS_USERS_NONPROD_FILE:?Set CMS_USERS_NONPROD_FILE to a file outside the repository with the editors for non-prod.}"
    az keyvault secret set --vault-name "${CMS_PREFIX}prodvault" --name cms-users --file "$CMS_USERS_PROD_FILE" --output none
    az keyvault secret set --vault-name "${CMS_PREFIX}nonprodvault" --name cms-users --file "$CMS_USERS_NONPROD_FILE" --output none
    echo "The editors' accounts are in both vaults."
    ;;
  check)
    # INFRA-4 assumes 429 for B2s (Azure's documented default) and 50 for B1ms (read for M86).
    for environment in prod nonprod; do
      echo "$environment: max_connections $(az postgres flexible-server parameter show --resource-group "${CMS_PREFIX}-$environment" --server-name "${CMS_PREFIX}-$environment-db" --name max_connections --query value --output tsv)"
    done
    ;;
  backfill)
    # M89's media sizes for the images already there: about 9 minutes for 2,217 images, measured on this machine.
    az containerapp job start --resource-group "${CMS_PREFIX}-prod" --name "${CMS_PREFIX}-site-media-sizes" --output none
    echo "Started the media sizes. Its log is in the Log Analytics workspace."
    ;;
  *)
    echo "Usage: infra/scripts/setup-once.sh state|trust|secrets|check|backfill" >&2
    exit 1
    ;;
esac
