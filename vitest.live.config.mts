import { mergeConfig } from "vitest/config";
import base from "./vitest.config.mts";

const config = mergeConfig(base, {});
config.test = { ...config.test, include: ["tests/**/*.live.ts"], testTimeout: 20_000 };
export default config;
