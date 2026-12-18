// Independent of the renderer module graph, which can fail before its own timeout.
setTimeout(() => {
  if (!document.body.classList.contains("starting")) return;
  document.body.classList.remove("starting");
  document.getElementById("startup-warning").hidden = false;
}, 8000);
