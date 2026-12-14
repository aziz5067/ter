// npm run reset - throws away all data and recreates the demo accounts and roles.
import * as db from "./db.js";
import { seed } from "./seed.js";
db.load();
db.wipe();
await seed();
console.log("Data reset. Demo accounts are back (see README).");
