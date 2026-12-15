const globals = Object.fromEntries(
  "require module __dirname URL AbortController AbortSignal Buffer console setTimeout clearTimeout setInterval process performance fetch URLSearchParams window document Option Intl self Blob postMessage structuredClone localStorage Worker location confirm clearTimeout"
    .split(" ")
    .map((k) => [k, "readonly"]),
);
export default [
  {
    files: ["**/*.{mjs,js,cjs}"],
    languageOptions: { globals },
    rules: { "no-undef": "error" },
  },
];
