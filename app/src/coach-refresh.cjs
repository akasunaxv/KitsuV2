// Reopen the last working Coach if switching the running process fails.
async function switchEngine(files, previous, launch) {
  try {
    return { child: await launch(files), files, restored: false };
  } catch (error) {
    if (!previous || previous === files) throw error;
    return { child: await launch(previous), files: previous, restored: true };
  }
}

// A first installation can have a working server but no collection yet.
async function pollCollection({file, stamp, fs, send}) {
  const stat = await fs.stat(file);
  const next = stat.mtimeMs + ":" + stat.size;
  if (next === stamp) return stamp;
  const save = JSON.parse(await fs.readFile(file,"utf8"));
  if (!save?.owned || !save?.lv || Array.isArray(save.owned) || Array.isArray(save.lv) ||
      !Object.keys(save.owned).length) return stamp;
  send("collection", save);
  return next;
}
module.exports = {switchEngine,pollCollection};
