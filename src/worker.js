import { DurableObject } from "cloudflare:workers";

const MAX_PLAYERS = 2;

// Porta de entrada: o jogo (public/) é servido direto pelo Cloudflare.
// Este código só roda para o que NÃO é arquivo do jogo (/ws/... e /api/...).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/version") {
      return Response.json({ version: env.GAME_VERSION });
    }

    // Conexão de uma sala: /ws/ABCD?v=1.0.0
    const m = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4,8})$/);
    if (m) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket upgrade", { status: 426 });
      }
      if (url.searchParams.get("v") !== env.GAME_VERSION) {
        return new Response("Versão incompatível", { status: 409 });
      }
      const stub = env.ROOMS.getByName(m[1].toUpperCase());
      return stub.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};

// Uma sala = um Durable Object. Esqueleto: dois jogadores e repasse de mensagens.
// A lógica do jogo (turnos, validação de tiros, semente do mapa) entra aqui depois.
export class Room extends DurableObject {
  async fetch(request) {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length >= MAX_PLAYERS) {
      return new Response("Sala cheia", { status: 403 });
    }

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); // permite hibernação (não gasta tempo parado)

    const slot = sockets.some((s) => s.deserializeAttachment()?.slot === 0) ? 1 : 0;
    server.serializeAttachment({ slot });

    const players = sockets.length + 1;
    server.send(JSON.stringify({ t: "welcome", slot, players }));
    for (const s of sockets) s.send(JSON.stringify({ t: "joined", players }));

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string" || message.length > 2048) return;
    for (const s of this.ctx.getWebSockets()) {
      if (s !== ws) s.send(message);
    }
  }

  async webSocketClose(ws, code, reason) {
    const sendable = code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code);
    if (sendable) ws.close(code, reason);
    else ws.close();
    this.#notifyLeft(ws);
  }

  async webSocketError(ws) {
    this.#notifyLeft(ws);
  }

  #notifyLeft(ws) {
    const others = this.ctx.getWebSockets().filter((s) => s !== ws);
    for (const s of others) s.send(JSON.stringify({ t: "left", players: others.length }));
  }
}
