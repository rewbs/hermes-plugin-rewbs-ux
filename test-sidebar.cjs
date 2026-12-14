// Exercise the bundle with the host's actual SDK, registry, storage and sidebar.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const desktop = path.resolve(process.argv[2]);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-sidebar-"));
try {
  fs.symlinkSync(path.join(desktop, "node_modules"), path.join(root, "node_modules"), "dir");
  for (const name of ["sidebar.test.tsx", "plugin.js"]) {
    fs.copyFileSync(path.join(__dirname, name), path.join(root, name));
  }
  fs.writeFileSync(
    path.join(root, "vitest.config.mts"),
    `
    import host from ${JSON.stringify(path.join(desktop, "vite.config.ts"))}
    import {defineConfig} from 'vitest/config'
    export default defineConfig(env=>({
      ...host(env), root:import.meta.dirname,
      server:{fs:{allow:${JSON.stringify([path.resolve(desktop, "../.."), root])}}},
      test:{name:'ui',include:['sidebar.test.tsx'],environment:'jsdom',globals:true,
        setupFiles:[${JSON.stringify(path.join(desktop, "vitest.setup.ts"))}],
        testTimeout:60000,hookTimeout:60000,env:{NODE_ENV:'development'}}
    }))`,
  );
  const result = spawnSync(
    path.join(root, "node_modules/.bin/vitest"),
    ["run", "--maxWorkers", "1"],
    { cwd: root, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
