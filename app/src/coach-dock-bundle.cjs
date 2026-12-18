// Bundle the read-only browser dock into the existing Tampermonkey asset.
function bundleCoachDock(legacy, dock, version) {
  const start = legacy.indexOf('  // Diagnostic dans le bac à sable :');
  const end = legacy.indexOf('  // Fin du relais KitsuV2.', start);
  if (start < 0 || end < 0 || !dock.startsWith('function mountBrowserDock(')) {
    throw Error('Point de montage du panneau Tampermonkey introuvable');
  }
  const launcher = `
${dock}
  const runDock = () => mountBrowserDock({version:${JSON.stringify(version)},port:47124,gmRequest:GM_xmlhttpRequest,gmGet:GM_getValue,gmSet:GM_setValue,gmMenu:GM_registerMenuCommand});
  if(document.body)runDock();
  else document.addEventListener('DOMContentLoaded',runDock,{once:true});
`;
  return (legacy.slice(0,start)+launcher+legacy.slice(end))
    .replace('// @grant        GM_xmlhttpRequest', '// @grant        GM_xmlhttpRequest\n// @grant        GM_getValue\n// @grant        GM_setValue\n// @grant        GM_registerMenuCommand');
}
module.exports={bundleCoachDock};
