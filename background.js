(() => {
  const api = typeof browser !== "undefined" ? browser : chrome;
  const isBrowserApi = typeof browser !== "undefined";
  const ZOOM_STEP = 0.1;
  const MIN_ZOOM = 0.3;
  const MAX_ZOOM = 5;

  function runTabAction(method, tabId, extra) {
    if (isBrowserApi) {
      if (typeof extra === "undefined") return api.tabs[method](tabId);
      return api.tabs[method](tabId, extra);
    }

    return new Promise((resolve, reject) => {
      try {
        const done = () => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve();
        };
        if (typeof extra === "undefined") {
          api.tabs[method](tabId, done);
        } else {
          api.tabs[method](tabId, extra, done);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function createTab(url) {
    if (isBrowserApi) return api.tabs.create({ url });

    return new Promise((resolve, reject) => {
      try {
        api.tabs.create({ url }, () => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve();
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function getTabZoom(tabId) {
    if (isBrowserApi) return api.tabs.getZoom(tabId);

    return new Promise((resolve, reject) => {
      try {
        api.tabs.getZoom(tabId, (zoom) => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve(zoom);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function setTabZoom(tabId, zoomFactor) {
    if (isBrowserApi) return api.tabs.setZoom(tabId, zoomFactor);

    return new Promise((resolve, reject) => {
      try {
        api.tabs.setZoom(tabId, zoomFactor, () => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve();
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function getWindow(windowId) {
    if (isBrowserApi) return api.windows.get(windowId);

    return new Promise((resolve, reject) => {
      try {
        api.windows.get(windowId, (windowObj) => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve(windowObj);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function updateWindow(windowId, updateInfo) {
    if (isBrowserApi) return api.windows.update(windowId, updateInfo);

    return new Promise((resolve, reject) => {
      try {
        api.windows.update(windowId, updateInfo, (windowObj) => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve(windowObj);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  async function adjustTabZoom(tabId, delta) {
    const current = Number(await getTabZoom(tabId));
    // A tab already beyond our limits must not jump back the other way.
    const next =
      delta > 0
        ? Math.max(current, Math.min(MAX_ZOOM, current + delta))
        : Math.min(current, Math.max(MIN_ZOOM, current + delta));
    if (next !== current) await setTabZoom(tabId, next);
  }

  async function setWindowState(windowId, state) {
    if (!windowId) return;
    await updateWindow(windowId, { state });
  }

  /** Fallback for browsers without storage.session; lost if the script restarts. */
  const windowStatesBeforeFullscreen = new Map();

  async function rememberWindowState(windowId, state) {
    const key = `beforeFullscreen:${windowId}`;
    if (api.storage.session) await api.storage.session.set({ [key]: state });
    else windowStatesBeforeFullscreen.set(key, state);
  }

  async function takeRememberedWindowState(windowId) {
    const key = `beforeFullscreen:${windowId}`;
    if (api.storage.session) {
      const data = await api.storage.session.get(key);
      await api.storage.session.remove(key);
      return data[key];
    }
    const state = windowStatesBeforeFullscreen.get(key);
    windowStatesBeforeFullscreen.delete(key);
    return state;
  }

  async function toggleWindowFullscreen(windowId) {
    if (!windowId) return;
    const { state } = await getWindow(windowId);
    if (state !== "fullscreen") {
      await rememberWindowState(windowId, state);
      await updateWindow(windowId, { state: "fullscreen" });
      return;
    }
    const previous = await takeRememberedWindowState(windowId);
    await updateWindow(windowId, {
      state: previous === "maximized" ? "maximized" : "normal",
    });
  }

  function getRecentlyClosed(query) {
    if (!api.sessions || typeof api.sessions.getRecentlyClosed !== "function") {
      return Promise.resolve([]);
    }
    if (isBrowserApi) {
      return api.sessions.getRecentlyClosed(query).catch(() => []);
    }
    return new Promise((resolve) => {
      try {
        api.sessions.getRecentlyClosed(query, (sessions) => {
          const err = api.runtime && api.runtime.lastError;
          resolve(err ? [] : sessions || []);
        });
      } catch (_) {
        resolve([]);
      }
    });
  }

  function restoreClosedSession(sessionId) {
    if (!api.sessions || typeof api.sessions.restore !== "function") {
      return Promise.resolve();
    }
    if (isBrowserApi) {
      return api.sessions.restore(sessionId).catch(() => {});
    }
    return new Promise((resolve) => {
      try {
        api.sessions.restore(sessionId, () => resolve());
      } catch (_) {
        resolve();
      }
    });
  }

  async function reopenClosedTab() {
    const closed = await getRecentlyClosed({ maxResults: 1 });
    if (!closed.length) return;
    const entry = closed[0];
    const sessionId = entry.tab
      ? entry.tab.sessionId
      : entry.window
        ? entry.window.sessionId
        : null;
    if (sessionId == null) return;
    await restoreClosedSession(sessionId);
  }

  async function toggleWindowMaximized(windowId) {
    if (!windowId) return;
    const currentWindow = await getWindow(windowId);
    const nextState = currentWindow && currentWindow.state === "maximized" ? "normal" : "maximized";
    await updateWindow(windowId, { state: nextState });
  }

  async function performAction(action, senderTab) {
    const senderTabId = senderTab ? senderTab.id : null;
    const senderWindowId = senderTab ? senderTab.windowId : null;
    if (!senderTabId && action !== "newTab" && action !== "reopenClosedTab") return;

    try {
      switch (action) {
        case "reload":
          await runTabAction("reload", senderTabId);
          break;
        case "closeTab":
          await runTabAction("remove", senderTabId);
          break;
        case "reopenClosedTab":
          await reopenClosedTab();
          break;
        case "forward":
          await runTabAction("goForward", senderTabId);
          break;
        case "back":
          await runTabAction("goBack", senderTabId);
          break;
        case "newTab":
          await createTab("about:blank");
          break;
        case "zoomIn":
          await adjustTabZoom(senderTabId, ZOOM_STEP);
          break;
        case "zoomOut":
          await adjustTabZoom(senderTabId, -ZOOM_STEP);
          break;
        case "toggleMaximizeWindow":
          await toggleWindowMaximized(senderWindowId);
          break;
        case "maximizeWindow":
          await setWindowState(senderWindowId, "maximized");
          break;
        case "minimizeWindow":
          await setWindowState(senderWindowId, "minimized");
          break;
        case "toggleFullscreen":
          await toggleWindowFullscreen(senderWindowId);
          break;
        default:
          break;
      }
    } catch (_) {
      // Ignore errors from restricted pages or unavailable tab history.
    }
  }

  /** Without a frameId the message reaches every frame in the tab. */
  function broadcastTabMessageToAllFrames(tabId, message) {
    try {
      const p = api.tabs.sendMessage(tabId, message);
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {
      /* ignore */
    }
  }

  const actionApi = api.action || api.browserAction;

  /**
   * Mark the toolbar button for a tab whose site has gestures turned off.
   * Browsers drop per-tab values on navigation, so only that page needs to ask.
   */
  function showSiteDisabled(tabId, disabled) {
    const calls = [
      ["setBadgeBackgroundColor", { tabId, color: "#5a6d9c" }],
      ["setBadgeText", { tabId, text: disabled ? "off" : "" }],
      [
        "setTitle",
        {
          tabId,
          title: disabled
            ? "NaviGestures (off on this site)"
            : "NaviGestures",
        },
      ],
    ];
    for (const [method, details] of calls) {
      const p = actionApi[method](details);
      // The tab may already be gone.
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message) return;

    const tabFromSender =
      sender && sender.tab ? sender.tab.id : null;

    if (message.type === "navigestures-pointer-relay") {
      if (tabFromSender == null) return false;
      const relay = {};
      relay.kind = message.kind;
      relay.clientX = message.clientX;
      relay.clientY = message.clientY;
      relay.buttons = message.buttons;
      relay.button = message.button;
      relay.altKey = message.altKey;
      relay.shiftKey = message.shiftKey;
      relay.ctrlKey = message.ctrlKey;
      relay.metaKey = message.metaKey;
      relay.deltaX = message.deltaX;
      relay.deltaY = message.deltaY;
      relay.deltaMode = message.deltaMode;
      const payload = {
        type: "navigestures-handle-relay",
        relay,
      };
      let p = null;
      try {
        p = api.tabs.sendMessage(tabFromSender, payload, { frameId: 0 });
      } catch (_) {
        /* ignore */
      }
      if (p && typeof p.catch === "function") p.catch(() => {});
      return false;
    }

    if (message.type === "navigestures-broadcast-context-suppress") {
      if (tabFromSender == null) return false;
      broadcastTabMessageToAllFrames(tabFromSender, {
        type: "navigestures-remote-suppress-context",
      });
      return false;
    }

    if (message.type === "navigestures-broadcast-iframe-gesture") {
      if (tabFromSender == null) return false;
      broadcastTabMessageToAllFrames(tabFromSender, {
        type: "navigestures-iframe-gesture-active",
        active: !!message.active,
      });
      return false;
    }

    if (message.type === "navigestures-get-tab-zoom") {
      const tabId = sender && sender.tab && sender.tab.id;
      if (tabId == null) {
        sendResponse({ zoom: 1 });
        return false;
      }
      getTabZoom(tabId)
        .then((z) => sendResponse({ zoom: typeof z === "number" && z > 0 ? z : 1 }))
        .catch(() => sendResponse({ zoom: 1 }));
      return true;
    }
    if (message.type === "navigestures-get-top-url") {
      sendResponse({ url: (sender && sender.tab && sender.tab.url) || "" });
      return false;
    }
    if (message.type === "navigestures-site-disabled") {
      if (tabFromSender != null) {
        showSiteDisabled(tabFromSender, !!message.disabled);
      }
      return false;
    }
    if (message.type === "navigestures-perform-action") {
      performAction(message.action, sender && sender.tab ? sender.tab : null);
    }
  });

  if (api.tabs && api.tabs.onZoomChange) {
    api.tabs.onZoomChange.addListener((info) => {
      if (!info || info.tabId == null) return;
      const msg = { type: "navigestures-tab-zoom-changed", zoom: info.newZoomFactor };
      const p = api.tabs.sendMessage(info.tabId, msg);
      if (p && typeof p.catch === "function") p.catch(() => {});
    });
  }
})();
