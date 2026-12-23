const ms = require("ms");
const { merge } = require("lodash");

// require("semver") is only mentioned in this comment.
const note = 'import semver from "semver"';

exports.formatDuration = (value) => merge({ text: ms(value) }, { note }).text;
