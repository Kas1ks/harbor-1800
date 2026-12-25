import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import { platform } from "node:os";

const port = Number(process.env.PORT || 3000);
const url = `http://127.0.0.1:${port}`;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", shell: platform() === "win32" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
}

function waitForPort() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tryOnce = () => {
      const socket = createConnection({ host: "127.0.0.1", port }, () => {
        socket.end();
        resolve();
      });
      socket.on("error", () => {
        socket.destroy();
        if (Date.now() - started > 60000) reject(new Error(`Сервер не открылся на ${url}`));
        else setTimeout(tryOnce, 400);
      });
    };
    tryOnce();
  });
}

function openBrowser() {
  if (process.env.HARBOR_NO_OPEN === "1") return;
  const command = platform() === "win32" ? "cmd" : platform() === "darwin" ? "open" : "xdg-open";
  const args = platform() === "win32" ? ["/c", "start", "", url] : [url];
  spawn(command, args, { stdio: "ignore", detached: true }).unref();
}

if (!existsSync("node_modules")) {
  console.log("Ставлю зависимости...");
  await run("npm", ["install"]);
}

console.log(`Локальный сервер: ${url}`);
console.log("Остановка: Ctrl+C");

const server = spawn("npm", ["run", "dev", "--", "--port", String(port), "--hostname", "127.0.0.1"], {
  stdio: "inherit",
  shell: platform() === "win32",
});

server.on("exit", (code) => process.exit(code ?? 0));

try {
  await waitForPort();
  openBrowser();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  server.kill();
  process.exit(1);
}
