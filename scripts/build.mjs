// Bundles src/main.js into dist/admin.js, the one self-contained script the
// host loads in its sandboxed frame. Same sources, same bytes: no minifier
// (the published script stays readable for whoever audits the package), no
// timestamp, and only paths relative to the repository in the output.
import { build } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const BANNER =
  '// Librarian - admin page. Built from src/ by scripts/build.mjs: edit the sources, not this file.\n"use strict";';

/**
 * @param {{write?: boolean}} [opts] write: false returns the bundle without touching dist/
 * @returns {Promise<string>} the bundle's text
 */
export async function bundle({ write = true } = {}) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["src/main.js"],
    outfile: "dist/admin.js",
    bundle: true,
    format: "iife",
    target: "es2019",
    charset: "utf8",
    legalComments: "none",
    banner: { js: BANNER },
    logLevel: "warning",
    write,
  });
  return write ? "" : result.outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await bundle();
