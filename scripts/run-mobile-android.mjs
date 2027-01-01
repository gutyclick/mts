import { existsSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const mobileDirectory = fileURLToPath(
  new URL("../apps/mobile/", import.meta.url),
);
const env = { ...process.env };
if (process.platform === "win32") {
  const javaHome = [
    env.JAVA_HOME,
    join(
      env.ProgramFiles || "C:\\Program Files",
      "Android",
      "Android Studio",
      "jbr",
    ),
  ].find((path) => path && existsSync(join(path, "bin", "java.exe")));
  const sdkHome = [
    env.ANDROID_HOME,
    env.ANDROID_SDK_ROOT,
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Android", "Sdk"),
    env.USERPROFILE &&
      join(env.USERPROFILE, "AppData", "Local", "Android", "Sdk"),
  ].find((path) => path && existsSync(join(path, "platform-tools", "adb.exe")));
  if (!javaHome || !sdkHome) {
    console.error(
      !javaHome
        ? "No se encontró Java. Instala Android Studio o configura JAVA_HOME."
        : "No se encontró el SDK. Revisa Android Studio > SDK Manager y configura ANDROID_HOME con la ubicación del SDK.",
    );
    process.exit(1);
  }
  env.JAVA_HOME = javaHome;
  env.ANDROID_HOME = sdkHome;
  // Keep the deprecated variable consistent if another tool already set it.
  if (env.ANDROID_SDK_ROOT) env.ANDROID_SDK_ROOT = sdkHome;
  const pathKey =
    Object.keys(env).find((key) => key.toLowerCase() === "path") || "Path";
  env[pathKey] = [
    join(javaHome, "bin"),
    join(sdkHome, "platform-tools"),
    join(sdkHome, "emulator"),
    env[pathKey],
  ]
    .filter(Boolean)
    .join(delimiter);
  console.log(`Java: ${javaHome}`);
  console.log(`Android SDK: ${sdkHome}`);
}

if (process.argv.includes("--check")) {
  console.log(
    "Configuración de arranque verificada. No se ha iniciado la compilación.",
  );
} else {
  const require = createRequire(
    new URL("../apps/mobile/package.json", import.meta.url),
  );
  const cli = join(dirname(require.resolve("expo/package.json")), "bin", "cli");
  const child = spawn(
    process.execPath,
    [cli, "run:android", ...process.argv.slice(2)],
    {
      cwd: mobileDirectory,
      env,
      stdio: "inherit",
    },
  );
  child.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    process.exitCode = code ?? 1;
  });
}
