import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    // Ждём, пока файл допишется: иначе сервер может закешировать его пустым
    watch: { awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 30 } },
  },
});
