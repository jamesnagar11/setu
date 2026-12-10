"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { connect, type Transport } from "./transport";

type SocketSession = {
  socket: RefObject<Transport | null>;
  controller: RefObject<AbortController | null>;
  opening: RefObject<Promise<Transport> | null>;
  connectSocket: typeof connect;
};

const SocketContext = createContext<SocketSession | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const socket = useRef<Transport | null>(null);
  const controller = useRef<AbortController | null>(null);
  const opening = useRef<Promise<Transport> | null>(null);

  useEffect(() => () => {
    controller.current?.abort();
    socket.current?.close();
  }, []);

  return <SocketContext.Provider value={{ socket, controller, opening, connectSocket: connect }}>
    {children}
  </SocketContext.Provider>;
}

export function useSocketSession() {
  const session = useContext(SocketContext);
  if (!session) throw new Error("SocketProvider is required.");
  return session;
}
