import Link from "next/link";
import Image from "next/image";
import { HeaderAuthActions } from "./header-auth";

export function Brand() {
  return <Link href="/" className="brand" aria-label="Setu home">
    <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>
    <span>Setu<small>IIIT Bhagalpur</small></span>
  </Link>;
}

export function InstituteMark() {
  return <a className="institute-mark" href="https://www.iiitbh.ac.in/" aria-label="IIIT Bhagalpur official website">
    <Image src="/iiit-emblem.png" width={47} height={47} alt="" />
  </a>;
}

export function Header({ home = false }: { home?: boolean }) {
  return <header className="site-header">
    <div className="wrap header-inner">
      <Brand />
      {home && <nav aria-label="Main navigation"><a href="#questions">What to ask</a><a href="#how">How it works</a><a href="#sources">Sources</a></nav>}
      <div className="header-actions"><HeaderAuthActions /><InstituteMark /></div>
    </div>
  </header>;
}

export function MicIcon({ size = 20 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3" />
  </svg>;
}

export function Avatar({ className = "" }: { className?: string }) {
  return <div className={"avatar " + className} role="img" aria-label="Illustrated Setu assistant">
    <span className="avatar-orbit" /><span className="avatar-face"><i /><i /></span>
    <span className="avatar-star">✦</span>
  </div>;
}
