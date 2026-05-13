import { SourceLocation } from "./source.types.js";
import { ImportReference } from "./import.types.js";

export type Endpoint = {
  method: string;

  path: string;

  sourceFile: string;
  middlewares: string[];
  validationSchemas?: string[];
  controller?: string;
  sourceLocation?: SourceLocation;
};

export type Mount = {
  prefix: string;

  variableName: string;

  type: "app" | "router";
};

export type FileAnalysis = {
  file: string;

  imports: Record<string, string>;
  importRefs: Record<string, ImportReference>;

  mounts: Mount[];

  endpoints: Endpoint[];
};
