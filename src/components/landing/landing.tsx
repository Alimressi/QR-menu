"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PhoneScreens, QrCode, type QrRows, TableStands } from "./art";
import { COPY, LANGS, type Lang, isLang } from "./copy";
import { type Scene, createScene } from "./scene";

// wa.me wants the number bare — no plus, no spaces.
const WHATSAPP = "https://wa.me/994777171131";
const INSTAGRAM = "https://www.instagram.com/alimran.ask/";
const DEMO = "/lumiere";
const CLIENT = "/gamepoint";

/* ---------- the language lives in the address ----------

   /?lang=ru can be sent to someone and opens in Russian, and a reload keeps
   what was chosen, without storing anything about the visitor. */

const languageListeners = new Set<() => void>();

function subscribeToLanguage(listener: () => void) {
  languageListeners.add(listener);
  window.addEventListener("popstate", listener);

  return () => {
    languageListeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function readLanguage(): Lang {
  const value = new URLSearchParams(window.location.search).get("lang");
  return isLang(value) ? value : "az";
}

function writeLanguage(lang: Lang) {
  const url = new URL(window.location.href);
  if (lang === "az") url.searchParams.delete("lang");
  else url.searchParams.set("lang", lang);
  window.history.replaceState(null, "", url);
  languageListeners.forEach((listener) => listener());
}

/* ---------- pieces ---------- */

function LanguageButtons({ value, onChange }: { value: Lang; onChange: (lang: Lang) => void }) {
  return LANGS.map((lang) => (
    <button key={lang} type="button" lang={lang} aria-pressed={lang === value} onClick={() => onChange(lang)}>
      {lang.toUpperCase()}
    </button>
  ));
}

function PaperMenu({ sheet }: { sheet: (typeof COPY)[Lang]["sheet"] }) {
  return (
    <div className="sheet rv">
      <div>
        <h3>{sheet.title}</h3>
        {sheet.groups.map((group) => (
          <Fragment key={group.name}>
            <p>{group.name}</p>
            {group.rows.map(([dish, price]) => (
              <div key={dish} className="row">
                {dish}
                <u aria-hidden />
                {price} ₼
              </div>
            ))}
          </Fragment>
        ))}
      </div>
      <Image src="/landing/pen.webp" alt="" width={540} height={360} />
    </div>
  );
}

function LiveDish({ lang: pageLang }: { lang: Lang }) {
  const [lang, setLang] = useState(pageLang);
  const [price, setPrice] = useState({ value: 18, turn: 0 });
  const copy = COPY[pageLang];
  const [name, about] = COPY[lang].dish;
  const shown = price.value.toFixed(2);

  const change = (by: 1 | -1) =>
    setPrice((now) => ({ value: Math.min(99, Math.max(1, now.value + by)), turn: by }));

  return (
    <>
      <div className="card">
        <div className="ph" role="img" aria-label={name} />
        <div className="in">
          <div className="l3">
            <LanguageButtons value={lang} onChange={setLang} />
          </div>
          <h3>{name}</h3>
          <p className="ds">{about}</p>
          {/* A digit that changes is a new element, and new digits roll in. */}
          <p className="pr" aria-hidden style={{ "--turn": price.turn } as CSSProperties}>
            {Array.from(shown, (digit, i) => (
              <span key={`${shown.length - i}${digit}`}>{digit}</span>
            ))}
            <i>₼</i>
          </p>
          <p className="sr-only" aria-live="polite">
            {shown} ₼
          </p>
        </div>
      </div>
      <div className="ctl">
        <p>{copy.tryIt}</p>
        <div>
          <button type="button" aria-label={copy.less} onClick={() => change(-1)}>
            −
          </button>
          <button type="button" aria-label={copy.more} onClick={() => change(1)}>
            +
          </button>
        </div>
      </div>
    </>
  );
}

/* ---------- the page ---------- */

export function Landing({ qr, fontClass }: { qr: QrRows; fontClass: string }) {
  const lang = useSyncExternalStore<Lang>(subscribeToLanguage, readLanguage, () => "az");
  const copy = COPY[lang];
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);

  useEffect(() => {
    if (!root.current) return;
    const created = createScene(root.current, qr);
    scene.current = created;

    return () => {
      created.destroy();
      scene.current = null;
    };
  }, [qr]);

  // Longer words take more lines, and the phone stands under the words.
  useEffect(() => {
    scene.current?.relayout();
  }, [lang]);

  const whatsapp = {
    href: `${WHATSAPP}?text=${encodeURIComponent(copy.greeting)}`,
    target: "_blank",
    rel: "noreferrer",
  };

  const looks = (hiddenCopy: boolean) => (
    <>
      <h2>{copy.looks}</h2>
      <p className="sub">{copy.looksNote}</p>
      <div className="sw" data-s="swatches">
        {(["green", "red", "light"] as const).map((look) => (
          <button key={look} type="button" tabIndex={hiddenCopy ? -1 : undefined} onClick={() => scene.current?.show(look)}>
            <i className={`dot-${look}`} />
            {copy[look]}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div ref={root} className={`lp ${fontClass}`} lang={lang}>
      <header className="nav" data-s="nav">
        <a className="brand" href="#top" aria-label="QR Menu">
          <span className="mark" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="bt">QR Menu</span>
        </a>
        <div className="right">
          <div className="langs">
            <LanguageButtons value={lang} onChange={writeLanguage} />
          </div>
          <a className="btn main" {...whatsapp}>
            <span className="wl">{copy.write}</span>
            <span className="ws">WhatsApp</span>
          </a>
        </div>
      </header>

      <main id="top">
        <section className="stage" data-s="stage">
          <div className="pin" data-s="pin">
            <div className="bg bg-green" data-s="wash" />
            <div className="bg bg-red" data-s="wash" />
            <div className="bg bg-light" data-s="wash" />

            <div className="plate" data-s="plate">
              <QrCode rows={qr} color="#15130E" accent="#0E6B4A" />
            </div>
            <div className="bez" data-s="bezel" />
            <canvas className="tiles" data-s="tiles" aria-hidden />
            <div className="scr" data-s="screen-frame" aria-hidden>
              <PhoneScreens />
            </div>
            <div className="stands" data-s="stands" aria-hidden>
              <TableStands rows={qr} />
            </div>

            <Link className="qrlink" data-s="code-link" href={DEMO} prefetch={false} aria-label={copy.tapCode} />
            <p className="cap" data-s="caption">
              <span className="wide">{copy.pointCamera}</span>
              <span className="narrow">{copy.tapCode}</span>
            </p>

            <div className="copy first" data-s="words-0">
              <h1>{copy.title}</h1>
              <p className="sub">{copy.lead}</p>
              <div className="cta">
                <a className="btn main" {...whatsapp}>
                  {copy.write}
                </a>
                <Link className="btn line" href={DEMO} prefetch={false}>
                  {copy.demo}
                </Link>
              </div>
            </div>
            <div className="copy" data-s="words-1">
              <h2>{copy.opens}</h2>
              <p className="sub">{copy.opensNote}</p>
            </div>
            <div className="copy w" data-s="words-2">
              {looks(false)}
            </div>
            <div className="copy" data-s="words-2-again" aria-hidden>
              {looks(true)}
            </div>
            <div className="copy" data-s="words-3">
              <h2>{copy.photos}</h2>
              <p className="sub">{copy.photosNote}</p>
            </div>
          </div>
        </section>

        <section className="price wrap">
          <h2 className="rv">{copy.price}</h2>
          <p className="sub rv">{copy.priceNote}</p>
          <div className="duel">
            <PaperMenu sheet={copy.sheet} />
            <div className="live rv">
              {/* Keyed so that a new page language is the dish's language too. */}
              <LiveDish key={lang} lang={lang} />
            </div>
          </div>
          <p className="note rv">{copy.ordering}</p>
        </section>

        <section className="client wrap">
          <div className="gp rv">
            <h2>GamePoint</h2>
            <div className="about">
              <p>{copy.real}</p>
              <Link className="btn light" href={CLIENT} prefetch={false}>
                {copy.realOpen}
              </Link>
            </div>
            <div className="phones" aria-hidden>
              <Image src="/landing/gamepoint-top.webp" alt="" width={786} height={1704} />
              <Image src="/landing/gamepoint-burgers.webp" alt="" width={786} height={1704} />
            </div>
          </div>
        </section>

        <section className="how wrap" data-s="how">
          <h2>{copy.how}</h2>
          <ol>
            {copy.steps.map(([step, detail]) => (
              <li key={step}>
                <b>{step}</b>
                <span>{detail}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="also wrap">
          <h2 className="rv">{copy.also}</h2>
          <div className="tiles-2">
            <div className="tile apps rv">
              <h3>{copy.apps}</h3>
              <p>{copy.appsNote}</p>
              <Image src={`/landing/app-salon-${lang}.webp`} alt="" width={547} height={1144} />
              <Image src={`/landing/app-fit-${lang}.webp`} alt="" width={547} height={1144} />
              <Image src={`/landing/app-map-${lang}.webp`} alt="" width={547} height={1144} />
            </div>
            <div className="tile vid rv">
              <h3>{copy.videos}</h3>
              <p>{copy.videosNote}</p>
              <video
                src={`/landing/reel-${lang}.mp4`}
                poster={`/landing/reel-${lang}.webp`}
                muted
                loop
                playsInline
                preload="none"
                aria-hidden
                tabIndex={-1}
              />
            </div>
          </div>
        </section>

        <section className="finish wrap">
          <div>
            <h2 className="rv">{copy.offer}</h2>
            <div className="cta rv">
              <a className="btn main" {...whatsapp}>
                {copy.write}
              </a>
            </div>
          </div>
          <div className="trio rv" data-s="trio" aria-hidden>
            <TableStands rows={qr} />
          </div>
        </section>
      </main>

      {/* "/" is the address on file with the payment side, so the policies are
          linked from here: one nothing links to is one a reviewer cannot find. */}
      <footer className="foot wrap">
        <b>{copy.by}</b>
        <a href={INSTAGRAM} target="_blank" rel="noreferrer">
          Instagram
        </a>
        <Link href="/terms" prefetch={false}>
          {copy.terms}
        </Link>
        <Link href="/privacy" prefetch={false}>
          {copy.privacy}
        </Link>
      </footer>
    </div>
  );
}
