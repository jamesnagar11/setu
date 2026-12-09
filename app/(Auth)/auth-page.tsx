import Image from "next/image";
import { AuthForm } from "./auth-form";
import { Header } from "../ui";

export function AuthPage({ creating = false }: { creating?: boolean }) {
  return <><Header />
    <main id="main-content" className="wrap auth-layout">
      <AuthForm creating={creating} />
      <aside className="auth-visual">
        <Image src="/campus-detail.webp" alt="Kautilya Hostel at IIIT Bhagalpur" fill sizes="(max-width: 780px) 1px, 50vw" />
        <div className="photo-wash" /><p><span>IIIT BHAGALPUR</span>Campus questions,<br />one conversation.</p>
      </aside>
    </main>
  </>;
}
