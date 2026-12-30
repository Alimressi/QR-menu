"use client";

import { ArrowDown, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, Fragment, type MouseEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DarkPhone, PhoneScreens, QrCode, type QrRows, TableStands } from "./art";
import { COPY, LANGS, type Lang, isLang } from "./copy";
import { type Scene, createScene } from "./scene";

// wa.me wants the number bare — no plus, no spaces.
const WHATSAPP = "https://wa.me/994777171131";
const INSTAGRAM = "https://www.instagram.com/alimran.ask/";
const DEMO = "/lumiere";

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

/** The visitor left for the menu from the first screen. Coming back, they have
    seen what the code does: the page moves on by itself, and so shows that it
    goes on. Kept in memory only, like everything here. */
let sawTheMenu = false;

/* ---------- pieces ---------- */

function LanguageButtons({ value, onChange }: { value: Lang; onChange: (lang: Lang) => void }) {
  return LANGS.map((lang) => (
    <button key={lang} type="button" lang={lang} aria-pressed={lang === value} onClick={() => onChange(lang)}>
      {lang.toUpperCase()}
    </button>
  ));
}

function Mark() {
  return (
    <span className="mark" aria-hidden>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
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

    // A moment to recognise the page. Whoever scrolls first is left alone.
    const goOn = () => {
      if (!sawTheMenu) return;
      sawTheMenu = false;
      if (window.scrollY < window.innerHeight * 0.2) created.next();
    };
    let timer = setTimeout(goOn, 900);
    const cameBack = (event: PageTransitionEvent) => {
      if (event.persisted) timer = setTimeout(goOn, 900);
    };
    window.addEventListener("pageshow", cameBack);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", cameBack);
      created.destroy();
      scene.current = null;
    };
  }, [qr]);

  // Longer words take more lines, and the phone stands under the words.
  useEffect(() => {
    scene.current?.relayout();
  }, [lang]);

  // The menu takes a moment to arrive, longer on a phone's network. The code
  // answers the tap at once and turns into the menu while the real one loads.
  const router = useRouter();
  const [opening, setOpening] = useState(false);

  const openDemo = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (opening) return;

    setOpening(true);
    router.prefetch(DEMO);
    await scene.current?.open(event.clientX, event.clientY);
    sawTheMenu = true;
    router.push(DEMO);
  };

  useEffect(() => {
    if (!opening) return;
    const giveUp = () => {
      scene.current?.close();
      setOpening(false);
    };
    // No answer, or the page brought back as it was left: show the code again.
    const timer = setTimeout(() => {
      sawTheMenu = false;
      giveUp();
    }, 12_000);
    window.addEventListener("pageshow", giveUp);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", giveUp);
    };
  }, [opening]);

  // The demo is a few kilobytes: once the page has settled, bring it along, so
  // that a tap waits for the animation and not for the network.
  useEffect(() => {
    const timer = setTimeout(() => router.prefetch(DEMO), 2000);
    return () => clearTimeout(timer);
  }, [router]);

  const demo = {
    href: DEMO,
    prefetch: false,
    onPointerDown: () => router.prefetch(DEMO),
    onClick: openDemo,
  };

  const whatsapp = (greeting = copy.greeting) => ({
    href: `${WHATSAPP}?text=${encodeURIComponent(greeting)}`,
    target: "_blank",
    rel: "noreferrer",
  });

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
      <i className="ruler" data-s="ruler" aria-hidden />

      <header className="nav" data-s="nav">
        <a className="brand" href="#top" aria-label="QR Menu">
          <Mark />
          <span className="bt">QR Menu</span>
        </a>
        <div className="right">
          <div className="langs">
            <LanguageButtons value={lang} onChange={writeLanguage} />
          </div>
          <a className="btn main" {...whatsapp()}>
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
            <div className="bez" data-s="bezel" aria-hidden>
              <DarkPhone />
            </div>
            <div className="flood" data-s="flood" />
            <canvas className="tiles" data-s="tiles" aria-hidden />
            <div className="scr" data-s="screen-frame" aria-hidden>
              <PhoneScreens />
            </div>
            <div className="stands" data-s="stands" aria-hidden>
              <TableStands rows={qr} />
            </div>

            <Link className="qrlink" data-s="code-link" aria-label={copy.tapCode} {...demo} />
            <p className="cap" data-s="caption" role="status">
              {opening ? (
                <span className="busy">
                  <Mark />
                  {copy.opening}
                </span>
              ) : (
                <>
                  <span className="wide">{copy.pointCamera}</span>
                  <span className="narrow">{copy.tapCode}</span>
                </>
              )}
            </p>

            <button className="more" type="button" data-s="more" onClick={() => scene.current?.next()}>
              {copy.below}
              <ArrowDown size={18} strokeWidth={2.4} aria-hidden />
            </button>

            <div className="copy first" data-s="words-0">
              <h1>{copy.title}</h1>
              <p className="sub">{copy.lead}</p>
              <div className="cta">
                <a className="btn main" {...whatsapp()}>
                  {copy.write}
                </a>
                <Link className="btn line" {...demo}>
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

        <section className="how wrap" data-s="how">
          <h2>{copy.how}</h2>
          <ol>
            {/* The scene fills these rows with ink, so another language must not replace them. */}
            {copy.steps.map(([step, detail], i) => (
              <li key={i}>
                <b>{step}</b>
                <span>{detail}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="sites">
          <div className="zoom" data-s="sites">
            <div className="pin">
              <div className="words" data-s="sites-words">
                <h2>{copy.sites}</h2>
                <p className="sub">{copy.sitesNote}</p>
                <ol data-s="levels">
                  {copy.levels.map(([name, detail], i) => (
                    <li key={i}>
                      <button type="button" onClick={() => scene.current?.zoom(i)}>
                        <b>{name}</b>
                        <span>{detail}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
              <canvas
                className="wall"
                data-s="wall"
                data-lang={lang}
                role="img"
                aria-label={copy.sitesPicture}
              />
            </div>
          </div>
          <div className="ask wrap">
            <a className="write" {...whatsapp(copy.sitesGreeting)}>
              <span>{copy.sitesAsk}</span>
              <i aria-hidden>
                <ArrowUpRight />
              </i>
              {/* At this size it takes two lines on a phone: keep "in WhatsApp" whole. */}
              <b>{copy.write.replace(/ (в|on) /, " $1\u00a0").replace("-", "\u2011")}</b>
            </a>
          </div>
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
                data-src={`/landing/reel-${lang}.mp4`}
                poster={`/landing/reel-${lang}.webp`}
                muted
                loop
                playsInline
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
              <a className="btn main" {...whatsapp()}>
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
