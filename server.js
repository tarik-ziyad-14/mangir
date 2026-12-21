const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 3847;
const HOST = '0.0.0.0';
const ROOT = __dirname;

const ICON_192_B64 = '/9j/4AAQSkZJRgABAQEAYABgAAD/4QBaRXhpZgAATU0AKgAAAAgABQMBAAUAAAABAAAASgMDAAEAAAABAAAAAFEQAAEAAAABAQAAAFERAAQAAAABAAAOw1ESAAQAAAABAAAOwwAAAAAAAYagAACxj//bAEMABQQEBAQDBQQEBAYFBQYIDQgIBwcIEAsMCQ0TEBQTEhASEhQXHRkUFhwWEhIaIxocHh8hISEUGSQnJCAmHSAhIP/bAEMBBQYGCAcIDwgIDyAVEhUgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIP/AABEIAMAAwAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/APlzNH5flRRXacgflSZopKACiiigBaWgClxQAlFOC07bQAzH0op+2lxSFdDKKfijFMLoj59qSpNtJtoHcZ+VH5UpFJQAflRRSUAL+VJ+ApaKAAH2pw602lHUUAJSGlpDigBKKXFH4UDDFKBSgU8CgVxAtOApQKcFpEtjQKXFPC07bTsTcjxS4qQLS7aCeZEOKNtTbaNtIOYh20hFTFaYV9qBpkWKaRUpXikIoKTISKSpCtMIpliUUUUAFKOtNpw60ANNJS/WloAKUCkFSKKAACngUoFPUUjNsQCnhacB607FMhyG4pdtPCinYosZtke00u2pMUu2nYVyLbQVqbb2pNtAXISDTSM1MVppWkNMhK1GVOasEYphX0oNFIgIphFTkVGRSLTISKSpCKYaZoNpy9aSheooASlopRQA5RTwKaBUqikS2KBUir3pFFTwxSTypDEheRzhVHUmi9tzJ3bshqoWcKqlmJwAOSa6fTvB+oXUQmuP9Hj9MZavQ/B3w7Syt0vdUSNr9xlbebKYB9DXdW3hia+eRpibW2gx50s6/cHorD7x9BXzuKzV83JQ27/5H1GDyWKjz4nft/meIv4OiACRvM8h4G35sn6Yqnf+CPEen27XUul3JgHO4xFSB7g19DS3Wi6Dal7fy7KIfKbmYjzpvqev4CsSLxzoM9z5JupUDHHmSRkKfqf8a4qeZ4mLutV5noVsowtRWtyvyPnPaQcEEEdQadtr1T4l+GbaKKPXdMhVFY4mWMfLzyGH1ry/bX0+ExMcTTVSJ8XjsJLB1fZy17PuiPbSFam21r+H9IGp6jmZc20OGk/2vRfx/lXWebOoqcXKXQdonhK+1hBO7i0tT0kcZL/7o/rW9L4G0yGPDT3Mjf3twH6YrsIWAAUAAAYAHQVPKgljJA5FVY+ZqZjXlPR2R5TqHhbycm0nJ/2ZB/UVzMsMkEjRyoVdeoNet31t14rkdZ037TESi/v0+7/tD0pOPY9XCY6Tdqj0ONYZqIipyCDUZFQe8mQkVGwxUx61GelI1TIiKUdqCKF60yxKcBzTe9PWgB4FSqKYKlXrSMmPAwK90+EXw6knt/8AhKdQs/tSAlYrcOFb/ex7fz+hrzLwN4eHiLxTa2kzrFaq4MsjfdUe/wDn+dfYFtZw2dvbW66cBFGqxxT2JwwHQZHX+dfPZti+X9xB+v8AkfQ5Pg7/AO0zXp/mVYdPjvGkRrrFvCN9wl7Gd0SdyD/LrXH+LPFlvZW8NvawHylOyys16uf7zf59hXQeOfEMWnWL6eLppYbQbrmQ4zK/ZOPT+f0rzLSYJrq5bXtSX/Sph+6Q9IU7Y9/896+dSW7Pqo3epLZ6HJeXA1PxFJ9ruj92A/6uIemO/wBOn1rZu7O0vbCSxkgjEbrtGFA2nsR6Ypnne9Hnc9alybdzVRSOctHa8+Huo6bcHfJab4uf9nkf1FePbcceletafKEsPEbZ+VpXx+RryojLsfUmvqMnveovQ+M4jslSfXX9CNY2dwijczHAA7mvQNJtE0+xSBcFvvOw7t3rmtEtQZjdyDhOE+vrXURSV9Ej87xlVyfIuhqxvir0b4rIjersUlM8ScCW7gDqWA61zN/a4yQK66Ngy7W6GsrVI4YIWlnkSJB1ZzgUDozadjy/XLDypftca/K5w49D6/jWGwrt7y90qYPD9ridXGD1wfxrkLu2a2uDESGHVWHRh2NRJdT6/CVZOPLNWaKLCmEVK1RkVJ6SIyKaPvU9ulNHBFBqhop6imCpBQJ7Ei1KgqJa2PD9mL3XLaFx+7DBnJ6AD/6+KzqTUIOb6BCm6s1Tju9D2/4W6b/ZOgtNGYGu7j/WRyDnb9e35dq9Ws9Sj0nRrnVfs8lrKv7mGItlHkI+8B0IA5yK87gYiOGMW63CqAkbwcMOw46j8M1peNNXWwtE0+OQuumxbCSc75m6n35wPwr4GpOVWo5vdn6NClGnBUo7I848d+I5I7pbeJhL5ThmD8h5Opz64/ma6Ww1SHUtNgv4OEmXdt/unuPwPFcjq3h/7X4U8xhm/izc7j1bPVfy/UVgeFvEDabKbKfJtJWyD/zzb1+hr1I4WFbC81L4ovX+v66nkzxtTD47kraQmlbyf9aP5HqhmHrTWuQilyeFGTWP/almVyLlMe5wazdR1lHt3htiW3jaX6DHtXlqDbse65JFZtRS18MXY3Zku5GfHoPf8a42KMyyLGOp71f1Cbai26nOeW9vSorRdg39z09hX2GWUeSk5v7X5H5vxBi1Osqcfsq3ze/6GxAFjjVE4VRgVdjesyOTirUb17B8TONzWjerkUlZMb+9XYnoOOcS9d6jBp2ny3lwfkjHQdWPYD3NeXarqt5rd75t5KOThEzhIx6D/GtPxRqZu7wWkb5gtzzj+J+5/Dp+dcyTls1DPYwOGVOPtGvef4GsNBfb89yob0C5FZ17pt1ZqGk+eLPDL0H+Fdl4Oht7/fa3zMZYl3RpnG5fc+1dnJoOk3EDQS2SGNhg4Jz+eaGjOeYyoVOSep4QwqM1q63pkmj6zc6dIS3lN8rf3lPKn8qyyKg+ipyUoqUdmRNTO4qRqj7ikjeOw0dakFRipBTBki13fgO3CvcXhKB/upv6HHX+dcItei+HEEWhQrsSTeN5U8Nk88f/AK68vM58tDl7s9bJ6alieZ9Ff9D07wmyR64buWF4orGJrpwD8jEcL7dSOmKwdYnfUNatrd23bnNxN78//r/OtLQ5RD4Rv5QXDXdwsAD9QqDcR+ZFYdk3nanfXZ5G4RL9BXya3bPtNzXdg6lT0Iwa8q1qw+xX7FFwjMQR6N3/AMa9OLVy+v2iyzMHHyzLnPow7124DEfV6t+j3POzTBrF0HH7S29f+CctbahPAoVv3q9gx5H41O+qSOMRxhD6k5rMdHjdkbhlODSK5z1r6t4ShN8/KfA/2li6UfZKbS/H79y2Ms5ZjnJyc96uI9Z6NViN67ErbHiVLt3ZoI+D1q3G/Ss1Gq1G/ODTOSUTTjem6lqBsrFmjbEr/KnsfX8KhjcDkniue1G7+1XLSZ/drwv0pCpUeeeuyM6ZscdSaLaPc+8jhf51H80knHUmr6IEQKO1CR6snZFqxu5LC/hvIj88TBsf3h3H4ivYYJYri3jnhO6ORQ6n2IrxavRPB1/5uhG2dstbOVH+6eR/WhniZjSvFVF0MT4l6aDBaavGvzIfIlI9Dyp/PI/GvMjXt/ieFb/wxqFtjLGIuv8AvL8w/lXiHXpUM9XKKjlQ5H9l/gMao+9PamdxUo92Ow0U8Hio6eKYEvQV3lpJiygUICFjX7pww4rgh0rt7DFxpts/y/cAA+6ePQ/0NePma9yL8z3Mlf7ya8j0mCXZ4O0hQxOVlnJPXJbA/QVk6RxpqserszH860EPmeHNNVc/LaFeeucms/SiDpUOO2R+pr5jo/U+vjui+TWZrEXmWPmAcxnP4dDWjVG8laVxp9sA88ow3oi9yaI7lStbU4nUYCw89F+7w+PT1rJYYOR0ro9YkXTFksxh5SSv/wBeubBGMV9hls5uj723T0PznO6dOOJfJu9/X/gj0Y5qwj1THBqZWr1D5xovxvzVlGrPRuasrKFUsx4AzQYSiSXt0Ug8lT8z9fYViTP/AAD8allmMkhdup/SoBH5kwA79ak6qcFCJLax4zIfoKs0AAAADAFIashu7uLmuh8J3Jiv7iLOBJHn8Qf/AK9c7WpobbdTz/0zb+lJmFeKlTkjtZpwyMh5DAg14k3ykr6HFer3FysUEkrHARCx/AV5Mxzyep5rORplMOVT+X6jWNMH3qVqaOtI+gWwhpVNIaBxQBKDXT+Hb8FDp8j7edyA8hvUVy4NPVu4Nc9eiq0HBm+HxEsPVVSJ7hpFwsmipbgDfauQQDn5W5B/PIqmGk0uSSJoZJLd2Lo0Yztz2Ned6P4p1DSpgxP2hcbSH6kenvXYweN9KeLfKGifupz/AIV8xWwFelJ+7deR9hh8zw9WPxcr8zW8++vPktLdoFPWaUYx9BVXUdTsvDlk8cTebeydSeSTWHqPjnfGY9PjIJ43tXIy3EtzMZppC7nua6cLls5vmrK0e3VnDjs4p0k40HzS79F/mTzXEtzO08zlnY5OaaDUANPDV9NFKKstj4ebcm5S1bJc09Tzwag3e9LmruZOFy4rgck4pks5cbV4X+dV91IW96LiVNLUcWpoYqQQcEU0txxTCfekaWNKKUSrkcMOop9ZIkZGDKcEVbjv4yMSrtPqOlUmYypNaouVqaOh8yWb0G0VhNe2y8+YT7AU2fXpxCILFfsyf3urn3z2obMpUKlRcsUa3iTU1itWsY2zLKPnx/Cvv9a4xqe7MxLMxZickk5JqJjxWbdz0sNQVGHKhhPNA60hNKvag6hDSUGigBwNPU5qLNOBxQBMDTwc1EDkU4GgzaJwakBxVcNTw1Bm4k4anBqhDUu6gixNu96UNUW6jdTJsS5ozUW6jdQHKPJppamk00kUikhSaaTikLcVGWoLURSaYTQTTCaRokBNRmgmkpmgnenDtSUq9aAEpCKWigBMUClooAUGng1FShjQFicGlBqIGnA0EWJgaduqHNKD70ibEwbil3VFn2ozTFyku6jPrUWaM0BykhamE03NIW9KQ0hxJpmaQtTS1BSQpNMJoJptMtIKKKKAClWkpy9RQA2inEe1Jg+lACUUu00bTQAlJinbTRtPpQA3JFPDUmD6GjafSgY4GnZqPBpefSgRIGpc1H+FFKwrEm6jcKjwfSjB9KLBZDi1Jmm8+lHNMLATTSSaXBo2n0oKEopdp9KNpoEJRS7fajHtQAlOXqKTHtTgDnpQB//Z';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function getLanUrls() {
  const ifaces = os.networkInterfaces();
  const urls = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${PORT}`);
      }
    }
  }
  return urls;
}

async function fetchYahooQuote(yahooSymbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1m&range=1d&includePrePost=true`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'application/json',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number') throw new Error('Fiyat bulunamadı');

  const closes = result?.indicators?.quote?.[0]?.close || [];
  let latestPrice = meta.regularMarketPrice;
  for (let i = closes.length - 1; i >= 0; i--) {
    if (typeof closes[i] === 'number' && closes[i] > 0) {
      latestPrice = closes[i];
      break;
    }
  }

  const prevClose = Number(meta.chartPreviousClose || meta.previousClose || meta.regularMarketPrice);
  const changePct = prevClose > 0 ? ((latestPrice - prevClose) / prevClose) * 100 : 0;

  return {
    symbol: yahooSymbol,
    price: Number(latestPrice.toFixed(4)),
    regularPrice: Number(meta.regularMarketPrice.toFixed(4)),
    prevClose: Number(prevClose.toFixed(4)),
    changePct: Number(changePct.toFixed(2)),
    currency: meta.currency || 'USD',
    isExtended: Math.abs(latestPrice - meta.regularMarketPrice) > 0.0001,
    updatedAt: new Date().toISOString(),
  };
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const urlObj = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (urlObj.pathname === '/assets/icon-192.jpg') {
    const buf = Buffer.from(ICON_192_B64, 'base64');
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
    res.end(buf);
    return;
  }

  if (urlObj.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, time: new Date().toISOString() }));
    return;
  }

  if (urlObj.pathname === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ port: PORT, localUrl: `http://127.0.0.1:${PORT}`, lanUrls: getLanUrls() }));
    return;
  }

  if (urlObj.pathname === '/api/quotes') {
    const raw = urlObj.searchParams.get('symbols') || '';
    const symbols = raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 40);
    const quotes = {};
    const errors = {};

    await Promise.all(
      symbols.map(async (sym) => {
        try {
          quotes[sym] = await fetchYahooQuote(sym);
        } catch (err) {
          if (sym === 'USDTRY=X') {
            try {
              const r = await fetch('https://open.er-api.com/v6/latest/USD');
              const d = await r.json();
              const rate = Number(d?.rates?.TRY);
              if (rate > 0) {
                quotes[sym] = {
                  symbol: sym,
                  price: Number(rate.toFixed(4)),
                  regularPrice: Number(rate.toFixed(4)),
                  prevClose: Number(rate.toFixed(4)),
                  changePct: 0,
                  currency: 'TRY',
                  isExtended: false,
                  updatedAt: new Date().toISOString(),
                };
                return;
              }
            } catch {}
          }
          errors[sym] = err.message;
        }
      })
    );

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ quotes, errors, updatedAt: new Date().toISOString() }));
    return;
  }

  let relPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[\/\\])+/, '');
  const fullPath = path.join(ROOT, relPath);

  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`mangır — akıllı para yönetimi hazır (port ${PORT})`);
});
