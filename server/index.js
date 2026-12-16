import {createServer} from 'node:http';
import {createApp} from './app.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const handle = createApp();
createServer((req, res) => {
  handle(req, res).catch(err => {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(port, host, () => console.log('MenuMate http://' + host + ':' + port + '/?table=7'));
