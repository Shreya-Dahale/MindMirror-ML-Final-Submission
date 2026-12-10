import { connectDatabase } from "./config/db.js";
import { getEnv } from "./config/env.js";
import { createApp } from "./app.js";

async function start() {
  const env = getEnv();
  const dbInfo = await connectDatabase();
  const { app } = createApp();

  app.listen(env.port, () => {
    console.log(
      `MindMirror API listening on http://localhost:${env.port} ` +
        `(storage=${dbInfo.mode}, auth=jwt-bcrypt)`
    );
  });
}

start().catch((err) => {
  console.error("Failed to start MindMirror API:", err);
  process.exit(1);
});
