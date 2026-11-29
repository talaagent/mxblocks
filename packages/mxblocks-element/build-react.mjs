import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("./", import.meta.url));
await build({
  absWorkingDir: packageRoot,
  entryPoints: ["src/standalone.tsx"],
  outfile: "dist/react.js",
  bundle: true,
  format: "esm",
  target: "es2022",
  sourcemap: true,
  jsxFactory: "React.createElement",
  jsxFragment: "React.Fragment",
  external: ["react"],
  loader: { ".css": "text" },
  plugins: [{
    name: "consumer-react",
    setup(builder) {
      builder.onResolve({ filter: /(?:^|\/)react(?:\.ts)?$/ }, (args) => {
        if (args.path === "react") return;
        return { path: `${packageRoot}src/react-standalone.ts` };
      });
    },
  }],
});
