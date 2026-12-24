import { useEffect, useMemo, useRef, useState } from "react";
import "./GiftCard3D.css";

const DEFAULT_DEPTH_PX = 14;
const DEFAULT_SLICE_COUNT = 13;
const DEFAULT_SPEED_DEG_PER_SEC = 18; // 20s per full 360deg rotation (slow & readable)
const EDGE_LABEL_TEXT = "Aangu";
const EDGE_LABEL_COUNT = 9;
const DRAG_SENSITIVITY_DEG_PER_PX = 0.5;
const INERTIA_DAMPING = 4.5; // higher = faster settle back to auto-rotation
const TAP_MOVE_THRESHOLD_PX = 8;
const DOUBLE_TAP_MS = 320;
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.2;

export default function GiftCard3D({
  front = null,
  back = null,
  depth = DEFAULT_DEPTH_PX,
  sliceCount = DEFAULT_SLICE_COUNT,
  speedDegPerSec = DEFAULT_SPEED_DEG_PER_SEC,
  initialAngle = 0,
  autoRotate = true,
}) {
  const wrapperRef = useRef(null);
  const cardRef = useRef(null);
  const frontRef = useRef(null);
  const backRef = useRef(null);
  const shadowRef = useRef(null);

  const angleRef = useRef(initialAngle);
  const lastTimeRef = useRef(null);
  const isHoldingRef = useRef(false);
  const isLockedPausedRef = useRef(false);
  const autoRotateRef = useRef(autoRotate);
  const zoomRef = useRef(1);
  const lastTapTimeRef = useRef(0);

  const pointersRef = useRef(new Map());
  const dragPointerIdRef = useRef(null);
  const downPosRef = useRef({ x: 0, y: 0 });
  const totalMoveRef = useRef(0);
  const lastPointerXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const pinchStartDistRef = useRef(null);
  const pinchStartZoomRef = useRef(1);

  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const edgeSlices = useMemo(() => {
    return Array.from({ length: sliceCount }, (_, idx) => {
      const t = (idx + 1) / (sliceCount + 1);
      const z = -depth / 2 + t * depth;
      return z.toFixed(2);
    });
  }, [depth, sliceCount]);

  useEffect(() => {
    const applyZoom = (nextZoom, smooth = false) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
      zoomRef.current = clamped;
      if (wrapperRef.current) {
        wrapperRef.current.classList.toggle("is-zoom-smooth", smooth);
        wrapperRef.current.style.setProperty("--zoom-scale", clamped.toFixed(3));
      }
    };

    const getPinchDistance = () => {
      const pts = Array.from(pointersRef.current.values());
      if (pts.length < 2) return 0;
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      return Math.hypot(dx, dy);
    };

    const updateVisuals = (deg) => {
      const rad = (deg * Math.PI) / 180;
      const cosVal = Math.cos(rad);
      const sinVal = Math.sin(rad);

      const tiltX = 4 + Math.sin(rad * 0.5) * 2;
      const floatY = Math.sin(rad) * 4;

      if (cardRef.current) {
        cardRef.current.style.transform = `translateY(${floatY.toFixed(2)}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${deg.toFixed(2)}deg)`;
      }

      if (frontRef.current) {
        frontRef.current.style.setProperty("--sheen-offset", `${(sinVal * 42).toFixed(1)}%`);
      }

      if (backRef.current) {
        backRef.current.style.setProperty("--sheen-offset", `${(-sinVal * 42).toFixed(1)}%`);
      }

      if (shadowRef.current) {
        const shadowScale = 0.28 + Math.abs(cosVal) * 0.72;
        const shadowOpacity = 0.45 + Math.abs(cosVal) * 0.55;
        shadowRef.current.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
        shadowRef.current.style.opacity = shadowOpacity.toFixed(3);
      }
    };

    const syncPausedUI = () => {
      setIsPaused(isHoldingRef.current || isLockedPausedRef.current);
    };

    const handlePointerDown = (event) => {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointersRef.current.size === 2) {
        // Begin pinch-to-zoom (automatically locks rotation paused)
        isLockedPausedRef.current = true;
        pinchStartDistRef.current = getPinchDistance();
        pinchStartZoomRef.current = zoomRef.current;
        dragPointerIdRef.current = null;
        velocityRef.current = 0;
        syncPausedUI();
        return;
      }

      if (pointersRef.current.size === 1) {
        dragPointerIdRef.current = event.pointerId;
        downPosRef.current = { x: event.clientX, y: event.clientY };
        totalMoveRef.current = 0;
        lastPointerXRef.current = event.clientX;
        lastMoveTimeRef.current = performance.now();
        velocityRef.current = 0;
        isHoldingRef.current = true;
        syncPausedUI();
      }
    };

    const handlePointerMove = (event) => {
      if (!pointersRef.current.has(event.pointerId)) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      // Two-finger pinch zoom (allowed while paused/zoomed)
      if (pointersRef.current.size >= 2 && pinchStartDistRef.current) {
        const dist = getPinchDistance();
        if (dist > 0) {
          const factor = dist / pinchStartDistRef.current;
          applyZoom(pinchStartZoomRef.current * factor, false);
        }
        return;
      }

      if (event.pointerId !== dragPointerIdRef.current) return;

      const now = performance.now();
      const dx = event.clientX - lastPointerXRef.current;
      const dy = event.clientY - downPosRef.current.y;
      totalMoveRef.current = Math.max(
        totalMoveRef.current,
        Math.hypot(event.clientX - downPosRef.current.x, dy)
      );

      const dt = Math.max((now - lastMoveTimeRef.current) / 1000, 0.008);
      lastPointerXRef.current = event.clientX;
      lastMoveTimeRef.current = now;

      const deltaDeg = dx * DRAG_SENSITIVITY_DEG_PER_PX;
      angleRef.current += deltaDeg;
      velocityRef.current = velocityRef.current * 0.4 + (deltaDeg / dt) * 0.6;

      updateVisuals(angleRef.current);
    };

    const handlePointerUp = (event) => {
      const wasActive = pointersRef.current.has(event.pointerId);
      pointersRef.current.delete(event.pointerId);

      if (pointersRef.current.size < 2) {
        pinchStartDistRef.current = null;
      }

      if (!wasActive) return;

      if (event.pointerId === dragPointerIdRef.current) {
        dragPointerIdRef.current = null;
        isHoldingRef.current = false;

        const isTap = totalMoveRef.current < TAP_MOVE_THRESHOLD_PX;
        if (isTap) {
          velocityRef.current = 0;
          const now = performance.now();
          if (now - lastTapTimeRef.current < DOUBLE_TAP_MS) {
            // Double click/tap -> reset zoom and resume auto-rotation
            lastTapTimeRef.current = 0;
            isLockedPausedRef.current = false;
            applyZoom(1, true);
          } else {
            // Single click/tap -> pause rotation so the user can zoom & inspect
            lastTapTimeRef.current = now;
            isLockedPausedRef.current = true;
          }
        } else {
          // Released after dragging
          const idleMs = performance.now() - lastMoveTimeRef.current;
          if (idleMs > 90 || isLockedPausedRef.current) {
            velocityRef.current = 0;
          } else {
            velocityRef.current = Math.max(-540, Math.min(540, velocityRef.current));
          }
        }

        syncPausedUI();
      } else if (pointersRef.current.size === 0) {
        isHoldingRef.current = false;
        syncPausedUI();
      }
    };

    const handleWheel = (event) => {
      // Allow smooth wheel zoom when the card is paused (clicked once)
      if (!isLockedPausedRef.current) return;
      event.preventDefault();
      const delta = -event.deltaY * 0.0022;
      applyZoom(zoomRef.current + delta, false);
    };

    const handleBlur = () => {
      pointersRef.current.clear();
      dragPointerIdRef.current = null;
      pinchStartDistRef.current = null;
      isHoldingRef.current = false;
      velocityRef.current = 0;
      syncPausedUI();
    };

    const handleContextMenu = (event) => {
      event.preventDefault();
    };

    const cardEl = cardRef.current;
    if (!cardEl) return undefined;

    cardEl.addEventListener("pointerdown", handlePointerDown);
    cardEl.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("blur", handleBlur);
    cardEl.addEventListener("contextmenu", handleContextMenu);

    let frameId = 0;
    updateVisuals(angleRef.current);

    const animate = (timestamp) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }

      const deltaSec = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      if (!isHoldingRef.current && !isLockedPausedRef.current) {
        const safeDelta = Math.min(deltaSec, 0.1);
        const v = velocityRef.current;

        if (Math.abs(v) > 1) {
          angleRef.current += v * safeDelta;
          velocityRef.current = v * Math.exp(-INERTIA_DAMPING * safeDelta);
        } else if (autoRotateRef.current) {
          velocityRef.current = 0;
          angleRef.current += speedDegPerSec * safeDelta;
        } else {
          velocityRef.current = 0;
        }

        updateVisuals(angleRef.current);
      }

      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      cardEl.removeEventListener("pointerdown", handlePointerDown);
      cardEl.removeEventListener("wheel", handleWheel);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("blur", handleBlur);
      cardEl.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [speedDegPerSec]);

  return (
    <main
      className={`stage${isPaused ? " is-paused" : ""}`}
      aria-label="3D rotating gift card. Click once to pause and zoom, drag to rotate, double-click to resume."
    >
      <div className="card-slot">
        <div className="card-wrapper" ref={wrapperRef}>
          <div
            className="card-3d"
            ref={cardRef}
            style={{ "--card-depth": `${depth}px` }}
          >
            {edgeSlices.map((z, index) => (
              <div
                key={index}
                className="card-edge-slice"
                aria-hidden="true"
                style={{ transform: `translateZ(${z}px)` }}
              />
            ))}

            <div className="card-face card-face--front" ref={frontRef}>
              <div className="card-sheen" aria-hidden="true" />
              <div className="card-content">{front}</div>
            </div>

            <div className="card-face card-face--back" ref={backRef}>
              <div className="card-sheen" aria-hidden="true" />
              <div className="card-content">{back}</div>
            </div>

            <div className="card-side-edge card-side-edge--left" aria-hidden="true">
              {Array.from({ length: EDGE_LABEL_COUNT }, (_, idx) => (
                <span key={idx} className="card-side-edge__text">
                  {EDGE_LABEL_TEXT}
                </span>
              ))}
            </div>

            <div className="card-side-edge card-side-edge--right" aria-hidden="true">
              {Array.from({ length: EDGE_LABEL_COUNT }, (_, idx) => (
                <span key={idx} className="card-side-edge__text">
                  {EDGE_LABEL_TEXT}
                </span>
              ))}
            </div>
          </div>

          <div className="card-shadow" ref={shadowRef} aria-hidden="true" />
        </div>
      </div>
    </main>
  );
}
