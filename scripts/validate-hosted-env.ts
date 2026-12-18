import { configurationErrors } from "../lib/environment";
const errors = configurationErrors({ ...process.env, NODE_ENV: "production" });
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
}
