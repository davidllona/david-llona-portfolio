import fs from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const OUTSIDE = ["folio-2025-main", "Porfolio_3D_David_Llona", "assets-externos", "capturas", "dist"];

export default defineConfig({
 plugins: [react()],
 define: { __WOODY_PHOTO__: JSON.stringify(fs.existsSync(new URL("./public/img/woody.jpg", import.meta.url))) },
 optimizeDeps: { entries: ["index.html"], include: ["firebase/app", "firebase/firestore/lite"] },
 server: { watch: { ignored: OUTSIDE.map((folder) => `**/${folder}/**`) } },
});
