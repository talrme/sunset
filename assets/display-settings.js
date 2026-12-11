(() => {
  const dialog = document.getElementById("display-settings");
  const opener = document.getElementById("open-display-settings");
  const options = Array.from(dialog.querySelectorAll("[data-display]"));
  const storageKey = "sunset-display";
  const destination = (option) => location.protocol === "file:"
    ? new URL("index.html", option.href).href
    : option.href;

  if (document.body.hasAttribute("data-sunset-default")) {
    try {
      const saved = localStorage.getItem(storageKey);
      const option = options.find((choice) => choice.dataset.display === saved);
      if (option && !option.hasAttribute("aria-current")) {
        location.replace(destination(option));
        return;
      }
    } catch { /* The default display is available when browser storage is disabled. */ }
  }

  opener.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  for (const option of options) {
    option.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try {
        localStorage.setItem(storageKey, option.dataset.display);
      } catch { /* The selected design can still open directly. */ }

      if (option.hasAttribute("aria-current")) dialog.close();
      else location.assign(destination(option));
    });
  }
})();
