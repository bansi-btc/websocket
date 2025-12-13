// Basic message type (simple and generic)
export type WSMessage = Record<string, unknown>;

export type TWSResponse = {
  s: string;
  c: string;
};

export class WebSocketManager {
  private url = "wss://stream.binance.com:9443/ws";
  private static instance: WebSocketManager;
  private socket: WebSocket | null = null;
  private pendingMessages: WSMessage[] = [];
  private subscriptions: Map<string, Array<(res: TWSResponse) => void>>;
  private reconnectAttempts = 0;
  private readonly MAX_RETRIES = 5;

  private constructor() {
    this.subscriptions = new Map();
  }

  // ---- Singleton Access ----
  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
      this.instance.connect();
    }
    return WebSocketManager.instance;
  }

  connect(): void {
    if (this.socket) return;

    this.socket = new WebSocket(this.url);

    this.socket.onopen = () => {
      const queued = [...this.pendingMessages];
      this.pendingMessages = [];

      queued.forEach((message) => {
        this.socket?.send(JSON.stringify(message));
      });

      console.log("[WS] Connected");
    };

    this.socket.onmessage = (event: MessageEvent) => {
      const response = JSON.parse(event.data);

      const subId = response.s?.toLowerCase();
      console.log(subId, "subId");
      console.log(this.subscriptions, "subscriptions");
      const callbacks = this.subscriptions.get(subId);

      callbacks?.forEach((callback) => callback(response));
    };

    this.socket.onerror = (error) => {
      console.error("[WS] Error:", error);
    };

    this.socket.onclose = () => {
      console.log("[WS] Closed");
      this.socket = null;
    };
  }

  private reconnect(): void {
    if (this.reconnectAttempts >= this.MAX_RETRIES) return;

    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 10000);

    setTimeout(() => {
      this.reconnectAttempts++;
      this.connect();
    }, delay);
  }

  send(message: WSMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    } else {
      this.pendingMessages.push(message);
    }
  }

  subscribe(path: string, callback: (message: TWSResponse) => void) {
    const existingSubscription = this.subscriptions.get(path);

    if (existingSubscription) {
      this.subscriptions.set(path, [...existingSubscription, callback]);
    } else {
      console.log("Subscribing to:", path);
      this.subscriptions.set(path, [callback]);
      this.send({
        method: "SUBSCRIBE",
        params: [`${path}@ticker`],
        id: 1,
      });
    }

    return () => {
      const subs = this.subscriptions.get(path);
      const filteredCallbacks = subs?.filter((cb) => cb !== callback) ?? [];

      if (filteredCallbacks.length === 0) {
        this.subscriptions.delete(path);

        this.send({
          method: "UNSUBSCRIBE",
          params: [`${path}@ticker`],
          id: Date.now(),
        });
      } else {
        this.subscriptions.set(path, filteredCallbacks);
      }
    };
  }

  close(): void {
    this.socket?.close();
    this.socket = null;
    this.reconnect();
  }
}
