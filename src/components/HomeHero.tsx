"use client";

import Link from "@/components/LocalizedLink";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { useLang } from "@/components/LangProvider";

export default function HomeHero({ singleCourse, courseSlug }: { singleCourse: boolean; courseSlug?: string }) {
  const { lang, tr } = useLang();
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const fill = progressRef.current;
    if (!fill) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const percent = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
      fill.style.width = `${percent}%`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const courseHref = singleCourse && courseSlug ? `/courses/${courseSlug}` : "/courses";
  const logoAlt = lang === "ar" ? "شعار ملوكي" : lang === "zh" ? "马卢基标志" : "Malooky logo";

  return (
    <section className="hero hero-calligraffiti" aria-labelledby="ed-hero-title">
      <div className="hero-art user-select-none" aria-hidden="true">ك</div>
      <div className="container hero-layout">
        <div className="hero-copy fade-in">
          <span className="hero-kicker">
            <span className="hero-kicker-dot" aria-hidden="true" />
            {tr("أكاديمية ملوكي للكاليجرافيتي العربي")}
          </span>
          <h1 className="hero-title" id="ed-hero-title">
            {tr("حين يصبح الحرف")}
            <span className="hero-title-accent">
              {tr("فنّاً")}{lang === "zh" ? "" : " "}{tr("يُرى")}<span className="hero-title-period">.</span>
            </span>
          </h1>
          <p className="hero-description">
            {tr("اكتشف طاقة الحرف العربي من خلال الكاليجرافيتي — تعلّم، جرّب، واصنع عملاً يحمل بصمتك.")}
          </p>
          <div className="hero-actions">
            <Link className="btn hero-button-primary" href={courseHref}>
              {tr("اكتشف الكورسات")} <span aria-hidden="true">↗</span>
            </Link>
            <a className="btn hero-button-secondary link-arrow" href="#works">
              {tr("استعرض المعرض")} <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-notes">
            {["خط عربي معاصر", "تعلّم تطبيقي", "من الورق إلى الجدار"].map((note, index) => (
              <span key={note}><b>0{index + 1}</b>{tr(note)}</span>
            ))}
          </div>
        </div>

        <figure className="hero-artwork ed-art fade-in-delay" style={{ margin: 0 }} role="img" aria-label={logoAlt}>
          <div className="hero-logo-stage">
            <div className="hero-puzzle" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((piece) => (
                <span className="hero-puzzle-piece" key={piece}>
                  <Image className="hero-puzzle-img" src="/malooky-logo.jpg" alt="" width={330} height={330} loading="eager" />
                </span>
              ))}
            </div>
          </div>
        </figure>
      </div>

      <div className="container hero-foot" aria-hidden="true">
        <span>MALOOKY</span>
        <span className="hero-foot-track"><span className="hero-foot-fill" ref={progressRef} /></span>
        <span>{new Date().getFullYear()}</span>
      </div>
    </section>
  );
}
