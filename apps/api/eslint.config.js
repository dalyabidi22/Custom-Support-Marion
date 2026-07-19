import base from "@repo/config/eslint.config.js";

export default [...base, { ignores: ["dist/**"] }];
