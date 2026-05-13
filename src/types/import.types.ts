export interface ImportReference {
  source: string;
  imported: string | null;
  kind: "default" | "named" | "namespace" | "require";
}
