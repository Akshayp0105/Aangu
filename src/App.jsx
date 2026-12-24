import { useEffect, useMemo, useState } from "react";
import GiftCard3D from "./components/GiftCard3D.jsx";
import portraitImg from "./assets/portrait.png";

const MESSAGE_SEGMENTS = [
  {
    key: "s1",
    className: "card-message__stanza",
    text: "A little tough from the outside,\nbut I know you're soft inside.",
  },
  {
    key: "s2",
    className: "card-message__stanza",
    text: "You may not always show it,\nbut your kindness finds its way through,\nand that's what makes you special.",
  },
  {
    key: "s3",
    className: "card-message__stanza",
    text: "I hope your days are as warm\nas the heart you try to hide,\nand the new year brings you\nevery reason to smile.",
  },
  {
    key: "greeting",
    className: "card-message__greeting",
    text: "Merry Christmas & Happy New Year 🎄",
  },
  {
    key: "verse",
    className: "card-message__verse",
    text: "Ruth 1:16",
  },
  {
    key: "quote",
    className: "card-message__verse-quote",
    text: "“Where you go, I will go.”",
  },
  {
    key: "signature",
    className: "card-message__signature",
    text: "by Akshay",
  },
];

const CHAR_DELAY_MS = 28;
const SEGMENT_PAUSE_MS = 220;
const POST_TYPE_HOLD_MS = 1200;

function renderWithTypedSplit(fullChars, typedLen, showCursor) {
  const text = fullChars.join("");
  const lines = text.split("\n");
  let offset = 0;

  return lines.map((line, idx) => {
    const lineChars = Array.from(line);
    const lineStart = offset;
    const lineEnd = offset + lineChars.length;
    offset = lineEnd + 1; // +1 for the '\n'

    const visibleEnd = Math.max(0, Math.min(lineChars.length, typedLen - lineStart));
    const visiblePart = lineChars.slice(0, visibleEnd).join("");
    const hiddenPart = lineChars.slice(visibleEnd).join("");

    const cursorHere =
      showCursor && typedLen >= lineStart && (typedLen <= lineEnd || idx === lines.length - 1);

    return (
      <span key={idx}>
        {visiblePart}
        {cursorHere ? (
          <span className="typing-cursor" aria-hidden="true">
            |
          </span>
        ) : null}
        {hiddenPart ? <span className="typing-hidden">{hiddenPart}</span> : null}
        {idx < lines.length - 1 ? <br /> : null}
      </span>
    );
  });
}

function TypedCardMessage({ onComplete }) {
  const segmentChars = useMemo(
    () => MESSAGE_SEGMENTS.map((seg) => Array.from(seg.text)),
    []
  );
  const totalChars = useMemo(
    () => segmentChars.reduce((sum, arr) => sum + arr.length, 0),
    [segmentChars]
  );

  const [typedCount, setTypedCount] = useState(0);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (typedCount >= totalChars) {
      setIsDone(true);
      const holdTimer = window.setTimeout(() => {
        onComplete?.();
      }, POST_TYPE_HOLD_MS);
      return () => window.clearTimeout(holdTimer);
    }

    // Determine if we just finished a segment so we can add a brief natural pause
    let running = 0;
    let isSegmentEnd = false;
    for (let i = 0; i < segmentChars.length - 1; i++) {
      running += segmentChars[i].length;
      if (typedCount === running) {
        isSegmentEnd = true;
        break;
      }
    }

    const delay = typedCount === 0 ? 350 : isSegmentEnd ? SEGMENT_PAUSE_MS : CHAR_DELAY_MS;
    const timer = window.setTimeout(() => {
      setTypedCount((prev) => prev + 1);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [typedCount, totalChars, segmentChars, onComplete]);

  // Split typedCount across segments
  let remaining = typedCount;
  const visibleSlices = segmentChars.map((chars) => {
    const take = Math.max(0, Math.min(chars.length, remaining));
    remaining -= take;
    return chars.slice(0, take);
  });

  // Active segment index for placing the blinking cursor
  let activeIndex = visibleSlices.findIndex(
    (slice, i) => slice.length < segmentChars[i].length
  );
  if (activeIndex === -1) activeIndex = segmentChars.length - 1;

  const renderSegment = (seg, idx) => {
    const slice = visibleSlices[idx];
    const showCursor = !isDone && idx === activeIndex;
    return (
      <p key={seg.key} className={seg.className}>
        {renderWithTypedSplit(segmentChars[idx], slice.length, showCursor)}
      </p>
    );
  };

  return (
    <div className="card-message" aria-live="polite">
      {MESSAGE_SEGMENTS.slice(0, 4).map((seg, i) => renderSegment(seg, i))}
      <div className="card-message__verse-group">
        {renderSegment(MESSAGE_SEGMENTS[4], 4)}
        {renderSegment(MESSAGE_SEGMENTS[5], 5)}
      </div>
      {renderSegment(MESSAGE_SEGMENTS[6], 6)}
    </div>
  );
}

export default function App() {
  const [autoRotate, setAutoRotate] = useState(false);

  return (
    <GiftCard3D
      initialAngle={180}
      autoRotate={autoRotate}
      front={
        <div className="card-portrait-wrap">
          <p className="card-name">AANGELA BINU</p>
          {/* Subtle lower-lip highlight to give a pressed/engraved relief feel */}
          <img
            src={portraitImg}
            alt=""
            aria-hidden="true"
            className="card-portrait card-portrait--highlight"
            draggable={false}
          />
          <img
            src={portraitImg}
            alt="Gift card portrait"
            className="card-portrait card-portrait--engraved"
            draggable={false}
          />
        </div>
      }
      back={<TypedCardMessage onComplete={() => setAutoRotate(true)} />}
    />
  );
}
