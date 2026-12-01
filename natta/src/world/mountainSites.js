// ⛰️ أماكن جبل الهيبة (بلا رسم): تخطيط «ساحة الچنار» على كتف الجبل، و«قمة الهيبة» — نفس البيانات للمحاكاة (العوائق والتفاعلات) وللرسم.
// ساحة الچنار: مصطبة دائرية (~27 م) بمستوى الطريق، بلاط حجر، سور حجر واطي (إطلالة على الوادي)، چايخانة حجر بسقف خشب وظلة،
// عين ماء بحوض حجر بالنص، مصاطب خشب، فوانيس، تلسكوب على الحافة، وموقف يم الطريق — وخمس چنارات كبيرة تضلّل الساحة.
// القمة: صخرة القمة ورجم حجر وعلم، ولوحة الارتفاع، ومصاطب حجر، وصخور على الحافة — والنص فاضي للسلّة.

export function mountainSites(M, H) {
  const out = { plaza: null, summit: null, coll: [] };
  const P = M.plaza;
  if (P) {
    const f = P.face, fx = Math.cos(f), fz = Math.sin(f), sx = -fz, sz = fx; // f: من نص الساحة صوب الطريق
    const at = (u, v) => ({ x: P.x + fx * u + sx * v, z: P.z + fz * u + sz * v }); // u: صوب الطريق، v: يمين
    const pol = (a, r) => at(Math.cos(a) * r, Math.sin(a) * r); // a=0 صوب الطريق
    const R = P.r, y = P.y;
    const L = { x: P.x, z: P.z, y, r: R, face: f, at, pol };
    L.open = 0.62; // فتحة السور صوب الطريق (± زاوية)
    L.tea = { ...pol(Math.PI + 0.55, R - 7.5), w: 7.2, d: 4.6, h: 3.1 }; L.tea.rot = Math.atan2(P.z - L.tea.z, P.x - L.tea.x); // وجهها للنص
    L.fountain = { ...at(-1.5, -3), r: 2.3 };
    L.scope = { ...pol(Math.PI - 0.55, R - 1.6) }; L.scope.yaw = Math.atan2(L.scope.z - P.z, L.scope.x - P.x); // صوب الوادي
    L.benches = [Math.PI - 1.35, Math.PI - 0.95, Math.PI + 1.25, -1.95, 1.9, Math.PI].map((a, i) => ({ ...pol(a, i === 5 ? R - 2.6 : R - 4.8), rot: a + Math.PI }));
    L.lamps = [-1.3, -2.2, 2.25, 1.35, Math.PI - 1.0, Math.PI + 1.0, Math.PI - 0.3, Math.PI + 0.3].map((a) => pol(a, R - 1.2));
    L.parking = [-1, 0, 1].map((k) => ({ ...at(R - 7, k * 3.3 + 7.5), rot: f }));
    L.sign = { ...pol(L.open + 0.12, R + 1.5) };
    L.guests = [{ ...pol(Math.PI + 0.25, R - 11.5), look: 'tea' }, { ...pol(Math.PI + 0.85, R - 11.8), look: 'tea' }, { ...pol(Math.PI + 0.55, R - 12.8), look: 'tea' }];
    L.inter = [
      { id: 'tea', x: L.tea.x + Math.cos(L.tea.rot) * 3.6, z: L.tea.z + Math.sin(L.tea.rot) * 3.6, r: 2.6, label: '☕ اشرب استكان شاي' },
      { id: 'scope', x: L.scope.x - Math.cos(L.scope.yaw) * 1.1, z: L.scope.z - Math.sin(L.scope.yaw) * 1.1, r: 1.9, label: '🔭 باوع بالتلسكوب' },
      { id: 'fountain', x: L.fountain.x, z: L.fountain.z, r: L.fountain.r + 1.3, label: '💧 اشرب من العين' },
    ];
    // العوائق
    const C = out.coll;
    { const t = L.tea, c = Math.cos(t.rot), s = Math.sin(t.rot); C.push({ x: t.x, z: t.z, box: 1, c, s, hw: t.d / 2, hd: t.w / 2, tall: 1 }); }
    C.push({ x: L.fountain.x, z: L.fountain.z, r: L.fountain.r, tall: 0 });
    C.push({ x: L.scope.x, z: L.scope.z, r: 0.3 });
    for (const b of L.benches) C.push({ x: b.x, z: b.z, r: 0.75 });
    for (const l of L.lamps) C.push({ x: l.x, z: l.z, r: 0.15 });
    const nW = Math.round((2 * Math.PI * R) / 1.3);
    L.wall = [];
    for (let i = 0; i < nW; i++) { const a = (i / nW) * 2 * Math.PI - Math.PI; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < L.open) continue; const p = pol(a, R - 0.3); L.wall.push({ ...p, a }); C.push({ x: p.x, z: p.z, r: 0.42, wall: 1 }); }
    out.plaza = L;
  }
  { // 🏔️ القمة
    const RP = M.RP, y = M.HS, at = (a, r) => ({ x: M.x + Math.cos(a) * r, z: M.z + Math.sin(a) * r });
    const S = { x: M.x, z: M.z, y, r: RP };
    S.cairn = { ...at(-2.4, 10.5), r: 1.9 }; // رجم حجر وعلم (بعيد عن مكان السلّة)
    S.rock = { ...at(-2.0, 15.5), r: 3.2 }; // صخرة القمة
    S.plaque = { ...at(-2.75, 9.2) }; S.plaque.rot = Math.atan2(M.z - S.plaque.z, M.x - S.plaque.x);
    S.benches = [2.3, 3.0, -0.9].map((a) => ({ ...at(a, RP - 4), rot: a + Math.PI }));
    S.boulders = []; for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI + 0.13 * Math.sin(k * 7), r = RP + 2 + (k % 3) * 1.5; S.boulders.push({ ...at(a, r), s: 1.2 + ((k * 37) % 10) / 6, rot: k * 1.7 }); }
    const C = out.coll; C.push({ x: S.cairn.x, z: S.cairn.z, r: S.cairn.r, tall: 1 }, { x: S.rock.x, z: S.rock.z, r: S.rock.r, tall: 1 });
    for (const b of S.benches) C.push({ x: b.x, z: b.z, r: 0.75 });
    out.summit = S;
  }
  return out;
}
