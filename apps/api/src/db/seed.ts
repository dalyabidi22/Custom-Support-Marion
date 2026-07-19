import { seedConstructionLogistics } from "./seed-construction.js";
import { client } from "./client.js";

seedConstructionLogistics()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.end();
  });
