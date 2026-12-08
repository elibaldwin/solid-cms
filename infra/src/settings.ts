import * as pulumi from "@pulumi/pulumi";

export type Role = "shared" | "prod" | "nonprod" | "branch";

/** A stack's settings (INFRA-3): every name of a real account is one of these, set per stack and never committed. */
export interface Settings {
  role: Role;
  /** The Azure region. Still open: the prices in FINDINGS were read for East US 2. */
  location: string;
  /** A short lowercase name the resources' names start with. */
  prefix: string;
  /** The app in apps/ the image carries; also the registry's repository. */
  app: string;
  /** The image tag a deploy runs. The deploy sets it; a stack's first run takes "initial". */
  imageTag: string;
  /** shared: the "owner/name" of the GitHub repository whose workflows sign in. */
  githubRepository?: string;
  /** shared: the sites' origins, which may load built files and media from the Blob account. */
  origins?: string[];
  /** prod, nonprod and branch: the shared stack's name, as "organization/project/stack". */
  sharedStack?: string;
  /** branch: the nonprod stack's name. */
  nonprodStack?: string;
  /** branch: its name, as the branch script gives it. */
  branch?: string;
  /** prod: the Cloudflare zone and account the site is served through. */
  cloudflareZoneId?: string;
  cloudflareAccountId?: string;
  /** Plain environment variables an app needs of its own, as CMS_PUBLIC_ORIGIN. */
  env?: Record<string, string>;
}

export function readSettings(): Settings {
  const config = new pulumi.Config("cms");
  const role = config.require("role") as Role;
  if (!["shared", "prod", "nonprod", "branch"].includes(role)) throw new Error(`cms:role is "${role}"; set it to shared, prod, nonprod or branch.`);
  const optional = (key: string) => config.get(key);
  return {
    role,
    location: config.require("location"),
    prefix: config.require("prefix"),
    app: config.require("app"),
    imageTag: config.get("imageTag") ?? "initial",
    githubRepository: optional("githubRepository"),
    origins: config.getObject<string[]>("origins"),
    sharedStack: optional("sharedStack"),
    nonprodStack: optional("nonprodStack"),
    branch: optional("branch"),
    cloudflareZoneId: optional("cloudflareZoneId"),
    cloudflareAccountId: optional("cloudflareAccountId"),
    env: config.getObject<Record<string, string>>("env"),
  };
}

export function required<K extends keyof Settings>(settings: Settings, key: K): NonNullable<Settings[K]> {
  const value = settings[key];
  if (value === undefined || value === null || value === "") throw new Error(`Set cms:${String(key)} for the ${settings.role} stack.`);
  return value as NonNullable<Settings[K]>;
}
