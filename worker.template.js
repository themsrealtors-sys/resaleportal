const PAGE = __PAGE__;
const IMG = { 'logo.webp': "__LOGO__", 'hero.webp': "__HERO__" };
const FIELDS = ['name','price','location','config','loading','carpet','floor','age','furnishing','descr'];
const CATS = ['resale', 'commercial', 'fresh'];
const MAXIMG = 4;
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...h } });
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function pbk(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
async function authed(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|; )sid=([a-f0-9]+)/);
  if (!m) return null;
  return await env.DB.prepare('SELECT u.id,u.name,u.email,u.phone,u.designation,u.photo_key,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND COALESCE(u.blocked,0)=0').bind(await sha(m[1]), Date.now()).first();
}
async function startSession(env, uid) {
  const t = rnd(32);
  await env.DB.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await sha(t), uid, Date.now() + 30 * 864e5).run();
  return 'sid=' + t + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000';
}
const signupsOpen = async env => ((await env.DB.prepare("SELECT v FROM settings WHERE k='signups_open'").first())?.v) !== '0';
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const b64 = buf => { let s = '', u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function put(env, f, prefix, kind) {
  if (kind === 'video') throw new Error('Video upload is not available yet.');
  if (!f.type.startsWith('image/')) throw new Error('Unsupported file type.');
  if (f.size > 12e6) throw new Error('File too large.');
  const k = prefix + '/' + rnd(8) + '.' + (EXT[f.type] || 'bin');
  if (env.MEDIA) { await env.MEDIA.put(k, f, { httpMetadata: { contentType: f.type } }); return k; }
  if (f.size > 1.3e6) throw new Error('Photo is too large. Please choose a smaller photo.');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS media(k TEXT PRIMARY KEY,type TEXT,data TEXT,created INTEGER)').run();
  await env.DB.prepare('INSERT INTO media(k,type,data,created) VALUES(?,?,?,?)').bind(k, f.type, b64(await f.arrayBuffer()), Date.now()).run();
  return k;
}
async function delMedia(env, ks) {
  if (!ks.length) return;
  if (env.MEDIA) { await env.MEDIA.delete(ks); return; }
  try { for (const k of ks) await env.DB.prepare('DELETE FROM media WHERE k=?').bind(k).run(); } catch (e) {}
}
const files = (fd, k) => fd.getAll(k).filter(f => typeof f !== 'string' && f.size > 0);
const row = r => ({ ...r, images: JSON.parse(r.images || '[]'), category: r.category || 'resale' });
const SEL = 'SELECT l.*,u.name oname,u.designation odes,u.photo_key ophoto,u.phone ophone,u.email oemail FROM listings l LEFT JOIN users u ON u.id=l.owner_id';
const cat = fd => { const c = String(fd.get('category') || 'resale'); return CATS.includes(c) ? c : 'resale'; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, m = req.method;
    try {
      if (p === '/') return new Response(PAGE, { headers: { 'content-type': 'text/html;charset=utf-8', 'x-content-type-options': 'nosniff' } });
      const im = p.slice(1);
      if (IMG[im]) return new Response(Uint8Array.from(atob(IMG[im]), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=86400' } });
      if (p === '/api/register' && m === 'POST') {
        if (!(await signupsOpen(env))) return J({ error: 'New account creation is paused by the admin.' }, 403);
        const fd = await req.formData(), g = k => String(fd.get(k) || '').trim();
        const email = g('email').toLowerCase(), pw = String(fd.get('password') || '');
        if (!g('name') || !g('phone') || !g('designation') || !/^\S+@\S+\.\S+$/.test(email)) return J({ error: 'Please fill name, a valid email, phone and designation.' }, 400);
        if (pw.length < 8) return J({ error: 'Password must be at least 8 characters.' }, 400);
        if (await env.DB.prepare('SELECT 1 FROM users WHERE email=?').bind(email).first()) return J({ error: 'This email already has a profile. Sign in instead.' }, 409);
        const id = rnd(8), salt = rnd(16);
        let photo = null;
        const ph = files(fd, 'photo')[0];
        if (ph) photo = await put(env, ph, 'u', 'image');
        await env.DB.prepare("INSERT INTO users(id,name,email,phone,designation,photo_key,salt,pass_hash,created,role,blocked) VALUES(?,?,?,?,?,?,?,?,?,'employee',0)").bind(id, g('name'), email, g('phone'), g('designation'), photo, salt, await pbk(pw, salt), Date.now()).run();
        return J({ ok: true }, 200, { 'set-cookie': await startSession(env, id) });
      }
      if (p === '/api/login' && m === 'POST') {
        const b = await req.json(), u = await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(String(b.email || '').trim().toLowerCase()).first();
        if (!u || await pbk(String(b.password || ''), u.salt) !== u.pass_hash) return J({ error: 'Wrong email or password.' }, 401);
        if (u.blocked) return J({ error: 'This account has been blocked. Please contact the admin.' }, 403);
        return J({ ok: true }, 200, { 'set-cookie': await startSession(env, u.id) });
      }
      const me = await authed(req, env);
      if (p === '/api/logout' && m === 'POST') {
        const c = (req.headers.get('cookie') || '').match(/sid=([a-f0-9]+)/);
        if (c) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(c[1])).run();
        return J({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; Max-Age=0' });
      }
      if (p === '/api/me') return J({ me, media: true, signups: await signupsOpen(env) });
      if (!me) return J({ error: 'Please sign in.' }, 401);
      const admin = me.role === 'admin';

      if (p === '/api/password' && m === 'POST') {
        const b = await req.json(), u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(me.id).first();
        if (await pbk(String(b.old || ''), u.salt) !== u.pass_hash) return J({ error: 'Current password is wrong.' }, 400);
        if (String(b.new || '').length < 8) return J({ error: 'New password must be at least 8 characters.' }, 400);
        const salt = rnd(16);
        await env.DB.prepare('UPDATE users SET salt=?,pass_hash=? WHERE id=?').bind(salt, await pbk(String(b.new), salt), me.id).run();
        return J({ ok: true });
      }

      if (p.startsWith('/api/admin/')) {
        if (!admin) return J({ error: 'Admin only.' }, 403);
        if (p === '/api/admin/users' && m === 'GET') return J({ users: (await env.DB.prepare('SELECT id,name,email,phone,designation,photo_key,role,COALESCE(blocked,0) blocked,created FROM users ORDER BY created DESC').all()).results, signups: await signupsOpen(env) });
        if (p === '/api/admin/signups' && m === 'POST') {
          const b = await req.json();
          await env.DB.prepare("INSERT INTO settings(k,v) VALUES('signups_open',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(b.open ? '1' : '0').run();
          return J({ signups: !!b.open });
        }
        const bm = p.match(/^\/api\/admin\/users\/([\w]+)\/block$/);
        if (bm && m === 'POST') {
          const b = await req.json(), t = await env.DB.prepare('SELECT id,role FROM users WHERE id=?').bind(bm[1]).first();
          if (!t) return J({ error: 'User not found.' }, 404);
          if (t.role === 'admin') return J({ error: 'The admin account cannot be blocked.' }, 400);
          await env.DB.prepare('UPDATE users SET blocked=? WHERE id=?').bind(b.blocked ? 1 : 0, t.id).run();
          if (b.blocked) await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(t.id).run();
          return J({ ok: true });
        }
        return J({ error: 'Not found' }, 404);
      }

      if (p.startsWith('/media/')) {
        if (!env.MEDIA) {
          let r = null; try { r = await env.DB.prepare('SELECT type,data FROM media WHERE k=?').bind(decodeURIComponent(p.slice(7))).first(); } catch (e) {}
          if (!r) return new Response('Not found', { status: 404 });
          const bin = Uint8Array.from(atob(r.data), c => c.charCodeAt(0));
          return new Response(bin, { headers: { 'content-type': r.type, 'cache-control': 'private, max-age=86400' } });
        }
        const o = await env.MEDIA.get(decodeURIComponent(p.slice(7)), { range: req.headers });
        if (!o) return new Response('Not found', { status: 404 });
        const h = new Headers(); o.writeHttpMetadata(h);
        h.set('etag', o.httpEtag); h.set('accept-ranges', 'bytes'); h.set('cache-control', 'private, max-age=3600');
        if (o.range) {
          const r = o.range; let s, e;
          if ('suffix' in r) { s = o.size - r.suffix; e = o.size - 1; } else { s = r.offset || 0; e = r.length != null ? s + r.length - 1 : o.size - 1; }
          h.set('content-range', 'bytes ' + s + '-' + e + '/' + o.size);
          return new Response(o.body, { status: 206, headers: h });
        }
        return new Response(o.body, { headers: h });
      }

      if (p === '/api/listings' && m === 'GET') return J({ listings: (await env.DB.prepare(SEL + ' ORDER BY l.updated DESC').all()).results.map(row) });

      if (p === '/api/listings' && m === 'POST') {
        const fd = await req.formData(), id = rnd(8), v = {};
        FIELDS.forEach(k => v[k] = String(fd.get(k) || '').trim());
        if (!v.name) return J({ error: 'Property name is required.' }, 400);
        const imgs = []; let vid = null;
        for (const f of files(fd, 'images').slice(0, MAXIMG)) imgs.push(await put(env, f, 'l/' + id, 'image'));
        const vf = files(fd, 'video')[0]; if (vf) vid = await put(env, vf, 'l/' + id, 'video');
        const now = Date.now();
        await env.DB.prepare('INSERT INTO listings(id,owner_id,name,price,location,config,loading,carpet,floor,age,furnishing,descr,images,video_key,created,updated,category) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, me.id, v.name, v.price, v.location, v.config, v.loading, v.carpet, v.floor, v.age, v.furnishing, v.descr, JSON.stringify(imgs), vid, now, now, cat(fd)).run();
        return J({ id });
      }

      const mm = p.match(/^\/api\/listings\/([a-f0-9]+)$/);
      if (mm) {
        const cur = await env.DB.prepare('SELECT * FROM listings WHERE id=?').bind(mm[1]).first();
        if (!cur) return J({ error: 'Listing not found.' }, 404);
        if (cur.owner_id !== me.id && !admin) return J({ error: 'Only the owner or the admin can change this listing.' }, 403);
        const old = JSON.parse(cur.images || '[]');
        if (m === 'DELETE') {
          { const ks = [...old]; if (cur.video_key) ks.push(cur.video_key); await delMedia(env, ks); }
          await env.DB.prepare('DELETE FROM listings WHERE id=?').bind(cur.id).run();
          return J({ ok: true });
        }
        if (m === 'PUT') {
          const fd = await req.formData(), v = {};
          FIELDS.forEach(k => v[k] = String(fd.get(k) || '').trim());
          if (!v.name) return J({ error: 'Property name is required.' }, 400);
          let keep = []; try { keep = JSON.parse(String(fd.get('keep') || '[]')); } catch (e) {}
          keep = keep.filter(k => old.includes(k));
          const gone = old.filter(k => !keep.includes(k));
          const imgs = [...keep];
          for (const f of files(fd, 'images').slice(0, Math.max(0, MAXIMG - imgs.length))) imgs.push(await put(env, f, 'l/' + cur.id, 'image'));
          let vid = cur.video_key;
          const vf = files(fd, 'video')[0];
          if (vf) return J({ error: 'Video upload is not available yet.' }, 400);
          else if (fd.get('removeVideo') === '1' && vid) { gone.push(vid); vid = null; }
          await delMedia(env, gone);
          await env.DB.prepare('UPDATE listings SET name=?,price=?,location=?,config=?,loading=?,carpet=?,floor=?,age=?,furnishing=?,descr=?,images=?,video_key=?,updated=?,category=? WHERE id=?').bind(v.name, v.price, v.location, v.config, v.loading, v.carpet, v.floor, v.age, v.furnishing, v.descr, JSON.stringify(imgs), vid, Date.now(), cat(fd), cur.id).run();
          return J({ id: cur.id });
        }
      }
      return J({ error: 'Not found' }, 404);
    } catch (e) {
      return J({ error: e.message || 'Server error' }, 500);
    }
  }
};
