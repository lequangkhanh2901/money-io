import { plugin } from "bun";
import stylex from "@stylexjs/unplugin";

const compiler = stylex.raw({ dev: false, runtimeInjection: false }, { framework: "bun" });
const transform = compiler.transform;
if (typeof transform !== "function") throw new Error("StyleX compiler transform is unavailable");

plugin({
  name: "stylex-test-compiler",
  setup(build) {
    build.onLoad({ filter: /\/apps\/web\/src\/.*\.tsx?$/ }, async ({ path }) => {
      const source = await Bun.file(path).text();
      const result = source.includes("@stylexjs/stylex")
        ? await Reflect.apply(transform, compiler, [source, path])
        : undefined;
      return { contents: result?.code ?? source, loader: path.endsWith(".tsx") ? "tsx" : "ts" };
    });
  },
});
