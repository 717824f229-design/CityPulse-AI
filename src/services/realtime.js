// Realtime WebSocket Client

let ws = null;
const listeners = new Map();
let reconnectTimer = null;

export function connectWebSocket() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  const token = localStorage.getItem('citypulse_token');
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const wsUrl = `${protocol}//${host}/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`;

  try {
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('[Realtime] WebSocket connected');
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.event) {
          emitEvent(payload.event, payload.data);
        }
      } catch (e) {
        // non-json message
      }
    };

    ws.onclose = () => {
      console.log('[Realtime] WebSocket disconnected. Retrying in 4s...');
      ws = null;
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connectWebSocket();
        }, 4000);
      }
    };

    ws.onerror = (err) => {
      console.warn('[Realtime] WebSocket error:', err);
    };
  } catch (err) {
    console.warn('[Realtime] Could not initiate WebSocket:', err);
  }
}

export function subscribe(event, callback) {
  if (!listeners.has(event)) {
    listeners.set(event, new Set());
  }
  listeners.get(event).add(callback);

  return () => {
    const set = listeners.get(event);
    if (set) {
      set.delete(callback);
      if (set.size === 0) listeners.delete(event);
    }
  };
}

function emitEvent(event, data) {
  const callbacks = listeners.get(event);
  if (callbacks) {
    callbacks.forEach(cb => {
      try {
        cb(data);
      } catch (e) {
        console.error(`[Realtime Listener Error] ${event}:`, e);
      }
    });
  }
}

export function disconnectWebSocket() {
  if (ws) {
    ws.close();
    ws = null;
  }
}

export default {
  connectWebSocket,
  subscribe,
  disconnectWebSocket
};
