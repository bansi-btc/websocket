"use client";

import { useEffect, useRef, useState } from "react";
import {
  TWSResponse,
  WebSocketManager,
} from "../services/websocket/WebSocketManager";

export default function Home() {
  const [price, setPrice] = useState("");

  const unSubRef = useRef<() => void | null>(null);

  useEffect(() => {
    const unSubscribe = WebSocketManager.getInstance().subscribe(
      "btcusdt",
      (message: TWSResponse) => {
        console.log("Received message:", message);
        if (message.c) {
          setPrice(message.c);
        }
      }
    );

    const unSubscribe2 = WebSocketManager.getInstance().subscribe(
      "btcusdt",
      (message: TWSResponse) => {
        console.log("Received message:", message);
        if (message.c) {
          // setPrice(message.c);
        }
      }
    );

    unSubRef.current = unSubscribe;
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-5">
      <div
        onClick={() => {
          unSubRef.current?.();
        }}
      >
        Unsubscribe
      </div>
      <div className="flex items-center justify-center gap-4">
        <div>Price is :</div>
        <div>{price}</div>
      </div>
    </div>
  );
}
