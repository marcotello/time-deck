/**
 * Vanilla Stream Deck Property Inspector WebSocket Client.
 * Zero external dependencies, fully offline, cross-platform (Elgato Stream Deck & OpenDeck).
 */

let websocket = null;
let pluginUUID = null;
let actionInfo = null;
let settingsCallback = null;

/**
 * Registers a callback invoked whenever settings are loaded or updated.
 */
window.onSettingsLoaded = function (callback) {
  settingsCallback = callback;
  if (actionInfo && actionInfo.payload && actionInfo.payload.settings) {
    callback(actionInfo.payload.settings);
  }
};

/**
 * Persists updated settings to Stream Deck storage and the plugin backend.
 */
window.setStreamDeckSettings = function (settings) {
  if (!websocket || websocket.readyState !== WebSocket.OPEN) {
    console.warn("WebSocket not connected; unable to save settings");
    return;
  }

  const payload = {
    event: "setSettings",
    context: pluginUUID,
    payload: settings
  };

  websocket.send(JSON.stringify(payload));
};

/**
 * Global entry point called by the Stream Deck application when opening the Property Inspector.
 */
window.connectElgatoStreamDeckSocket = function (
  inPort,
  inPluginUUID,
  inRegisterEvent,
  inInfo,
  inActionInfo
) {
  pluginUUID = inPluginUUID;

  try {
    actionInfo = typeof inActionInfo === "string" ? JSON.parse(inActionInfo) : inActionInfo;
  } catch (e) {
    console.error("Failed to parse action info", e);
    actionInfo = {};
  }

  websocket = new WebSocket(`ws://127.0.0.1:${inPort}`);

  websocket.onopen = function () {
    // Register Property Inspector with Stream Deck
    const registerJson = {
      event: inRegisterEvent,
      uuid: inPluginUUID
    };
    websocket.send(JSON.stringify(registerJson));

    // Request persistent settings
    const getSettingsJson = {
      event: "getSettings",
      context: inPluginUUID
    };
    websocket.send(JSON.stringify(getSettingsJson));

    if (actionInfo && actionInfo.payload && actionInfo.payload.settings && settingsCallback) {
      settingsCallback(actionInfo.payload.settings);
    }
  };

  websocket.onmessage = function (evt) {
    try {
      const data = JSON.parse(evt.data);
      if (data.event === "didReceiveSettings" && data.payload && data.payload.settings) {
        if (settingsCallback) {
          settingsCallback(data.payload.settings);
        }
      }
    } catch (e) {
      console.error("Failed to handle WebSocket message", e);
    }
  };

  websocket.onerror = function (err) {
    console.error("Stream Deck WebSocket error", err);
  };
};
