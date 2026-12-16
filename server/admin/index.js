// №4. Общие объекты передаются один раз при запуске.
export function createAdmin({menu, rules}) {
  return async (req, res) => {
    if (req.method !== 'GET' || req.url.split('?')[0] !== '/api/rules') return false;
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(rules));
    return true;
  };
}
