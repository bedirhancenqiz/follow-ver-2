"use client";

import { io, type Socket } from "socket.io-client";

/** Sekme basina tek Socket.io baglantisi; proje ve sohbet hook'lari paylasir. */
let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  socketInstance ??= io({
    path: "/socket.io",
    transports: ["websocket", "polling"],
    withCredentials: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });
  return socketInstance;
}
