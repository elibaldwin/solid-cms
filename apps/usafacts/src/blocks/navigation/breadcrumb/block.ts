import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const breadcrumb = component(deferred(() => import("./Breadcrumb")), {
  name: "Breadcrumb",
  mode: "static",
  group: "Navigation",
  props: {
    currentPage: f.text({
      label: "Current page's title",
      help: "The title for the current (last) item in the breadcrumb. This can be different from the page title. If it is hidden it will still be used for SEO purposes.",
      required: true,
    }),
    hideHomePage: f.boolean({ help: "Whether to include the home page in the breadcrumb", default: true }),
    hideCurrentPage: f.boolean({ help: "Whether to include the current page in the breadcrumb.", default: true }),
    separatorType: f.select(["dot", "line"], { initial: "dot", placeholder: "line" }),
    breadcrumbPages: f.array(f.object({ title: f.text({ required: true }), url: f.text({ required: true }) }), {
      label: "Breadcrumb pages",
      help: "List of pages to show in the breadcrumb",
    }),
  },
});
