import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  { ignores: [".next/**", ".next-dev/**", "next-env.d.ts", "node_modules/**", "out/**", "build/**", ".open-next/**"] },
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      // React Compiler rules new in eslint-config-next 16. The current patterns are
      // deliberate (stored language read on mount, playback refs). Keep them visible
      // as warnings until they are refactored, so CI stays green.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
];

export default eslintConfig;
