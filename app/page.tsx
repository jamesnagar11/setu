import Link from "next/link";
import Image from "next/image";
import { Avatar, Brand, Header, MicIcon } from "./ui";
import { institute, questions, sources } from "./campus";

export default function Home() {
  return <>
    <Header home />
    <main id="main-content">
      <section className="wrap hero" data-enter>
        <div className="hero-copy">
          <p className="eyebrow"><span /> THE IIIT BHAGALPUR CAMPUS ASSISTANT</p>
          <h1>Ask IIIT Bhagalpur <em>anything.</em></h1>
          <p className="lede">Find the right notice, form, or office in one conversation. Ask Setu by voice or text, then open the official source.</p>
          <div className="hero-cta"><Link className="button primary" href="/chat"><MicIcon /> Open Setu <span aria-hidden>↗</span></Link><a href="#how" className="text-link">See how it works <span aria-hidden>↓</span></a></div>
        </div>
        <div className="hero-visual" data-visual>
          <Image className="campus-photo" src="/campus-hero.webp" alt="Aerial view of the IIIT Bhagalpur campus in Sabour" fill sizes="(max-width: 780px) 100vw, 55vw" preload />
          <div className="photo-wash" />
          <div className="hero-location"><span /> SABOUR, BHAGALPUR</div>
          <div className="hero-conversation">
            <span className="mini-mic"><MicIcon size={22} /></span>
            <div><strong>Talk to Setu</strong><small>Ask a campus question</small></div>
            <div className="wave" aria-hidden>{[9, 18, 28, 13, 24, 15, 7].map((n, i) => <i key={i} style={{height:n}} />)}</div>
          </div>
        </div>
      </section>

      <section className="section soft" id="questions"><div className="wrap">
        <p className="eyebrow"><span /> CAMPUS QUESTIONS</p><h2>What are you looking for?</h2>
        <div className="question-grid">{questions.map(item => <Link className="question-card" key={item.label} href={"/chat?q=" + encodeURIComponent(item.prompt)}>
          <span aria-hidden className="topic-icon">{item.icon}</span><h3>{item.label}</h3><p>{item.detail}</p><span className="card-link">{item.prompt} <span aria-hidden>↗</span></span>
        </Link>)}</div>
      </div></section>

      <section className="section wrap split" id="how">
        <div><p className="eyebrow"><span /> VOICE & TEXT</p><h2>A conversation you can keep going.</h2>
          <div className="how-list"><div><MicIcon /><p><strong>Speak hands-free</strong><small>Start once, speak naturally, and interrupt when you have a follow-up.</small></p></div><div><span aria-hidden>✎</span><p><strong>Dictate or type</strong><small>Review your dictated text before sending, or write the question yourself.</small></p></div></div>
          <Link className="button primary" href="/chat">Open Setu <span aria-hidden>↗</span></Link>
        </div>
        <div className="voice-preview"><Avatar /><span className="preview-mic"><MicIcon size={24} /></span><strong>Hands-free conversation</strong><small>Listening when you turn on the mic</small><div className="preview-horizon" aria-hidden /></div>
      </section>

      <section className="section soft" id="sources"><div className="wrap split"><div><p className="eyebrow"><span /> OFFICIAL SOURCES</p><h2>See where the answer came from.</h2><p className="lede">Open the source to check dates, read the full notice, or find the office that can confirm what to do next.</p></div>
        <div className="source-preview"><div className="sample-label">Example conversation</div><p className="sample-question">Where can I find scholarship information?</p><p>Start with IIIT Bhagalpur’s Financial Assistance page for information on scholarships and education loans.</p><a className="source-card" href={sources.financial.url}><span aria-hidden>▤</span><div><strong>{sources.financial.title}</strong><small>IIIT Bhagalpur · Official website</small></div><span aria-hidden>↗</span></a></div>
      </div></section>
    </main>
    <footer className="site-footer"><div className="wrap footer-inner"><Brand /><nav aria-label="Footer"><Link href="/chat">Assistant</Link><a href={sources.news.url}>News and notices</a><a href={institute + "/"}>Institute website ↗</a></nav><small>Institute imagery from IIIT Bhagalpur</small></div></footer>
  </>;
}
