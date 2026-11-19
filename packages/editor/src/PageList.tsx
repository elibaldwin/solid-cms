import { EmptyState, Skeleton } from "@cms/ui";
import { FileText } from "@cms/ui/icons";
import { For, Loading, createMemo } from "solid-js";
import { PageHeader } from "./AppShell";
import { useEnv } from "./env";
import { typeLabel } from "./labels";
import { PublicationBadge } from "./Status";

export function PageList() {
  const env = useEnv();
  const pages = createMemo(() => env.api.listPages());
  return (
    <div class="cms-page">
      <PageHeader title="Pages" description="Every page of the site. Open one to edit it on the canvas." />
      <div class="cms-table-wrap">
        <Loading
          fallback={
            <div class="cms-table-loading">
              <Skeleton lines={6} />
            </div>
          }
        >
          <table class="cms-table">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Path</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              <For
                each={pages()}
                fallback={
                  <tr>
                    <td colspan="4">
                      <EmptyState icon={FileText} title="No pages yet" description="Pages appear here once the site has some." />
                    </td>
                  </tr>
                }
              >
                {(page) => (
                  <tr>
                    <td>
                      <a class="cms-table-primary" {...env.router.link(`${env.basePath}/pages/${encodeURIComponent(page.id)}`)}>
                        {page.title || "Untitled"}
                      </a>
                    </td>
                    <td class="cms-mono cms-muted">{page.path}</td>
                    <td class="cms-muted">{typeLabel(env.config, page.type)}</td>
                    <td>
                      <PublicationBadge published={page.published} draft={page.draft} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Loading>
      </div>
    </div>
  );
}
