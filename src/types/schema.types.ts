export type SchemaFramework = "joi" | "zod" | "yup";

export interface SchemaProperty {
  name: string;
  type: string;
  required: boolean;
  default?: string | number | boolean | null;
  enumValues?: Array<string | number | boolean | null>;
  constraints?: string[];
  formats?: string[];
}

export interface SchemaDefinition {
  name: string;
  framework: SchemaFramework;
  properties: SchemaProperty[];
  filePath: string;
}

export interface SchemaExtractionResult {
  framework: SchemaFramework;
  schemas: SchemaDefinition[];
  filePath: string;
}
