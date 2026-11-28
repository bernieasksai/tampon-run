import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../docs/", import.meta.url));
const output = resolve(process.argv[2] || "dist");
const outside = relative(source, output);
if (!outside || (!outside.startsWith(".." + sep) && outside !== "..")) {
  throw new Error("Choose a build directory outside docs.");
}

// All imports, images and fonts in one release share the same immutable base URL.
const files = new Map();
const digest = createHash("sha256");
for (const name of (await readdir(source, { recursive: true })).sort()) {
  const path = join(source, name);
  if (!(await stat(path)).isFile()) continue;
  const bytes = await readFile(path);
  files.set(name, bytes);
  digest.update(name.split(sep).join("/") + "\0");
  digest.update(createHash("sha256").update(bytes).digest());
}
const release = "releases/" + digest.digest("hex").slice(0, 16) + "/";
for (const [name, bytes] of files) {
  const path = join(output, release, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}
const html = files.get("index.html").toString("utf8");
await writeFile(join(output, "index.html"), html.replace("<head>", '<head>\n<base href="./' + release + '">'));
await writeFile(join(output, ".nojekyll"), "");
console.log(release);
