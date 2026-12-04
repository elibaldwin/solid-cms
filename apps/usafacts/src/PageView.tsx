import type { JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import AnswerShell from "./pages/answer-page/AnswerShell";
import ArticleShell from "./pages/article-page/ArticleShell";
import BasicShell from "./pages/basic-page/BasicShell";
import GuideShell from "./pages/guide-page/GuideShell";
import ReportShell from "./pages/snapshot-guide-page/ReportShell";
import CategoryIndexShell from "./pages/topic-listing/CategoryIndexShell";
import SearchShell from "./pages/search/SearchShell";
import TagIndexShell from "./pages/tag-index-page/TagIndexShell";
import { PageVideoBanner } from "./pages/basic-page/PageVideoBanner";

/** A page's own fields around its blocks, by page type. The published page and the editor's preview both draw it. */
export default function PageView(props: { type: string; fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly { id: string; type: string }[]; children: JSX.Element }) {
  return (
    <Switch
      fallback={
        <article class="uf-container uf-page">
          <h1>{String(props.fields.title ?? props.fields.name ?? "")}</h1>
          {props.children}
        </article>
      }
    >
      <Match when={props.type === "answer-page" || props.type === "explanser-page"}>
        <AnswerShell fields={props.fields} queries={props.queries} blocks={props.blocks} explainer={props.type === "explanser-page"}>
          {props.children}
        </AnswerShell>
      </Match>
      <Match when={props.type === "article-page"}>
        <ArticleShell fields={props.fields} queries={props.queries}>
          {props.children}
        </ArticleShell>
      </Match>
      <Match when={props.type === "basic-page"}>
        <BasicShell fields={props.fields} blocks={props.blocks} banner={(fields) => <PageVideoBanner fields={fields} />}>
          {props.children}
        </BasicShell>
      </Match>
      <Match when={props.type === "guide-page"}>
        <GuideShell fields={props.fields} queries={props.queries} blocks={props.blocks}>
          {props.children}
        </GuideShell>
      </Match>
      <Match when={props.type === "snapshot-guide-page"}>
        <ReportShell fields={props.fields}>{props.children}</ReportShell>
      </Match>
      <Match when={props.type === "search"}>
        <SearchShell fields={props.fields} queries={props.queries} />
        {props.children}
      </Match>
      <Match when={props.type === "topic-listing"}>
        <CategoryIndexShell fields={props.fields} queries={props.queries} />
        {props.children}
      </Match>
      <Match when={props.type === "tag-index-page"}>
        <TagIndexShell fields={props.fields} queries={props.queries} />
        {props.children}
      </Match>
    </Switch>
  );
}
