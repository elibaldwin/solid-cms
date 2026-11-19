// The JSX-free part of this package. Tools that load cms.config.ts outside a Solid build (the cms CLI)
// resolve "@cms/solid" to this file, so the config can register components without compiling any JSX.
export { component, deferred, type AnyComponent, type BlockProps, type SlotContent, type SolidComponentDef } from "./component";
