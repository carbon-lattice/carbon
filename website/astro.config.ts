import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// The landing page of Carbon, a static site on GitHub Pages at its own
// domain, served from the root. Pages deploys it from a workflow, so the
// domain is set in the settings of the repository, not in a CNAME file.
export default defineConfig({
  site: "https://carbon-lattice.dev",
  // Compressed HTML drops the spaces at line breaks before inline links.
  compressHTML: false,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
