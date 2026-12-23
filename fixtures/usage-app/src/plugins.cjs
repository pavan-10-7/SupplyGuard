// Known blind spots: both packages are really used at runtime, but neither
// call has a literal specifier that static analysis can read.
const pluginName = "kleur";
const color = require(pluginName);

const load = (name) => require(name);
const once = load("once");

module.exports = once(() => color.green("ready"));
