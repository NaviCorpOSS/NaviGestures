# NaviGestures - Usage and Settings

This page explains how to use NaviGestures and how each setting works.

## Basic usage

1. Hold the configured trigger mouse button (default: right button).
2. Move the mouse to draw a gesture shape.
3. Release the trigger button to run the matching action.
4. When using the right mouse button without a modifier, **double-click without moving** to open the normal right-click context menu.

While drawing, a hint pill near the pointer shows the best matching action. If several actions still match, it may show `Multiple Matches`.

## Turning gestures off for a site

Click the NaviGestures toolbar button and switch off **Gestures on this site**. The change applies immediately to every open tab of that site and is remembered until you switch it back on. The toolbar button shows `off` while you are on such a site.

- A site is the page's host name. `www.example.com` and `example.com` count as the same site; other subdomains, such as `mail.example.com`, are separate.
- Embedded frames follow the page they are on, not their own address.
- All local files (`file://`) share one switch.
- The settings page lists every site you have turned off, with a button to turn each one back on. **Reset defaults** does not change this list.
- The list is stored only in your browser. This includes sites you turn off in a private window.

## Configuring gestures

Open the settings page with **Settings** in the toolbar popup. Each action has a gesture preview diagram.

- **Click a preview** to teach a custom shape by drawing on the canvas.
- A shape that would be confused with another action’s gesture cannot be saved; the dialog names the other action.
- **Use default** in the teach dialog to restore that action’s built-in gesture.
- Settings save automatically and apply to open tabs.

## Middle-rock usage

NaviGestures supports middle-rock actions for left and right.

- Middle + left click → **Middle-rock left action**
- Middle + right click → **Middle-rock right action**

On some hardware/Wayland setups, middle-rock is emitted as horizontal wheel tilt events instead of mouse button presses. Turn on **Wheel tilt triggers middle-rock actions** in the settings to map tilt left/right to the same middle-rock actions.

This is off by default because sideways trackpad swipes look the same as a wheel tilt and would trigger the actions too. While it is on, tilt actions are skipped when Shift is held, and wherever the page or the element under the pointer can scroll sideways.

## L/R-rock usage

NaviGestures also supports left/right rocker actions:

- Hold **right**, then press **left** → **L/R-rock left click (while holding right)**
- Hold **left**, then press **right** → **L/R-rock right click (while holding left)**

## Default gestures

These actions ship with a built-in gesture already assigned:

- Reload page
- Close tab
- Go forward
- Go back
- Open new tab

All other actions are unassigned until you teach a gesture for them.

## Available actions

- Reload page
- Close tab
- Reopen closed tab
- Go forward
- Go back
- Open new tab
- Zoom in
- Zoom out
- Scroll left
- Scroll right
- Toggle maximize window
- Maximize window
- Minimize window
- Toggle fullscreen

Rocker dropdowns also include:

- Do nothing

## Settings reference

### Gesture previews / taught shapes

Each action can use either:

- a **taught custom shape**, or
- the **built-in default gesture**

If you teach a custom shape, it replaces the default until you choose **Use default** again.

### Movement threshold (px)

Minimum distance the pointer must move before a gesture segment is counted.

- Range: `8` to `80`
- Default: `35`

### Gesture pipe width (%)

How wide the invisible matching “pipe” is around each gesture path. Higher values are more forgiving; lower values are stricter.

- Range: `20` to `200`
- Default: `150`

### Inaccuracy tolerance (deg)

How much angular wobble is allowed while matching a gesture.

- Range: `10` to `85`
- Default: `50`

### Trail color / opacity

Color and opacity of the on-screen gesture trail.

- Color accepts short and full hex forms (`#abc` and `#aabbcc`)
- Default color: `#24a1ff`
- Default opacity: `100%`

### Trail width (px)

Stroke width for the gesture trail.

- Range: `1` to `16`
- Default: `3`

### Trail border / opacity / width

Optional outline around the gesture trail.

- Default border color: `#0b3d66`
- Default border opacity: `100%`
- Default border width: `1`
- Set border width to `0` to disable the outline

### Hint background / opacity

Background color and opacity for the on-page action hint pill shown while drawing.

- Default color: `#080a12`
- Default opacity: `90%`

### Hint border / opacity

Border color and opacity for the hint pill when no single action is confidently matched.

- Default color: `#c8e6ff`
- Default opacity: `38%`

### Hint border (matched) / opacity

Border color and opacity for the hint pill when one action is clearly matched.

- Default color: `#5ce07c`
- Default opacity: `80%`

### Trigger mouse button

Mouse button used to start tracking gestures.

- Options: right, middle
- Default: right

### Required modifier key

Optional modifier that must be held while starting the gesture.

- Options: unset, alt, meta, ctrl
- Default: unset

When a modifier is required, right-click context menu behavior is handled differently so gestures do not accidentally open the menu.

### Middle-rock left/right action

Actions fired by middle-rock left and right input, and by wheel tilt if that is turned on.

- Default left: Go back
- Default right: Go forward

### Wheel tilt triggers middle-rock actions

Makes tilting the mouse wheel left or right run the middle-rock actions. Meant for mice that report the middle rocker as a wheel tilt; not recommended with a trackpad.

- Default: disabled

### L/R-rock left/right action

Actions fired by left/right rocker input.

- Default left: Go back
- Default right: Go forward

### Training mode (show gesture pipes)

Shows the invisible matching pipes for configured gestures while you draw. Useful for tuning gesture width and learning how recognition works.

- Default: disabled

### Show debug log window

Shows an on-page debug panel with gesture traces, matching decisions, and action events.

- Default: disabled

## Notes and behavior details

- Gesture recognition uses pipe-based path matching around each taught or default shape.
- If your stroke no longer matches any configured action, the gesture is rejected and no action runs.
- If several actions still match closely, the gesture may be rejected on release to avoid firing the wrong action.
- Right-click context menu is suppressed during recognized gesture interaction to avoid accidental menu popups.
- With the right button as trigger and no modifier, a stationary double right-click opens the normal context menu.
- Gestures work across iframes on the same page when possible.
- Some actions may be unavailable on restricted pages or when browser APIs block the operation.
- **Reopen closed tab** uses the browser sessions API and restores the most recently closed tab.
