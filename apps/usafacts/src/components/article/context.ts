import { createContext, useContext } from "solid-js";

/** What an article's shell tells its blocks (SHELL-4): the page banner's theme, which a highlight quote takes. */
export interface Article {
  theme?: string;
}

export const ArticleContext = createContext<Article>({});
export const useArticle = () => useContext(ArticleContext);
