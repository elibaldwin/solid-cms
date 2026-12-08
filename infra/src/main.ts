import { run } from "./index";

// Pulumi's entry: it calls the default export and takes what it returns as the stack's outputs.
export default () => run();
