import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ORGS, MY_ORG } from './data.js';

const dark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches;
const TILES = (isDark) =>
  `https://{s}.basemaps.cartocdn.com/${isDark ? 'dark_all' : 'rastertiles/voyager'}/{z}/{x}/{y}{r}.png`;
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pin(kind, rank) {
  if (kind === 'me') {
    return L.divIcon({
      className: '',
      html: '<div class="pin pin-me"><img src="/logo-icon.png" alt=""></div>',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });
  }
  if (kind === 'hit') {
    return L.divIcon({ className: '', html: `<div class="pin pin-hit">${rank}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  }
  return L.divIcon({ className: '', html: '<div class="pin pin-dim"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });
}

// Real street map of the sample nonprofits. Matched orgs get numbered orange pins and a route from you.
export default function OrgMap({ hits = [] }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    const me = ORGS[MY_ORG];
    const m = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([me.lat, me.lng], 12);
    const tiles = L.tileLayer(TILES(dark()), { attribution: ATTR, maxZoom: 19, subdomains: 'abcd' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onTheme = () => tiles.setUrl(TILES(mq.matches));
    mq?.addEventListener?.('change', onTheme);

    // Keeps the map sized right when its tab is hidden and shown again.
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);

    return () => {
      ro.disconnect();
      mq?.removeEventListener?.('change', onTheme);
      m.remove();
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const me = ORGS[MY_ORG];
    const pts = [[me.lat, me.lng]];

    Object.entries(ORGS).forEach(([id, o]) => {
      if (id === MY_ORG) return;
      const rank = hits.indexOf(id);
      if (rank >= 0) {
        L.polyline([[me.lat, me.lng], [o.lat, o.lng]], { color: '#ff7a1a', weight: 4, dashArray: '8 8', opacity: 0.9 }).addTo(g);
        pts.push([o.lat, o.lng]);
      }
      const marker = L.marker([o.lat, o.lng], { icon: pin(rank >= 0 ? 'hit' : 'dim', rank + 1), zIndexOffset: rank >= 0 ? 500 : 0 })
        .bindPopup(`<b>${esc(o.n)}</b><br>${esc(o.t)} · ${o.d} mi<br><span class="pop-needs">Needs: ${esc(o.needs.join('; '))}</span>`)
        .addTo(g);
      if (rank >= 0) marker.bindTooltip(esc(o.s), { permanent: true, direction: 'right', offset: [14, 0], className: 'pin-label' });
    });

    L.marker([me.lat, me.lng], { icon: pin('me'), zIndexOffset: 1000 })
      .bindTooltip('You', { permanent: true, direction: 'left', offset: [-20, 0], className: 'pin-label' })
      .addTo(g);

    if (pts.length > 1) m.fitBounds(pts, { padding: [50, 50], maxZoom: 14 });
    else m.setView([me.lat, me.lng], 12);
  }, [hits.join(',')]);

  return <div className="map" ref={box} role="region" aria-label="Map of nearby nonprofits" />;
}
