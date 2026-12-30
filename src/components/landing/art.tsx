// The still pieces the scroll scene moves around: the phone's screens, the
// table stands and the flat drawing of the QR code.
//
// Coordinates are in the phone's own pixels (393 x 852, an iPhone's screen) and
// the scene scales the whole thing, so nothing here knows about the window.

/** One string of 0s and 1s per row of the code. */
export type QrRows = string[];

function modules(rows: QrRows, keep: (x: number, y: number) => boolean): string {
  let path = "";

  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === "1" && keep(x, y)) path += `M${x} ${y}h1.02v1.02h-1.02z`;
    }
  });

  return path;
}

/** The heart of the top-left finder, painted in the brand's green. */
export const isGreenModule = (x: number, y: number) => x >= 2 && x < 5 && y >= 2 && y < 5;

export function QrCode({ rows, color, accent }: { rows: QrRows; color: string; accent?: string }) {
  const size = rows.length;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" aria-hidden>
      <path fill={color} d={modules(rows, (x, y) => !accent || !isGreenModule(x, y))} />
      {accent && <path fill={accent} d={modules(rows, isGreenModule)} />}
    </svg>
  );
}

function StatusBar({ color }: { color: string }) {
  return (
    <div className="sb" style={{ color }}>
      <b>9:41</b>
      <svg width="66" height="14" viewBox="0 0 66 14" fill={color} aria-hidden>
        <rect y="8" width="3" height="5" rx="1" />
        <rect x="5" y="5.5" width="3" height="7.5" rx="1" />
        <rect x="10" y="3" width="3" height="10" rx="1" />
        <rect x="15" width="3" height="13" rx="1" />
        <rect x="38" y="1" width="23" height="11.5" rx="3.4" fill="none" stroke={color} strokeOpacity=".45" />
        <rect x="40" y="3" width="17" height="7.5" rx="1.8" />
        <path d="M21 5.2a8.6 8.6 0 0 1 12 0l-1.5 1.6a6.3 6.3 0 0 0-9 0zM23.8 8.1a4.6 4.6 0 0 1 6.4 0L27 11.6z" />
      </svg>
    </div>
  );
}

/** The light menu: its body scrolls, its tabs and total change on the way. */
function LightScreen() {
  return (
    <div className="lay lay-light" data-s="screen">
      <div className="im body" data-s="menu-body" />
      {[0, 1, 2].map((i) => (
        <div key={i} className={`im tabs tabs-${i}`} data-s="menu-tabs" hidden />
      ))}
      <div className="top" />
      {[0, 1, 2].map((i) => (
        <div key={i} className={`im total total-${i}`} data-s="menu-total" hidden={i > 0} />
      ))}
      <StatusBar color="#26231d" />
    </div>
  );
}

function ThemedScreen({ theme, color }: { theme: "green" | "red"; color: string }) {
  return (
    <div className={`lay lay-${theme}`} data-s="screen">
      <div className="im body" />
      <div className="im total" />
      <StatusBar color={color} />
    </div>
  );
}

export function PhoneScreens() {
  return (
    <>
      <LightScreen />
      <ThemedScreen theme="green" color="#f6efdc" />
      <ThemedScreen theme="red" color="#3a1208" />
      <LightScreen />
      <div className="isl" />
    </>
  );
}

/** The phone before the menu lands on it. Its top edge alone has to be enough
    to tell that it is a phone. */
export function DarkPhone() {
  return (
    <div className="dark">
      <StatusBar color="#f4f3ee" />
      <div className="isl" />
    </div>
  );
}

const STANDS = [
  { card: "#0f4a37", text: "#e9d9a6", plate: "#f6efdc", code: "#0f3a2b", front: "#0a3526", lip: "#1b6049" },
  { card: "#ee4a22", text: "#fff", plate: "#fff", code: "#3a1208", front: "#a92e0f", lip: "#ff7a52" },
  { card: "#fffdf8", text: "#26231d", plate: "#f1ece0", code: "#26231d", front: "#2f2b24", lip: "#4a4439" },
];

export function TableStands({ rows }: { rows: QrRows }) {
  return STANDS.map((s) => (
    <div key={s.card} className="st" data-s="stand">
      <div>
        <div className="sh" />
        <div className="lip" style={{ background: s.lip }} />
        <div className="cd" style={{ background: s.card, color: s.text }}>
          <div className="nm">Lumière</div>
          <div className="pl" style={{ background: s.plate }}>
            <QrCode rows={rows} color={s.code} />
          </div>
          <div className="cp">
            Menyu
            <br />
            Меню · Menu
          </div>
        </div>
        <div className="front" style={{ background: s.front }} />
      </div>
    </div>
  ));
}
