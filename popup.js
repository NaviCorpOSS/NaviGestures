(() => {
  const api = typeof browser !== "undefined" ? browser : chrome;
  const isBrowserApi = typeof browser !== "undefined";
  const common = globalThis.NaviGesturesCommon;

  const siteRow = document.getElementById("siteRow");
  const siteNameEl = document.getElementById("siteName");
  const siteToggle = document.getElementById("siteToggle");
  const statusEl = document.getElementById("status");
  const openSettingsBtn = document.getElementById("openSettings");

  let site = null;

  /** Call a WebExtension method as a promise in both browsers; rejects on error. */
  function call(target, method, ...args) {
    if (isBrowserApi) return target[method](...args);
    return new Promise((resolve, reject) => {
      target[method](...args, (value) => {
        const err = api.runtime.lastError;
        if (err) reject(new Error(err.message));
        else resolve(value);
      });
    });
  }

  function setStatus(text, isError = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle("err", isError);
  }

  // Read failures must reject: treating one as an empty list would erase every
  // remembered site on the next write.
  async function readDisabledSites() {
    const data = await call(
      api.storage.local,
      "get",
      common.DISABLED_SITES_KEY,
    );
    return common.sanitizeDisabledSites(data[common.DISABLED_SITES_KEY]);
  }

  function render(disabled) {
    siteToggle.checked = !disabled;
    setStatus(disabled ? "Off here until you turn it back on." : "");
  }

  async function onToggle() {
    const disabled = !siteToggle.checked;
    try {
      const sites = common.withSiteDisabled(
        await readDisabledSites(),
        site,
        disabled,
      );
      await call(api.storage.local, "set", {
        [common.DISABLED_SITES_KEY]: sites,
      });
      render(disabled);
    } catch (_) {
      siteToggle.checked = disabled;
      setStatus("Could not save this change.", true);
    }
  }

  async function init() {
    try {
      const [tab] = await call(api.tabs, "query", {
        active: true,
        currentWindow: true,
      });
      site = common.siteKeyFromUrl(tab && tab.url);
      if (!site) {
        setStatus("Gestures can't run on this page.");
        return;
      }
      siteNameEl.textContent = common.siteLabel(site);
      render((await readDisabledSites()).includes(site));
      siteRow.classList.remove("unavailable");
      siteToggle.disabled = false;
      siteToggle.addEventListener("change", onToggle);
    } catch (_) {
      setStatus("Could not read the settings for this site.", true);
    }
  }

  openSettingsBtn.addEventListener("click", async () => {
    try {
      await call(api.runtime, "openOptionsPage");
      window.close();
    } catch (_) {
      setStatus("Could not open settings.", true);
    }
  });

  void init();
})();
