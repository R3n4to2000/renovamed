import nextConfig from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: [".next/**", "node_modules/**", "graphify-out/**", ".graphify-archive/**"],
  },
];

export default eslintConfig;
