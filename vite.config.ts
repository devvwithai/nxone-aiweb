import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "cross-origin"
    },
    proxy: {
      "/puter": {
        target: "https://js.puter.com/",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/puter/, ""),
        secure: false,
      },
    },
  },
});
