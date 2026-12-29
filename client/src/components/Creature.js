import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canMove, perform } from './stage';

// The pictures have solid white backgrounds. This clears the white that touches
// the edges and adds a sticker outline, so a creature can stand in a scene.
const cache = new Map();
const BORDER = 7;

function cutOut(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const d = pixels.data;
  const isBlank = (p) => d[p * 4 + 3] < 20 || Math.min(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]) >= 244;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const visit = (p) => { if (!seen[p] && isBlank(p)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x += 1) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w;
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < w * (h - 1)) visit(p + w);
  }
  let [left, top, right, bottom] = [w, h, 0, 0];
  for (let p = 0; p < w * h; p += 1) {
    if (seen[p]) {
      d[p * 4 + 3] = 0;
    } else {
      const x = p % w;
      const y = (p - x) / w;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return null;
  ctx.putImageData(pixels, 0, 0);

  const out = document.createElement('canvas');
  out.width = right - left + 1 + BORDER * 2;
  out.height = bottom - top + 1 + BORDER * 2;
  const o = out.getContext('2d');
  for (let i = 0; i < 20; i += 1) {
    const angle = (i / 20) * Math.PI * 2;
    o.drawImage(work, BORDER - left + Math.cos(angle) * (BORDER - 1), BORDER - top + Math.sin(angle) * (BORDER - 1));
  }
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#fff';
  o.fillRect(0, 0, out.width, out.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(work, BORDER - left, BORDER - top);
  return out;
}

function load(file) {
  if (!cache.has(file)) {
    const url = `${process.env.PUBLIC_URL}/pokemon-images/${file}`;
    const entry = { src: null, art: null };
    entry.promise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { entry.art = cutOut(img); entry.src = entry.art ? entry.art.toDataURL() : url; resolve(entry); };
      img.onerror = () => { entry.src = url; resolve(entry); };
      img.src = url;
    });
    cache.set(file, entry);
  }
  return cache.get(file);
}

function Moving({ image, art, alt, leapAfter }) {
  const ref = useRef(null);
  useLayoutEffect(() => perform(ref.current, image, art, leapAfter), [image, art, leapAfter]);
  return <canvas ref={ref} className="creature is-moving" role="img" aria-label={alt} />;
}

// `moving` brings the picture to life (see stage.js), for the big moments. Its
// first leap comes after `leapAfter` seconds.
export default function Creature({ image, alt = '', moving, leapAfter = 1 }) {
  const [shown, setShown] = useState(() => load(image));
  useEffect(() => {
    let live = true;
    load(image).promise.then((ready) => { if (live) setShown({ ...ready }); });
    return () => { live = false; };
  }, [image]);
  if (!shown.src) return null;
  if (moving && shown.art && canMove()) return <Moving image={image} art={shown.art} alt={alt} leapAfter={leapAfter} />;
  return <img className="creature" src={shown.src} alt={alt} draggable="false" />;
}
