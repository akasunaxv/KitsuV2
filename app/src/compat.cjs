const semver = require("semver");
function compatibility({
  appVersion,
  scriptVersion,
  appAcceptsScript,
  scriptAcceptsApp,
}) {
  if (
    !semver.valid(appVersion) ||
    !semver.valid(scriptVersion) ||
    !semver.validRange(appAcceptsScript) ||
    !semver.validRange(scriptAcceptsApp)
  )
    return "invalid";
  if (
    semver.satisfies(appVersion, scriptAcceptsApp) &&
    semver.satisfies(scriptVersion, appAcceptsScript)
  )
    return "compatible";
  if (semver.lt(appVersion, scriptVersion)) return "update-app";
  if (semver.lt(scriptVersion, appVersion)) return "update-script";
  return "incompatible";
}
module.exports = { compatibility };
