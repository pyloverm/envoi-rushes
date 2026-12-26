// Serveur local : le telephone envoie ses rushes au PC par wifi.
// Usage : node serveur-rushes.js      (aucune dependance, Node 18+)
// Recoit dans ./rushes, propose en telechargement ce qui est dans ./out
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
const CODE = process.env.CODE || crypto.randomBytes(4).toString('hex');
const RUSHES = path.resolve('rushes');
const TMP = path.resolve('.envoi-en-cours'); // hors de rushes : Claude ne voit que des fichiers complets
const OUT = path.resolve('out');
for (const d of [RUSHES, TMP, OUT]) fs.mkdirSync(d, { recursive: true });

const TYPES = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.m4v': 'video/mp4', '.webm': 'video/webm',
  '.mkv': 'video/x-matroska', '.3gp': 'video/3gpp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif', '.dng': 'image/x-adobe-dng',
};

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Envoi des rushes</title><style>
*{box-sizing:border-box}body{margin:0;padding:24px 16px;font:17px/1.4 system-ui,sans-serif;background:#111;color:#eee}
h1{font-size:22px;margin:0 0 16px}h2{font-size:18px;margin:32px 0 8px}
label{display:block;padding:28px 16px;border-radius:14px;background:#ffb020;color:#111;font-weight:700;font-size:20px;text-align:center}
input{position:absolute;opacity:0;width:1px;height:1px}input:focus-visible+label{outline:3px solid #fff}
.f{padding:12px 0;border-bottom:1px solid #333}.n{overflow-wrap:anywhere}.s{color:#bbb;font-size:15px}
progress{width:100%;height:10px;accent-color:#ffb020}a{color:#ffc65c;display:block;padding:12px 0;overflow-wrap:anywhere}
button{font:inherit;padding:10px 16px;border-radius:10px;border:1px solid #777;background:#222;color:#eee}
</style></head><body><h1>Envoi des rushes</h1>
<input id="i" type="file" accept="image/*,video/*" multiple><label for="i">Choisir photos et vidéos</label>
<p class="s">Garde cette page ouverte et l'écran allumé pendant l'envoi.</p><div id="l"></div>
<h2>Montages prêts</h2><div id="o"></div><button id="r">Actualiser</button><script>
const base=location.pathname.replace(/\\/$/,''),q=[];let busy=false;
i.onchange=()=>{for(const f of i.files)add(f);i.value='';next()};
function add(f){const d=document.createElement('div');d.className='f';
 const n=document.createElement('div');n.className='n';n.textContent=f.name;
 const p=document.createElement('progress');p.max=1;p.value=0;
 const s=document.createElement('div');s.className='s';s.textContent='En attente';
 d.append(n,p,s);l.append(d);q.push({f,p,s,d})}
function next(){if(busy||!q.length)return;busy=true;const j=q.shift(),x=new XMLHttpRequest();
 x.open('PUT',base+'/up?name='+encodeURIComponent(j.f.name));
 x.upload.onprogress=e=>{if(e.lengthComputable){j.p.value=e.loaded/e.total;j.s.textContent=Math.round(100*e.loaded/e.total)+' %'}};
 const fail=m=>{j.s.textContent=m+' ';const b=document.createElement('button');b.textContent='Réessayer';
  b.onclick=()=>{j.s.textContent='En attente';j.p.value=0;q.push(j);next()};j.s.append(b)};
 x.onload=()=>{x.status===200?(j.p.value=1,j.s.textContent='Reçu sur le PC'):fail(x.responseText||'Échec')};
 x.onerror=()=>fail('Connexion coupée');
 x.onloadend=()=>{busy=false;next()};x.send(j.f)}
async function outs(){try{const a=await(await fetch(base+'/out')).json();o.textContent=a.length?'':'Rien pour le moment';
 for(const n of a){const e=document.createElement('a');e.href=base+'/out/'+encodeURIComponent(n);e.download=n;e.textContent=n;o.append(e)}}
 catch{o.textContent='PC injoignable'}}
r.onclick=outs;outs();
</script></body></html>`;

function send(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function freeName(name) {
  const ext = path.extname(name), stem = path.basename(name, ext);
  let n = name, i = 2;
  while (fs.existsSync(path.join(RUSHES, n))) n = `${stem}-${i++}${ext}`;
  return n;
}

function upload(req, res, raw) {
  const ext = path.extname(raw).toLowerCase();
  if (!TYPES[ext]) { req.resume(); return send(res, 415, 'Format non accepté'); }
  const stem = path.basename(raw, path.extname(raw)).replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 80) || 'clip';
  const expected = Number(req.headers['content-length']);
  const tmp = path.join(TMP, crypto.randomBytes(8).toString('hex'));
  const file = fs.createWriteStream(tmp);
  let ended = false;
  const abort = (msg) => {
    if (ended) return;
    ended = true;
    file.destroy();
    fs.rm(tmp, { force: true }, () => {});
    if (!res.headersSent && !res.destroyed) send(res, 500, msg);
  };
  req.on('aborted', () => abort('Envoi interrompu'));
  req.on('error', () => abort('Envoi interrompu'));
  file.on('error', (e) => abort(e.code === 'ENOSPC' ? 'Disque du PC plein' : 'Erreur disque'));
  file.on('finish', () => {
    if (ended) return;
    if (Number.isFinite(expected) && file.bytesWritten !== expected) return abort('Fichier incomplet');
    ended = true;
    const name = freeName(stem.replace(/^-+/, '') + ext);
    fs.renameSync(tmp, path.join(RUSHES, name));
    console.log(`Recu : ${name} (${(file.bytesWritten / 1e6).toFixed(1)} Mo)`);
    send(res, 200, 'ok');
  });
  req.pipe(file);
}

const listOut = () => fs.readdirSync(OUT, { withFileTypes: true })
  .filter((e) => e.isFile() && TYPES[path.extname(e.name).toLowerCase()]).map((e) => e.name);

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    const [, code, route, item] = url.pathname.split('/');
    if (code !== CODE) { req.resume(); return send(res, 404, 'Lien invalide'); }
    if (req.method === 'GET' && !route) return send(res, 200, PAGE, 'text/html; charset=utf-8');
    if (req.method === 'PUT' && route === 'up') return upload(req, res, url.searchParams.get('name') || '');
    if (req.method === 'GET' && route === 'out' && !item) return send(res, 200, JSON.stringify(listOut()), 'application/json');
    if (req.method === 'GET' && route === 'out') {
      const name = decodeURIComponent(item);
      if (!listOut().includes(name)) return send(res, 404, 'Introuvable');
      const full = path.join(OUT, name);
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(name).toLowerCase()],
        'Content-Length': fs.statSync(full).size,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      });
      return fs.createReadStream(full).on('error', () => res.destroy()).pipe(res);
    }
    req.resume();
    send(res, 404, 'Introuvable');
  } catch {
    send(res, 400, 'Requête invalide');
  }
});
server.requestTimeout = 0; // les grosses videos peuvent prendre plus de 5 min

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} deja pris : change la variable PORT` : e.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\nOuvre une de ces adresses sur le telephone (meme wifi) :\n');
  for (const [nom, ips] of Object.entries(os.networkInterfaces()))
    for (const ip of ips) if (ip.family === 'IPv4' && !ip.internal) console.log(`  http://${ip.address}:${PORT}/${CODE}   (${nom})`);
  console.log('\nLes fichiers arrivent dans ' + RUSHES + '\nCtrl+C pour arreter.\n');
});
