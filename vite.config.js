import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, normalizePath } from "vite";
import serveSoftware from "./software/server.cjs";
import { copyFile } from "node:fs/promises";

const softwareServerDirectory = normalizePath(
  fileURLToPath(new URL("./software/", import.meta.url)),
);

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "static-staff-entry",
      async writeBundle(options) {
        const directory = options.dir || "dist";
        await copyFile(directory + "/software/software.html", directory + "/software/index.html");
      },
    },
    {
      name: "staff-software",
      // The staff software keeps the signed-in user in memory, so a live code
      // update must reload the whole page; a partial one shows a blank "Staff" user.
      hotUpdate({ file }) {
        if (this.environment.name !== "client" || !/\/(components\/software|features)\//.test(file)) return;
        this.environment.hot.send({ type: "full-reload" });
        return [];
      },
      configureServer(server) {
        server.middlewares.use((request, response, next) =>
          serveSoftware(request, response, next, {
            development: true,
            transformHtml: (html) =>
              server.transformIndexHtml(
                "/software/software.html",
                html,
                request.url,
              ),
          }),
        );
      },
      configurePreviewServer(server) {
        server.middlewares.use(serveSoftware);
      },
    },
  ],
  build: {
    rolldownOptions: {
      input: {
        website: fileURLToPath(new URL("./index.html", import.meta.url)),
        software: fileURLToPath(
          new URL("./software/software.html", import.meta.url),
        ),
      },
    },
  },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        softwareServerDirectory + "**",
        "**/data.json",
        "**/data.json.*",
      ],
    },
  },
});
