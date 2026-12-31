#!/usr/bin/env node
/**
 * Despliegue directo de dist/ por FTPS explícito hacia hosting cPanel.
 * Lee las credenciales desde .env.deploy (ignorado por Git) o variables de entorno.
 * Nunca toca carpetas del sistema como .well-known, cgi-bin ni .ftpquota.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import * as ftp from "basic-ftp";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const ENV_FILE = path.join(ROOT, ".env.deploy");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function collectFiles(baseDir, currentDir = baseDir) {
  const results = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(baseDir, fullPath));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, fullPath).split(path.sep).join("/");
      results.push({ fullPath, rel });
    }
  }
  return results;
}

loadEnvFile(ENV_FILE);

const host = process.env.DEPLOY_HOST?.trim();
const port = Number(process.env.DEPLOY_PORT || "21");
const user = process.env.DEPLOY_USER?.trim();
const password = process.env.DEPLOY_PASS;
const secureMode = (process.env.DEPLOY_SECURE || "explicit").toLowerCase();
const allowSelfSigned = (process.env.DEPLOY_ALLOW_SELF_SIGNED || "false").toLowerCase() === "true";
const remoteDir = (process.env.DEPLOY_REMOTE_DIR || "/").replace(/\/+$/, "") || "/";

if (!host || !user || !password) {
  console.error(
    "Faltan credenciales en .env.deploy (DEPLOY_HOST, DEPLOY_USER, DEPLOY_PASS). Revisa .env.deploy.example.",
  );
  process.exit(1);
}

if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
  console.error("No se encontró dist/index.html. Ejecuta primero `npm run build`.");
  process.exit(1);
}

const files = collectFiles(DIST_DIR);
const client = new ftp.Client(30_000);
client.ftp.verbose = false;

try {
  console.log(`Conectando a ${host}:${port} (FTPS=${secureMode})...`);
  await client.access({
    host,
    port,
    user,
    password,
    secure: secureMode === "false" ? false : secureMode === "implicit" ? "implicit" : true,
    secureOptions: allowSelfSigned ? { rejectUnauthorized: false } : undefined,
  });

  await client.ensureDir(remoteDir);
  await client.cd(remoteDir);

  // Limpiar solo la carpeta assets/ remota para no acumular bundles antiguos con hash
  const rootEntries = await client.list();
  if (rootEntries.some((item) => item.isDirectory && item.name === "assets")) {
    console.log("Limpiando carpeta remota assets/ (bundles antiguos)...");
    await client.cd(remoteDir === "/" ? "/assets" : `${remoteDir}/assets`);
    await client.clearWorkingDir();
    await client.cd(remoteDir);
  }

  // Crear subdirectorios necesarios (assets, images, etc.)
  const dirs = new Set(
    files
      .map((f) => path.posix.dirname(f.rel))
      .filter((d) => d && d !== "."),
  );
  for (const dir of dirs) {
    const targetDir = remoteDir === "/" ? `/${dir}` : `${remoteDir}/${dir}`;
    await client.ensureDir(targetDir);
    await client.cd(remoteDir);
  }

  // Subir todos los archivos de dist/ (incluyendo .htaccess)
  console.log(`Subiendo ${files.length} archivos desde dist/ hacia ${remoteDir}...`);
  for (const file of files) {
    const remotePath = remoteDir === "/" ? `/${file.rel}` : `${remoteDir}/${file.rel}`;
    await client.uploadFrom(file.fullPath, remotePath);
  }

  await client.cd(remoteDir);
  const finalList = await client.list();
  console.log("Despliegue completado. Contenido actual en raíz remota:");
  for (const item of finalList) {
    const kind = item.isDirectory ? "[DIR]" : `${item.size} B`;
    console.log(`  - ${item.name} (${kind})`);
  }
} catch (err) {
  console.error("Error durante el despliegue FTPS:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  client.close();
}
