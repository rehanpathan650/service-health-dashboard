// Runs before `npm run dev` so a fresh clone needs only that one command.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync("node_modules/next")) {
  console.log("First run: installing dependencies...");
  execSync("npm install --no-audit --no-fund", { stdio: "inherit" });
}
