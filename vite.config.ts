import { defineConfig } from "vite";
import { renderCells, renderContact } from "./scripts/page.ts";
import { dog, pot } from "./scripts/art.ts";

export default defineConfig({
  server: { port: 5178 },
  build: { target: "es2022", assetsInlineLimit: 0 },
  plugins: [
    {
      name: "page-content",
      transformIndexHtml: {
        order: "pre",
        handler: (html) =>
          html.replace("<!--cells-->", renderCells).replace("<!--contact-->", renderContact).replace("<!--dog-->", dog).replace("<!--pot-->", pot),
      },
    },
  ],
});
