import { z } from "zod";

// Runs in the browser before the app's code. zod builds fast validators with
// new Function() unless told not to, testing first whether that's allowed;
// our Content-Security-Policy (next.config.ts) forbids it, so the test fails
// harmlessly but prints a CSP error in every visitor's console. jitless skips
// the test and uses zod's ordinary validators, which our small forms don't
// notice. It must be set before any schema is built, which is why it's here.
z.config({ jitless: true });
