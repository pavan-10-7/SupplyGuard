const createDebug = require("debug");
const ms = require("ms");

createDebug("app")(ms("1s"));
