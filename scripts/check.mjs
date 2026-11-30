// Checks a running server against the site's promises.
// Usage: BASE=http://127.0.0.1:3001 node scripts/check.mjs [--server path/to/server.js]
// Exits 1 if any check fails.
const BASE = process.env.BASE || 'http://127.0.0.1:3001';

const TRIAL = 'https://stan.store/danielberryman/p/uwscc-free-workshop';
const JANUARY = 'https://stan.store/danielberryman/p/1hour-group-class';

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

const get = async (p) => {
  const r = await fetch(BASE + p);
  return { status: r.status, text: await r.text() };
};

const home = await get('/');
check('home page loads', home.status === 200, `status ${home.status}`);

// Private files in the project folder must never be served.
for (const p of ['/email_list.csv', '/server.js', '/package.json', '/.gitignore']) {
  const r = await get(p);
  check(`${p} is not served`, r.status === 404, `status ${r.status}`);
}

// Old flyers point at /signup.html; it must send people to the home page.
const signup = await get('/signup.html');
check('/signup.html loads', signup.status === 200, `status ${signup.status}`);
check('/signup.html redirects home', /location\.replace\(['"]\/['"]\)/.test(signup.text) && /http-equiv="refresh" content="0;\s*url=\/"/.test(signup.text));

const html = home.text;
// Trial week: the hero says it is this week and shows both times.
const hero = (html.match(/<header class="hero"[\s\S]*?<\/header>/) || [''])[0];
check('hero says free trial classes this week', /Free trial classes[\s\S]{0,40}this week/i.test(hero));
check('hero shows Thursday 6 PM', /Thursday[^<]*6 PM/.test(hero));
check('hero shows Saturday 2 PM', /Saturday[^<]*2 PM/.test(hero));

check('trial link present', html.includes(TRIAL));
check('January link present', html.includes(JANUARY));
for (const bad of ['venmo', 'zelle', 'herokuapp', '$140', 'Co-Director', 'Grace Morgan<']) {
  check(`no "${bad}"`, !html.toLowerCase().includes(bad.toLowerCase()));
}
check('contact email', html.includes('info@uwschildrenschoir.com'));

for (const img of [...html.matchAll(/(?:src=|url\()"?(img\/[^")]+)/g)].map((m) => m[1])) {
  const r = await fetch(`${BASE}/${img}`);
  check(`image ${img}`, r.status === 200, `status ${r.status}`);
}

for (const r of results) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.ok ? '' : ` (${r.detail})`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
