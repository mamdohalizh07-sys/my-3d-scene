"use client";

/** Shown when the root layout itself fails, usually because the database is unreachable. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ background: "#050409", color: "#efedf8", fontFamily: "system-ui", display: "grid", placeContent: "center", minHeight: "100vh", textAlign: "center", margin: 0 }}>
        <h1>ODDLY</h1>
        <p>تعذّر الاتصال بالخادم. حاول بعد قليل.</p>
        <p dir="ltr">We could not reach the server. Try again shortly.</p>
        <button onClick={reset} style={{ padding: "12px 24px", background: "#7442f5", color: "#fff", border: 0, borderRadius: 6, font: "inherit" }}>حاول مرة أخرى / Try again</button>
      </body>
    </html>
  );
}
