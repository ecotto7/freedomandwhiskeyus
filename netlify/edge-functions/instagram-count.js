function publishCount(raw) {
  var text = String(raw == null ? "" : raw).replace(/,/g, "").trim();
  var labeled = text.match(/^([0-9]+(?:\.[0-9]+)?)([KMB])$/i);
  if (labeled) {
    var scaled = Math.round(Number(labeled[1]) * 10) / 10;
    return scaled.toFixed(1).replace(/\.0$/, "") + labeled[2].toUpperCase();
  }
  var number = Number(text);
  if (!isFinite(number) || number < 0) return null;
  if (number >= 1000000) return publishCount((Math.round(number / 100000) / 10) + "M");
  if (number >= 1000) return publishCount((Math.round(number / 100) / 10) + "K");
  return String(Math.round(number));
}

function readCount(html) {
  var match = String(html || "").match(/([0-9][0-9.,]*[KMB]?)\s+Followers/i);
  return match ? publishCount(match[1]) : null;
}

export default async function () {
  var response = await fetch("https://www.instagram.com/freedomandwhiskeyus/", {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; FreedomAndWhiskey/1.0; +https://freedomandwhiskeyus.com/)",
      "accept": "text/html,application/xhtml+xml",
      "accept-language": "en-US,en;q=0.9"
    }
  });
  var html = response.ok ? await response.text() : "";
  var count = readCount(html);
  var headers = { "content-type": "application/json; charset=utf-8" };
  if (!count) {
    var title = ((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s+/g, " ").trim();
    headers["cache-control"] = "no-store";
    return new Response(JSON.stringify({
      count: null,
      error: response.status + " len " + html.length + " title " + title.slice(0, 80)
    }), { headers: headers });
  }
  headers["cache-control"] = "public, max-age=900";
  return new Response(JSON.stringify({ count: count }), { headers: headers });
}

export const config = {
  path: "/instagram-count",
  cache: "manual"
};
