import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 忽略脚本文件（开发/调试用）
    "scripts/**/*.js",
    "test-*.js",
  ]),
  // 自定义规则
  {
    rules: {
      // 允许使用 any 类型（逐步迁移）
      "@typescript-eslint/no-explicit-any": "warn",
      // 允许未使用的变量（以下划线开头的除外）
      "@typescript-eslint/no-unused-vars": ["warn", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
      }],
      // JSX 中的引号，降级为警告（使用中文引号「」替代）
      "react/no-unescaped-entities": "warn",
      // React Hooks 纯净性检查，降级为警告
      "react-hooks/purity": "warn",
      // Effect 中同步调用 setState，降级为警告（需要重构）
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // lib 目录特殊规则
  {
    files: ["lib/**/*.ts"],
    rules: {
      // 允许动态 require（用于 PDF 解析等）
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
