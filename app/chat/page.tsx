import { SocketProvider } from "./socket-provider";
import Workspace from "./workspace";
export const metadata = { title: "Campus assistant" };
export default function ChatPage() { return <SocketProvider><Workspace /></SocketProvider>; }
