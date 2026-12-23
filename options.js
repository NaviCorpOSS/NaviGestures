(() => {
  const api = typeof browser !== "undefined" ? browser : chrome;
  const isBrowserApi = typeof browser !== "undefined";
  const common = globalThis.NaviGesturesCommon;

  const form = document.getElementById("settingsForm");
  const gestureRows = document.getElementById("gestureRows");
  const minSegmentPxInput = document.getElementById("minSegmentPx");
  const pipeWidthInput = document.getElementById("pipeWidth");
  const inaccuracyDegreesInput = document.getElementById("inaccuracyDegrees");
  const trailColorPickerInput = document.getElementById("trailColorPicker");
  const trailColorHexInput = document.getElementById("trailColorHex");
  const trailOpacityInput = document.getElementById("trailOpacity");
  const trailOpacityValueEl = document.getElementById("trailOpacityValue");
  const trailWidthInput = document.getElementById("trailWidth");
  const trailBorderColorPickerInput = document.getElementById(
    "trailBorderColorPicker",
  );
  const trailBorderColorHexInput = document.getElementById(
    "trailBorderColorHex",
  );
  const trailBorderOpacityInput = document.getElementById("trailBorderOpacity");
  const trailBorderOpacityValueEl = document.getElementById(
    "trailBorderOpacityValue",
  );
  const trailBorderWidthInput = document.getElementById("trailBorderWidth");
  const hintBackgroundPickerInput = document.getElementById(
    "hintBackgroundPicker",
  );
  const hintBackgroundHexInput = document.getElementById("hintBackgroundHex");
  const hintBackgroundOpacityInput = document.getElementById(
    "hintBackgroundOpacity",
  );
  const hintBackgroundOpacityValueEl = document.getElementById(
    "hintBackgroundOpacityValue",
  );
  const hintBorderPickerInput = document.getElementById("hintBorderPicker");
  const hintBorderHexInput = document.getElementById("hintBorderHex");
  const hintBorderOpacityInput = document.getElementById("hintBorderOpacity");
  const hintBorderOpacityValueEl = document.getElementById(
    "hintBorderOpacityValue",
  );
  const hintBorderMatchedPickerInput = document.getElementById(
    "hintBorderMatchedPicker",
  );
  const hintBorderMatchedHexInput = document.getElementById(
    "hintBorderMatchedHex",
  );
  const hintBorderMatchedOpacityInput = document.getElementById(
    "hintBorderMatchedOpacity",
  );
  const hintBorderMatchedOpacityValueEl = document.getElementById(
    "hintBorderMatchedOpacityValue",
  );
  const triggerMouseButtonInput = document.getElementById("triggerMouseButton");
  const triggerModifierInput = document.getElementById("triggerModifier");
  const rockerMiddleLeftActionInput = document.getElementById(
    "rockerMiddleLeftAction",
  );
  const rockerMiddleRightActionInput = document.getElementById(
    "rockerMiddleRightAction",
  );
  const rockerWheelTiltInput = document.getElementById("rockerWheelTilt");
  const rockerLrLeftActionInput = document.getElementById("rockerLrLeftAction");
  const rockerLrRightActionInput = document.getElementById("rockerLrRightAction");
  const trainingModeInput = document.getElementById("trainingMode");
  const showDebugLogWindowInput = document.getElementById("showDebugLogWindow");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");
  const teachModal = document.getElementById("teachModal");
  const teachCanvas = document.getElementById("teachCanvas");
  const teachPreview = document.getElementById("teachPreview");
  const teachSave = document.getElementById("teachSave");
  const teachCancel = document.getElementById("teachCancel");
  const teachRestoreDefault = document.getElementById("teachRestoreDefault");
  const teachModalTitle = document.getElementById("teachModalTitle");
  const teachCtx = teachCanvas.getContext("2d");
  const disabledSitesCard = document.getElementById("disabledSitesCard");
  const disabledSitesList = document.getElementById("disabledSites");

  const PREVIEW_DISPLAY_PX = 264;
  const TARGET_LINE_PX = 2.1;
  const TARGET_CIRCLE_R_PX = 9;
  const TARGET_CIRCLE_STROKE_PX = 2.1;
  const TARGET_ARROW_LEN_PX = 18;
  const TARGET_ARROW_HALF_PX = 7;
  const TARGET_ARROW_EDGE_PX = 1.25;

  let teachRecording = false;
  let teachPoints = [];
  let teachCurrentAction = null;
  let teachLastStroke = { template: null };
  /** Settings as last loaded or written; the form is inert until they load. */
  let settings = null;
  /** Edits by setting name that are not written yet. */
  let unsavedEdits = {};
  /** Text or number input holding typed text that is not committed yet. */
  let draftInput = null;
  let settingsWriteCount = 0;
  let autoSaveTimer = null;
  const AUTO_SAVE_MS = 400;
  let statusTimer = null;
  const STATUS_MS = 4000;
  let shownDisabledSites = [];
  let siteUpdates = Promise.resolve();
  /** Sizes and pointer step for test-drawing a gesture against the others. */
  const CONFLICT_TEST_SCALES = [1, 2, 3];
  const CONFLICT_TEST_STEP_PX = 6;

  /** Color inputs; every other control's id is the name of its setting. */
  const COLOR_INPUT_SETTINGS = {
    trailColorPicker: "trailColor",
    trailColorHex: "trailColor",
    trailBorderColorPicker: "trailBorderColor",
    trailBorderColorHex: "trailBorderColor",
    hintBackgroundPicker: "hintBackgroundColor",
    hintBackgroundHex: "hintBackgroundColor",
    hintBorderPicker: "hintBorderColor",
    hintBorderHex: "hintBorderColor",
    hintBorderMatchedPicker: "hintBorderMatchedColor",
    hintBorderMatchedHex: "hintBorderMatchedColor",
  };

  /** Rejects on failure: saving after a failed read would erase what is stored. */
  function storageGet(key) {
    if (isBrowserApi) {
      return api.storage.local.get(key);
    }

    return new Promise((resolve, reject) => {
      try {
        api.storage.local.get(key, (value) => {
          const err = api.runtime && api.runtime.lastError;
          if (err) {
            reject(new Error(err.message));
            return;
          }
          resolve(value || {});
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function storageSet(value) {
    if (isBrowserApi) {
      return api.storage.local.set(value);
    }

    return new Promise((resolve, reject) => {
      try {
        api.storage.local.set(value, () => {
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

  function setStatus(text, isError = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle("err", !!isError);
    clearTimeout(statusTimer);
    if (text && !isError) {
      statusTimer = setTimeout(() => setStatus(""), STATUS_MS);
    }
  }

  /** The control in use keeps its content; it catches up when it loses focus. */
  function setField(input, value) {
    if (
      input === document.activeElement &&
      (input === draftInput || document.hasFocus())
    ) {
      return;
    }
    if (input.type === "checkbox") input.checked = !!value;
    else input.value = String(value);
  }

  function formatOpacityPercent(opacity) {
    return `${opacity}%`;
  }

  function syncColorWithOpacityInputs(
    pickerInput,
    hexInput,
    opacityInput,
    opacityValueEl,
    rawColor,
    rawOpacity,
    fallbackColor,
    fallbackOpacity,
  ) {
    const color = common.normalizeHexColor(rawColor, fallbackColor);
    const opacity = common.normalizeOpacityPercent(
      rawOpacity,
      fallbackOpacity,
    );
    setField(pickerInput, color);
    setField(hexInput, color);
    setField(opacityInput, opacity);
    if (opacityValueEl) {
      opacityValueEl.textContent = formatOpacityPercent(opacity);
    }
  }

  function bindColorWithOpacityInputs(
    pickerInput,
    hexInput,
    opacityInput,
    opacityValueEl,
    fallbackColor,
    fallbackOpacity,
  ) {
    pickerInput.addEventListener("input", () => {
      syncColorWithOpacityInputs(
        pickerInput,
        hexInput,
        opacityInput,
        opacityValueEl,
        pickerInput.value,
        opacityInput.value,
        fallbackColor,
        fallbackOpacity,
      );
    });

    hexInput.addEventListener("input", () => {
      const normalized = common.normalizeHexColor(
        hexInput.value,
        fallbackColor,
      );
      if (normalized !== hexInput.value.toLowerCase()) return;
      pickerInput.value = normalized;
    });

    opacityInput.addEventListener("input", () => {
      const opacity = common.normalizeOpacityPercent(
        opacityInput.value,
        fallbackOpacity,
      );
      opacityInput.value = String(opacity);
      if (opacityValueEl) {
        opacityValueEl.textContent = formatOpacityPercent(opacity);
      }
    });
  }

  function clearTeachCanvas() {
    const w = teachCanvas.width;
    const h = teachCanvas.height;
    teachCtx.clearRect(0, 0, w, h);
    teachCtx.strokeStyle = "#31d0ff";
    teachCtx.lineWidth = 2;
    teachCtx.lineCap = "round";
    teachCtx.lineJoin = "round";
  }

  function clientToCanvas(clientX, clientY) {
    const r = teachCanvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * teachCanvas.width;
    const y = ((clientY - r.top) / r.height) * teachCanvas.height;
    return { x, y };
  }

  function redrawTeachStroke() {
    clearTeachCanvas();
    if (teachPoints.length < 2) return;
    teachCtx.beginPath();
    const p0 = clientToCanvas(teachPoints[0].x, teachPoints[0].y);
    teachCtx.moveTo(p0.x, p0.y);
    for (let i = 1; i < teachPoints.length; i += 1) {
      const p = clientToCanvas(teachPoints[i].x, teachPoints[i].y);
      teachCtx.lineTo(p.x, p.y);
    }
    teachCtx.stroke();
  }

  function closeTeachModal() {
    teachModal.close();
  }

  function parseViewBoxSize(viewBoxStr) {
    const p = String(viewBoxStr || "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (p.length < 4 || p.some((x) => !Number.isFinite(x))) {
      return { vbW: 24, vbH: 24 };
    }
    return { vbW: p[2], vbH: p[3] };
  }

  function pxThicknessToUserUnits(px, displayPx, vbW, vbH) {
    const pxPerU = Math.min(displayPx / vbW, displayPx / vbH);
    return px / pxPerU;
  }

  function appendGestureArrowHead(
    ns,
    svg,
    x1,
    y1,
    x2,
    y2,
    arrowLenU,
    halfU,
    edgeU,
  ) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dlen = Math.hypot(dx, dy);
    if (dlen < 1e-6) return;
    const ux = dx / dlen;
    const uy = dy / dlen;
    const px = -uy;
    const py = ux;
    const tipX = x2;
    const tipY = y2;
    const bx = x2 - ux * arrowLenU;
    const by = y2 - uy * arrowLenU;
    const poly = document.createElementNS(ns, "polygon");
    poly.setAttribute(
      "points",
      `${tipX},${tipY} ${bx + px * halfU},${by + py * halfU} ${bx - px * halfU},${by - py * halfU}`,
    );
    poly.setAttribute("fill", "#31d0ff");
    poly.setAttribute("stroke", "#070a12");
    poly.setAttribute("stroke-width", String(edgeU));
    poly.setAttribute("stroke-linejoin", "round");
    poly.setAttribute("class", "gesture-arrowhead");
    svg.appendChild(poly);
  }

  function applyGesturePreviewSvg(svg, spec) {
    const ns = "http://www.w3.org/2000/svg";
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    svg.setAttribute("viewBox", spec.viewBox);
    svg.classList.toggle("gesture-preview-empty", !!spec.empty);

    const { vbW, vbH } = parseViewBoxSize(spec.viewBox);
    const D = PREVIEW_DISPLAY_PX;
    const lineU = pxThicknessToUserUnits(TARGET_LINE_PX, D, vbW, vbH);
    const circleRU = pxThicknessToUserUnits(TARGET_CIRCLE_R_PX, D, vbW, vbH);
    const circleSU = pxThicknessToUserUnits(
      TARGET_CIRCLE_STROKE_PX,
      D,
      vbW,
      vbH,
    );
    const arrowLenU = pxThicknessToUserUnits(TARGET_ARROW_LEN_PX, D, vbW, vbH);
    const arrowHalfU = pxThicknessToUserUnits(
      TARGET_ARROW_HALF_PX,
      D,
      vbW,
      vbH,
    );
    const arrowEdgeU = pxThicknessToUserUnits(
      TARGET_ARROW_EDGE_PX,
      D,
      vbW,
      vbH,
    );

    const pathBg = document.createElementNS(ns, "path");
    pathBg.setAttribute("class", "gesture-path");
    pathBg.setAttribute("d", spec.strokeD);
    pathBg.setAttribute("fill", "none");
    pathBg.setAttribute("stroke", "#31d0ff");
    pathBg.setAttribute("stroke-width", String(lineU));
    pathBg.setAttribute("stroke-linecap", "round");
    pathBg.setAttribute("stroke-linejoin", "round");
    svg.appendChild(pathBg);

    if (!spec.empty && spec.start) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("class", "gesture-start");
      c.setAttribute("cx", String(spec.start.cx));
      c.setAttribute("cy", String(spec.start.cy));
      c.setAttribute("r", String(circleRU));
      c.setAttribute("fill", "none");
      c.setAttribute("stroke", "#31d0ff");
      c.setAttribute("stroke-width", String(circleSU));
      svg.appendChild(c);
    }

    if (!spec.empty && spec.arrowSegments) {
      for (const seg of spec.arrowSegments) {
        appendGestureArrowHead(
          ns,
          svg,
          seg.x1,
          seg.y1,
          seg.x2,
          seg.y2,
          arrowLenU,
          arrowHalfU,
          arrowEdgeU,
        );
      }
    }
  }

  function updateGestureRowPreview(action) {
    const svg = document.getElementById(`gesture-svg-${action}`);
    if (!svg) return;
    const current = currentSettings();
    const tmpl = current.gesturePathTemplates[action];
    const spec =
      tmpl && tmpl.length
        ? common.gesturePreviewArrowSpecFromTemplate(tmpl)
        : common.gesturePreviewArrowSpecFromTokens(
            current.gestures[action] || [],
          );
    applyGesturePreviewSvg(svg, spec);
  }

  function openTeachModal(action) {
    teachCurrentAction = action;
    teachModalTitle.textContent = `Edit: ${common.ACTION_LABELS[action]}`;
    teachPoints = [];
    teachLastStroke = { template: null };
    teachSave.disabled = true;
    teachPreview.textContent = "";
    teachRecording = false;
    clearTeachCanvas();
    teachModal.showModal();
  }

  function buildGestureRows() {
    gestureRows.innerHTML = "";
    for (const action of common.ACTIONS) {
      const row = document.createElement("div");
      row.className = "row";

      const label = document.createElement("span");
      label.className = "gesture-name";
      label.textContent = common.ACTION_LABELS[action];

      const wrap = document.createElement("div");
      wrap.className = "gesture-input-wrap";

      const hit = document.createElement("button");
      hit.type = "button";
      hit.className = "gesture-preview-btn";
      hit.setAttribute(
        "aria-label",
        `Edit gesture for ${common.ACTION_LABELS[action]} — click to teach or restore default`,
      );

      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "gesture-preview-svg");
      svg.setAttribute("width", "264");
      svg.setAttribute("height", "264");
      svg.setAttribute("aria-hidden", "true");
      svg.id = `gesture-svg-${action}`;

      hit.appendChild(svg);
      hit.addEventListener("click", () => openTeachModal(action));

      wrap.appendChild(hit);
      row.appendChild(label);
      row.appendChild(wrap);
      gestureRows.appendChild(row);
    }
  }

  function buildRockerActionOptions(selectEl) {
    selectEl.innerHTML = "";
    for (const action of common.ROCKER_ASSIGNABLE_ACTIONS) {
      const option = document.createElement("option");
      option.value = action;
      option.textContent = common.ACTION_LABELS[action];
      selectEl.appendChild(option);
    }
  }

  function renderSettings() {
    const settings = currentSettings();
    for (const action of common.ACTIONS) updateGestureRowPreview(action);
    setField(minSegmentPxInput, settings.minSegmentPx);
    setField(pipeWidthInput, settings.pipeWidth);
    setField(inaccuracyDegreesInput, settings.inaccuracyDegrees);
    syncColorWithOpacityInputs(
      trailColorPickerInput,
      trailColorHexInput,
      trailOpacityInput,
      trailOpacityValueEl,
      settings.trailColor,
      settings.trailOpacity,
      common.DEFAULT_SETTINGS.trailColor,
      common.DEFAULT_SETTINGS.trailOpacity,
    );
    setField(trailWidthInput, settings.trailWidth);
    syncColorWithOpacityInputs(
      trailBorderColorPickerInput,
      trailBorderColorHexInput,
      trailBorderOpacityInput,
      trailBorderOpacityValueEl,
      settings.trailBorderColor,
      settings.trailBorderOpacity,
      common.DEFAULT_SETTINGS.trailBorderColor,
      common.DEFAULT_SETTINGS.trailBorderOpacity,
    );
    setField(trailBorderWidthInput, settings.trailBorderWidth);
    syncColorWithOpacityInputs(
      hintBackgroundPickerInput,
      hintBackgroundHexInput,
      hintBackgroundOpacityInput,
      hintBackgroundOpacityValueEl,
      settings.hintBackgroundColor,
      settings.hintBackgroundOpacity,
      common.DEFAULT_SETTINGS.hintBackgroundColor,
      common.DEFAULT_SETTINGS.hintBackgroundOpacity,
    );
    syncColorWithOpacityInputs(
      hintBorderPickerInput,
      hintBorderHexInput,
      hintBorderOpacityInput,
      hintBorderOpacityValueEl,
      settings.hintBorderColor,
      settings.hintBorderOpacity,
      common.DEFAULT_SETTINGS.hintBorderColor,
      common.DEFAULT_SETTINGS.hintBorderOpacity,
    );
    syncColorWithOpacityInputs(
      hintBorderMatchedPickerInput,
      hintBorderMatchedHexInput,
      hintBorderMatchedOpacityInput,
      hintBorderMatchedOpacityValueEl,
      settings.hintBorderMatchedColor,
      settings.hintBorderMatchedOpacity,
      common.DEFAULT_SETTINGS.hintBorderMatchedColor,
      common.DEFAULT_SETTINGS.hintBorderMatchedOpacity,
    );
    setField(triggerMouseButtonInput, settings.triggerMouseButton);
    setField(triggerModifierInput, settings.triggerModifier);
    setField(rockerMiddleLeftActionInput, settings.rockerMiddleLeftAction);
    setField(rockerMiddleRightActionInput, settings.rockerMiddleRightAction);
    setField(rockerWheelTiltInput, settings.rockerWheelTilt);
    setField(rockerLrLeftActionInput, settings.rockerLrLeftAction);
    setField(rockerLrRightActionInput, settings.rockerLrRightAction);
    setField(trainingModeInput, settings.trainingMode);
    setField(showDebugLogWindowInput, settings.showDebugLogWindow);
  }

  function currentSettings() {
    return { ...settings, ...unsavedEdits };
  }

  function isTypedInput(input) {
    return input.type === "text" || input.type === "number";
  }

  function settingForInput(input) {
    return COLOR_INPUT_SETTINGS[input.id] || input.id;
  }

  /** Note an input's value as an edit; empty or invalid text changes nothing. */
  function recordEdit(input) {
    const key = settingForInput(input);
    const current = currentSettings();
    let value = input.type === "checkbox" ? input.checked : input.value;
    if (input.type === "number" && value === "") value = current[key];
    if (input.id in COLOR_INPUT_SETTINGS) {
      value = common.normalizeHexColor(value, current[key]);
    }
    value = common.sanitizeSettings({ ...current, [key]: value })[key];
    if (value !== current[key]) unsavedEdits[key] = value;
  }

  function commitEdit(input) {
    draftInput = null;
    recordEdit(input);
    if (isTypedInput(input)) {
      input.value = String(currentSettings()[settingForInput(input)]);
    }
    renderSettings();
    saveUnsavedEdits();
  }

  function saveUnsavedEdits() {
    if (Object.keys(unsavedEdits).length) void persistSettings();
  }

  async function persistSettings() {
    clearTimeout(autoSaveTimer);
    settings = common.sanitizeSettings(currentSettings());
    unsavedEdits = {};
    settingsWriteCount += 1;
    try {
      await storageSet({ settings });
      setStatus("Saved.");
      return true;
    } catch (_) {
      setStatus("Could not save settings.", true);
      return false;
    }
  }

  async function loadSettings() {
    const writeCount = settingsWriteCount;
    try {
      const data = await storageGet("settings");
      // This page saved meanwhile, and that save triggers another load.
      if (writeCount !== settingsWriteCount) return;
      settings = common.sanitizeSettings(
        data.settings || common.DEFAULT_SETTINGS,
      );
      renderSettings();
      form.inert = false;
    } catch (_) {
      setStatus("Could not load settings. Reload the page to try again.", true);
    }
  }

  /** The settings with `action` using `template`, or its default if null. */
  function settingsWithGesture(action, template) {
    const current = currentSettings();
    return {
      ...current,
      gestures: {
        ...current.gestures,
        [action]: template ? [] : [...common.DEFAULT_SETTINGS.gestures[action]],
      },
      gesturePathTemplates: {
        ...current.gesturePathTemplates,
        [action]: template,
      },
    };
  }

  function saveGesture(action, template) {
    const { gestures, gesturePathTemplates } = settingsWithGesture(
      action,
      template,
    );
    Object.assign(unsavedEdits, { gestures, gesturePathTemplates });
    closeTeachModal();
    renderSettings();
    return persistSettings();
  }

  /** What fires if `drawn`'s gesture is drawn exactly and only `actions` exist. */
  function recognizeExactDrawing(drawn, actions, allSettings, scale) {
    const line = common.buildPipeCenterline(
      drawn,
      allSettings,
      { x: 0, y: 0 },
      scale,
    );
    if (!line) return null;
    const tested = { ...allSettings, gestures: {}, gesturePathTemplates: {} };
    for (const action of actions) {
      tested.gestures[action] = allSettings.gestures[action];
      tested.gesturePathTemplates[action] =
        allSettings.gesturePathTemplates[action];
    }
    const points = [line[0]];
    const length = common.polylineLength(line);
    const step = CONFLICT_TEST_STEP_PX;
    for (let at = step; at < length; at += step) {
      points.push(common.pointAtArcLength(line, at));
    }
    points.push(line[line.length - 1]);

    const path = [];
    const anchor = common.createGestureAnchorState(line[0].x, line[0].y);
    let state = common.createPipeMatchState(tested, line[0], scale);
    for (const p of points.slice(1)) {
      common.processGestureMove(anchor, p.x, p.y, tested.minSegmentPx, path);
      state = common.advancePipeMatchState(state, p, scale, tested, path);
    }
    return common.resolvePipeAction(state, undefined, path, tested, points);
  }

  /** True if `drawn`'s gesture works alone but at no size next to `rival`'s. */
  function gestureLosesTo(drawn, rival, allSettings) {
    const scales = CONFLICT_TEST_SCALES.filter(
      (scale) =>
        recognizeExactDrawing(drawn, [drawn], allSettings, scale) === drawn,
    );
    return (
      scales.length > 0 &&
      scales.every(
        (scale) =>
          recognizeExactDrawing(drawn, [drawn, rival], allSettings, scale) !==
          drawn,
      )
    );
  }

  function findConflictingAction(action, allSettings) {
    return common.ACTIONS.find(
      (other) =>
        other !== action &&
        common.actionIsConfigured(other, allSettings) &&
        (gestureLosesTo(action, other, allSettings) ||
          gestureLosesTo(other, action, allSettings)),
    );
  }

  function renderDisabledSites(sites) {
    const focusedIndex = Array.from(
      disabledSitesList.querySelectorAll("button"),
    ).indexOf(document.activeElement);
    const focusedSite = shownDisabledSites[focusedIndex];
    shownDisabledSites = sites;

    disabledSitesList.textContent = "";
    for (const site of sites) {
      const name = document.createElement("span");
      name.textContent = common.siteLabel(site);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = "Turn on";
      button.setAttribute(
        "aria-label",
        `Turn on gestures for ${common.siteLabel(site)}`,
      );
      button.addEventListener("click", () => {
        // One at a time, so quick clicks do not write back each other's site.
        siteUpdates = siteUpdates.then(() => turnSiteOn(site));
      });
      const item = document.createElement("li");
      item.append(name, button);
      disabledSitesList.appendChild(item);
    }
    disabledSitesCard.hidden = sites.length === 0;

    if (focusedIndex < 0) return;
    const sameSite = sites.indexOf(focusedSite);
    const index =
      sameSite >= 0 ? sameSite : Math.min(focusedIndex, sites.length - 1);
    const next =
      disabledSitesList.querySelectorAll("button")[index] ||
      gestureRows.querySelector("button");
    next.focus({ preventScroll: true });
  }

  async function readDisabledSites() {
    const data = await storageGet(common.DISABLED_SITES_KEY);
    return common.sanitizeDisabledSites(data[common.DISABLED_SITES_KEY]);
  }

  async function loadDisabledSites() {
    try {
      renderDisabledSites(await readDisabledSites());
    } catch (_) {
      setStatus("Could not load the sites with gestures turned off.", true);
    }
  }

  async function turnSiteOn(site) {
    const label = common.siteLabel(site);
    try {
      const sites = common.withSiteDisabled(
        await readDisabledSites(),
        site,
        false,
      );
      await storageSet({ [common.DISABLED_SITES_KEY]: sites });
      renderDisabledSites(sites);
      setStatus(`Gestures are on again for ${label}.`);
    } catch (_) {
      setStatus(`Could not turn gestures on for ${label}.`, true);
    }
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", (event) => {
    // Typed text is saved once it is complete (change), never half-way.
    if (isTypedInput(event.target)) {
      draftInput = event.target;
      return;
    }
    recordEdit(event.target);
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(saveUnsavedEdits, AUTO_SAVE_MS);
  });
  form.addEventListener("change", (event) => commitEdit(event.target));
  form.addEventListener("focusout", () => {
    if (draftInput) commitEdit(draftInput);
    else renderSettings();
  });

  function saveBeforeLeaving() {
    if (draftInput) recordEdit(draftInput);
    saveUnsavedEdits();
  }
  window.addEventListener("pagehide", saveBeforeLeaving);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveBeforeLeaving();
  });

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.settings) void loadSettings();
    if (changes[common.DISABLED_SITES_KEY]) void loadDisabledSites();
  });

  resetBtn.addEventListener("click", async () => {
    if (
      !confirm(
        "Reset all settings and taught gestures to their defaults? This cannot be undone.",
      )
    ) {
      return;
    }
    unsavedEdits = common.sanitizeSettings(common.DEFAULT_SETTINGS);
    renderSettings();
    if (await persistSettings()) {
      setStatus("Defaults restored.");
    } else {
      setStatus("Could not reset settings.", true);
    }
  });

  bindColorWithOpacityInputs(
    trailColorPickerInput,
    trailColorHexInput,
    trailOpacityInput,
    trailOpacityValueEl,
    common.DEFAULT_SETTINGS.trailColor,
    common.DEFAULT_SETTINGS.trailOpacity,
  );
  bindColorWithOpacityInputs(
    trailBorderColorPickerInput,
    trailBorderColorHexInput,
    trailBorderOpacityInput,
    trailBorderOpacityValueEl,
    common.DEFAULT_SETTINGS.trailBorderColor,
    common.DEFAULT_SETTINGS.trailBorderOpacity,
  );
  bindColorWithOpacityInputs(
    hintBackgroundPickerInput,
    hintBackgroundHexInput,
    hintBackgroundOpacityInput,
    hintBackgroundOpacityValueEl,
    common.DEFAULT_SETTINGS.hintBackgroundColor,
    common.DEFAULT_SETTINGS.hintBackgroundOpacity,
  );
  bindColorWithOpacityInputs(
    hintBorderPickerInput,
    hintBorderHexInput,
    hintBorderOpacityInput,
    hintBorderOpacityValueEl,
    common.DEFAULT_SETTINGS.hintBorderColor,
    common.DEFAULT_SETTINGS.hintBorderOpacity,
  );
  bindColorWithOpacityInputs(
    hintBorderMatchedPickerInput,
    hintBorderMatchedHexInput,
    hintBorderMatchedOpacityInput,
    hintBorderMatchedOpacityValueEl,
    common.DEFAULT_SETTINGS.hintBorderMatchedColor,
    common.DEFAULT_SETTINGS.hintBorderMatchedOpacity,
  );

  teachCancel.addEventListener("click", () => closeTeachModal());

  teachRestoreDefault.addEventListener("click", async () => {
    if (!teachCurrentAction) return;
    const a = teachCurrentAction;
    const rival = findConflictingAction(a, settingsWithGesture(a, null));
    if (rival) {
      teachPreview.textContent = `The default is too similar to “${common.ACTION_LABELS[rival]}”. Change that gesture first.`;
      return;
    }
    if (await saveGesture(a, null)) {
      setStatus("Gesture restored to default path.");
    } else {
      setStatus("Could not save restored gesture.", true);
    }
  });

  teachSave.addEventListener("click", async () => {
    if (!teachCurrentAction || !teachLastStroke.template) return;
    if (await saveGesture(teachCurrentAction, teachLastStroke.template)) {
      setStatus("Gesture saved.");
    } else {
      setStatus(
        "Gesture updated on this page but could not write storage.",
        true,
      );
    }
  });

  teachModal.addEventListener("click", (e) => {
    if (e.target === teachModal) closeTeachModal();
  });

  teachModal.addEventListener("close", () => {
    teachCurrentAction = null;
    teachRecording = false;
    teachPoints = [];
  });

  function suppressMenuOnTeachCanvas(e) {
    if (!teachModal.open) return;
    e.preventDefault();
    e.stopPropagation();
  }

  teachCanvas.addEventListener("contextmenu", suppressMenuOnTeachCanvas, true);
  teachCanvas.addEventListener(
    "mousedown",
    (e) => {
      if (!teachModal.open || e.button !== 2) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );

  teachCanvas.addEventListener("pointerdown", (e) => {
    if (!teachModal.open) return;
    teachRecording = true;
    teachSave.disabled = true;
    teachPoints = [{ x: e.clientX, y: e.clientY }];
    clearTeachCanvas();
    try {
      teachCanvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
  });

  teachCanvas.addEventListener("pointermove", (e) => {
    if (!teachRecording || !teachModal.open) return;
    teachPoints.push({ x: e.clientX, y: e.clientY });
    redrawTeachStroke();
    teachPreview.textContent =
      teachPoints.length > 2
        ? "Drawing\u2026 release to finish."
        : "Draw a gesture\u2026";
    e.preventDefault();
  });

  function finishTeachStroke(e) {
    if (!teachRecording) return;
    teachRecording = false;
    try {
      if (e.pointerId != null) teachCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
    const minPx = Math.max(
      currentSettings().minSegmentPx,
      common.PATH_MATCH_MIN_STROKE_PX,
    );
    const pts = teachPoints.map((p) => ({ x: p.x, y: p.y }));
    const len = common.polylineLength(pts);
    teachLastStroke = { template: null };
    if (len >= minPx) {
      const template = common.normalizeStrokeToTemplate(pts);
      const rival = findConflictingAction(
        teachCurrentAction,
        settingsWithGesture(teachCurrentAction, template),
      );
      if (rival) {
        teachPreview.textContent = `Too similar to “${common.ACTION_LABELS[rival]}”. Draw a different shape.`;
        return;
      }
      teachLastStroke.template = template;
      teachSave.disabled = false;
      teachPreview.textContent = "Shape ready — click Save gesture.";
    } else {
      teachSave.disabled = true;
      teachPreview.textContent = `Need more movement (total ${Math.round(len)}px, need ${minPx}px).`;
    }
  }

  teachCanvas.addEventListener("pointerup", (e) => {
    finishTeachStroke(e);
    e.preventDefault();
  });

  teachCanvas.addEventListener("pointercancel", (e) => {
    finishTeachStroke(e);
  });

  buildGestureRows();
  buildRockerActionOptions(rockerMiddleLeftActionInput);
  buildRockerActionOptions(rockerMiddleRightActionInput);
  buildRockerActionOptions(rockerLrLeftActionInput);
  buildRockerActionOptions(rockerLrRightActionInput);
  void loadSettings();
  void loadDisabledSites();
})();
