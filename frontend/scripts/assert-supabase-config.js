import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const assetsDir = path.join(distDir, "assets");
const expectedHost = "womzcoctdczisvsldmqd.supabase.co";

if (!fs.existsSync(assetsDir)) {
  console.error(`Missing production assets at ${assetsDir}. Run the frontend build first.`);
  process.exit(1);
}

const jsFiles = fs
  .readdirSync(assetsDir)
  .filter((name) => name.endsWith(".js"))
  .map((name) => path.join(assetsDir, name));

const baked = jsFiles.some((file) => fs.readFileSync(file, "utf8").includes(expectedHost));

if (!baked) {
  console.error(
    `Store/web production bundle is missing Supabase host ${expectedHost}. ` +
      "The iOS app would boot to a blank screen because createClient throws before React mounts.",
  );
  process.exit(1);
}

console.log(`Production bundle includes Supabase host ${expectedHost}`);
