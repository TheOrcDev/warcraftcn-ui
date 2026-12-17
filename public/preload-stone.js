// Async so the active tile can start while render-blocking CSS is still loading.
(() => {
  const tiles = JSON.parse(document.currentScript.dataset.tiles);
  let race = "human";
  try {
    race = localStorage.getItem("wc-race") || race;
  } catch {
    // Match the server-rendered Human kit when storage is disabled.
  }
  if (race === "orc") return;
  const density = devicePixelRatio > 1 ? 2 : 1;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = tiles[race + density] || tiles["human" + density];
  link.fetchPriority = "high";
  document.head.append(link);
})();
