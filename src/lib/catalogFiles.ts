import { writeFile } from "node:fs/promises";
import path from "node:path";

export async function writeLocalCatalogFile(relativePath: string, payload: unknown) {
  if (process.env.RENDER || process.env.NODE_ENV === "production") return;
  const file = path.join(process.cwd(), relativePath);
  await writeFile(file, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}
