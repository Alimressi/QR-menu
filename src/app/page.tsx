import { Landing } from "@/components/landing/landing";
import "@/components/landing/landing.css";
import { LEGAL } from "@/lib/legal";
import type { Metadata } from "next";
import { Onest } from "next/font/google";
import QRCode from "qrcode";

// The service's own front door.
//
// Three seconds to say what is being sold, so the first thing on it is the
// product: a real QR code that opens the demo menu when a phone is pointed at
// it. Scroll, and that same code comes apart and becomes the menu.
//
// This file stays on the server and the page stays static: the words are in the
// HTML in Azerbaijani, the code is worked out once at build time, and only the
// scroll scene and the language switch run in the browser. See
// src/components/landing.

const TITLE = "QR Menu - restoranlar üçün QR menyu";
const DESCRIPTION =
  "Restoranınızın üslubunda menyu saytı və eyni dizaynda masaüstü stendlər. Qonaq QR kodu skan edir, menyu telefonda açılır. Həmçinin istənilən miqyaslı saytlar, mobil tətbiqlər və AI videolar.";

export const metadata: Metadata = {
  // absolute: the layout's template would add a second "QR Menu" to it.
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: LEGAL.serviceName,
    locale: "az_AZ",
    alternateLocale: ["ru_RU", "en_US"],
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/landing/og.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/landing/og.jpg"] },
};

// Here rather than in the layout, so the guest menus do not download it.
//
// The words are written three times over: the face has to carry Azerbaijani
// (ə, ğ, ı) and Cyrillic in the same weights, which rules out most of them.
const onest = Onest({
  variable: "--font-display",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

/** Rows of 0s and 1s. 25 modules a side is what the scene's tiles are cut for. */
function demoCode(): string[] {
  const { modules } = QRCode.create(`${LEGAL.siteUrl}/lumiere`, { errorCorrectionLevel: "M" });

  return Array.from({ length: modules.size }, (_, y) =>
    Array.from({ length: modules.size }, (_, x) => (modules.get(y, x) ? "1" : "0")).join(""),
  );
}

export default function Home() {
  return (
    <>
      <Landing qr={demoCode()} fontClass={onest.variable} />
      {/* Without scripts there is no scene: the words simply follow each other. */}
      <noscript>
        <style>{`
          .lp .stage, .lp .pin, .lp .zoom { height: auto; }
          .lp .pin { position: relative; padding: 110px var(--pad) 0; }
          .lp .copy { position: static; width: auto; transform: none; visibility: visible; color: var(--ink); margin-bottom: 64px; }
          .lp .copy.w { color: var(--ink); }
          .lp .copy.w .sub { color: var(--muted); }
          .lp .plate, .lp .qrlink, .lp .cap, .lp .sw, .lp .copy[aria-hidden] { display: none; }
          .lp .sites .pin { padding-top: 0; }
          .lp .sites .words { position: static; width: auto; transform: none; margin-bottom: 40px; }
          .lp .sites li { grid-area: auto; }
          .lp .sites li button { opacity: 1; visibility: visible; }
          .lp .wall { display: none; }
          .lp .rv { opacity: 1; transform: none; }
          .lp .how li { --f: 1; }
        `}</style>
      </noscript>
    </>
  );
}
