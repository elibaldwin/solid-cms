import type { TestInfo } from "@playwright/test";

/**
 * What a test adds to the addresses and names of what it makes, so a retry or a repeat doesn't meet what another run
 * of it left: nothing on the first run, `-retry<n>` and `-repeat<n>` after.
 */
export const attempt = (info: Pick<TestInfo, "retry" | "repeatEachIndex">) => `${info.retry === 0 ? "" : `-retry${info.retry}`}${info.repeatEachIndex === 0 ? "" : `-repeat${info.repeatEachIndex}`}`;
