import { WebSocketServer, WebSocket } from 'ws';
import { verifyToken } from './services/authService.js';

let wss = null;
// Map of userId -> Set of WebSocket connections
const userConnections = new Map();
// Map of departmentId -> Set of WebSocket connections
const departmentConnections = new Map();
// Set of all active authenticated connections
const allConnections = new Set();

export function initWebSocketServer(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    // Parse token from query parameter: /ws?token=xyz
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');

    let user = null;
    if (token) {
      user = verifyToken(token);
    }

    if (!user) {
      // Allow unauthenticated connection or close
      ws.user = null;
    } else {
      ws.user = user;
      allConnections.add(ws);

      // Track by user id
      if (!userConnections.has(user.id)) {
        userConnections.set(user.id, new Set());
      }
      userConnections.get(user.id).add(ws);

      // Track by department id if assigned
      if (user.department_id) {
        if (!departmentConnections.has(user.department_id)) {
          departmentConnections.set(user.department_id, new Set());
        }
        departmentConnections.get(user.department_id).add(ws);
      }
    }

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
        }
      } catch (e) {
        // ignore invalid json
      }
    });

    ws.on('close', () => {
      allConnections.delete(ws);
      if (ws.user) {
        const uSet = userConnections.get(ws.user.id);
        if (uSet) {
          uSet.delete(ws);
          if (uSet.size === 0) userConnections.delete(ws.user.id);
        }
        if (ws.user.department_id) {
          const dSet = departmentConnections.get(ws.user.department_id);
          if (dSet) {
            dSet.delete(ws);
            if (dSet.size === 0) departmentConnections.delete(ws.user.department_id);
          }
        }
      }
    });

    // Send connection established confirmation
    ws.send(JSON.stringify({
      type: 'CONNECTED',
      authenticated: !!user,
      userId: user ? user.id : null,
      role: user ? user.role : null
    }));
  });

  console.log('[WebSocket] Server mounted on /ws');
  return wss;
}

export function broadcastEvent(event, data, filter = {}) {
  const payload = JSON.stringify({
    event,
    data,
    timestamp: new Date().toISOString()
  });

  if (filter.userId && userConnections.has(filter.userId)) {
    userConnections.get(filter.userId).forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
    return;
  }

  if (filter.departmentId && departmentConnections.has(filter.departmentId)) {
    departmentConnections.get(filter.departmentId).forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }

  if (filter.role) {
    allConnections.forEach(client => {
      if (client.readyState === WebSocket.OPEN && client.user && client.user.role === filter.role) {
        client.send(payload);
      }
    });
    return;
  }

  // Broadcast to all if no filter
  if (!filter.userId && !filter.departmentId && !filter.role) {
    allConnections.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }
}

export default {
  initWebSocketServer,
  broadcastEvent
};
