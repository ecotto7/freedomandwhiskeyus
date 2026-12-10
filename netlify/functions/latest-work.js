var https = require("https");
var zlib = require("zlib");

var CHANNEL_ID = "UC5dhq8NyRC44cbz5pBCw2Zg";
var PER_PLATFORM = 8;

function decodeJsonString(value) {
  try {
    return JSON.parse('"' + value + '"');
  } catch (error) {
    return value;
  }
}

async function fetchText(url) {
  var response = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; FreedomAndWhiskey/1.0; +https://freedomandwhiskeyus.com/)",
      "accept-language": "en-US,en;q=0.9"
    }
  });
  if (!response.ok) {
    throw new Error(response.status + " " + url);
  }
  return response.text();
}

function cookieHeader(setCookie) {
  var list = Array.isArray(setCookie) ? setCookie : (setCookie ? [setCookie] : []);
  return list.map(function (item) {
    return String(item).split(";")[0];
  }).filter(Boolean).join("; ");
}

function fetchHtml(url, userAgent, cookie) {
  return new Promise(function (resolve, reject) {
    var hops = 0;
    function once(target) {
      hops += 1;
      if (hops > 4) {
        reject(new Error("too many redirects " + url));
        return;
      }
      var headers = {
        "User-Agent": userAgent,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9"
      };
      if (cookie) headers.Cookie = cookie;
      var req = https.get(target, {
        headers: headers
      }, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          once(new URL(res.headers.location, target).href);
          return;
        }
        var chunks = [];
        res.on("data", function (chunk) { chunks.push(chunk); });
        res.on("end", function () {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(res.statusCode + " " + target));
            return;
          }
          var body = Buffer.concat(chunks);
          var encoding = String(res.headers["content-encoding"] || "").toLowerCase();
          try {
            if (encoding === "gzip") body = zlib.gunzipSync(body);
            else if (encoding === "deflate") body = zlib.inflateSync(body);
            else if (encoding === "br") body = zlib.brotliDecompressSync(body);
          } catch (error) {
            reject(error);
            return;
          }
          resolve({
            html: body.toString("utf8"),
            cookie: cookieHeader(res.headers["set-cookie"]) || cookie || ""
          });
        });
      });
      req.setTimeout(8000, function () {
        req.destroy(new Error("timeout " + target));
      });
      req.on("error", reject);
    }
    once(url);
  });
}

function youtubeFromRss(xml) {
  var posts = [];
  var blocks = xml.split("<entry>").slice(1);
  blocks.forEach(function (block) {
    var id = (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    var title = (block.match(/<title>([^<]+)<\/title>/) || [])[1];
    var published = (block.match(/<published>([^<]+)<\/published>/) || [])[1];
    if (!id) return;
    posts.push({
      platform: "youtube",
      id: id,
      title: title || "YouTube",
      date: published || null,
      url: "https://www.youtube.com/watch?v=" + id,
      embedUrl: "https://www.youtube-nocookie.com/embed/" + id,
      thumbnail: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
      portrait: false
    });
  });
  return posts.slice(0, PER_PLATFORM);
}

async function youtubeFromPage() {
  var html = await fetchText("https://www.youtube.com/@FreedomandWhiskey1776/videos");
  var posts = [];
  var seen = {};
  var match;
  var re = /"videoId":"([0-9A-Za-z_-]{11})"/g;
  while ((match = re.exec(html)) && posts.length < PER_PLATFORM) {
    var id = match[1];
    if (seen[id]) continue;
    seen[id] = true;
    var slice = html.slice(Math.max(0, match.index - 700), match.index + 900);
    var titleMatch = slice.match(/"title":\{"content":"((?:\\.|[^"\\])*)"/);
    var title = titleMatch ? decodeJsonString(titleMatch[1]) : "";
    if (!title || title.length < 8) {
      try {
        var oembed = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id));
        if (oembed.ok) {
          var data = await oembed.json();
          title = data.title || title;
        }
      } catch (error) {
        title = title || "YouTube";
      }
    }
    posts.push({
      platform: "youtube",
      id: id,
      title: title || "YouTube",
      date: null,
      url: "https://www.youtube.com/watch?v=" + id,
      embedUrl: "https://www.youtube-nocookie.com/embed/" + id,
      thumbnail: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
      portrait: false
    });
  }
  return posts;
}

async function youtube() {
  try {
    var rss = await fetchText("https://www.youtube.com/feeds/videos.xml?channel_id=" + CHANNEL_ID);
    var posts = youtubeFromRss(rss);
    if (posts.length) return posts;
  } catch (error) {
    /* The channel page is the public list when the RSS feed is unavailable. */
  }
  return youtubeFromPage();
}

function tiktokTime(id) {
  try {
    return new Date(Number(BigInt(id) >> 32n) * 1000).toISOString();
  } catch (error) {
    return null;
  }
}

async function tiktok() {
  var html = await fetchText("https://www.tiktok.com/embed/@freedomwhiskey");
  var match = html.match(/<script id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error("TikTok embed had no video list");
  var data = JSON.parse(match[1]);
  var videos = [];
  var stack = [data];
  while (stack.length && !videos.length) {
    var current = stack.pop();
    if (!current || typeof current !== "object") continue;
    if (Array.isArray(current.videoList) && current.videoList.length && current.videoList[0].id) {
      videos = current.videoList;
      break;
    }
    Object.keys(current).forEach(function (key) {
      if (current[key] && typeof current[key] === "object") stack.push(current[key]);
    });
  }
  videos.sort(function (a, b) {
    try {
      return (BigInt(b.id) > BigInt(a.id)) ? 1 : -1;
    } catch (error) {
      return 0;
    }
  });
  return videos.slice(0, PER_PLATFORM).map(function (video) {
    var author = video.authorUniqueId || "freedomwhiskey";
    var portrait = Number(video.height) > Number(video.width);
    return {
      platform: "tiktok",
      id: String(video.id),
      title: video.desc || "TikTok",
      date: tiktokTime(String(video.id)),
      url: "https://www.tiktok.com/@" + author + "/video/" + video.id,
      embedUrl: "https://www.tiktok.com/embed/v2/" + video.id,
      thumbnail: video.coverUrl || "",
      portrait: portrait
    };
  });
}

function decodeXText(value) {
  return value
    .replace(/\\+n/g, " ")
    .replace(/\\+u([0-9a-fA-F]{4})/g, function (_, hex) {
      return String.fromCharCode(parseInt(hex, 16));
    })
    .replace(/\\+"/g, "\"")
    .replace(/\\+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function xThumb(html, id) {
  var at = html.indexOf("/status/" + id);
  if (at < 0) return "";
  var slice = html.slice(Math.max(0, at - 1500), at + 2500);
  var match = slice.match(/https:\/\/pbs\.twimg\.com\/(?:amplify_video_thumb|ext_tw_video_thumb|media)\/[^"\\<\s]+/);
  if (!match) return "";
  return match[0].replace(/&amp;/g, "&").replace(/\\u0026/g, "&");
}

async function xPosts() {
  var html = await fetchText("https://x.com/FreeAndWhiskey");
  var ids = [];
  var match;
  var idRe = /\/FreeAndWhiskey\/status\/(\d+)/g;
  while ((match = idRe.exec(html))) {
    if (ids.indexOf(match[1]) === -1) ids.push(match[1]);
  }
  var texts = [];
  var textRe = /full_text\\":\\"((?:\\.|[^"\\])*?)\\"(?=,|\})/g;
  while ((match = textRe.exec(html))) texts.push(decodeXText(match[1]));
  var video = {};
  var videoRe = /status\/(\d+)\/video\/1/g;
  while ((match = videoRe.exec(html))) video[match[1]] = true;
  var posts = [];
  ids.forEach(function (id, index) {
    if (!video[id] || posts.length >= PER_PLATFORM) return;
    var title = (texts[index] || "X").replace(/https:\/\/t\.co\/\S+/g, "").trim();
    posts.push({
      platform: "x",
      id: id,
      title: title || "X",
      date: null,
      url: "https://x.com/FreeAndWhiskey/status/" + id,
      embedUrl: "https://platform.twitter.com/embed/Tweet.html?id=" + id + "&dnt=true",
      thumbnail: xThumb(html, id),
      portrait: false
    });
  });
  if (!posts.length) throw new Error("X profile had no videos");
  return posts;
}

async function instagram() {
  var html = await fetchText("https://www.instagram.com/freedomandwhiskeyus/reels/");
  var codes = [];
  var match;
  var re = /instagram\.com\\?\/(?:reel|p)\\?\/([A-Za-z0-9_-]{11})/g;
  while ((match = re.exec(html)) && codes.length < PER_PLATFORM) {
    if (codes.indexOf(match[1]) === -1) codes.push(match[1]);
  }
  return codes.map(function (code) {
    return {
      platform: "instagram",
      id: code,
      title: "Instagram",
      date: null,
      url: "https://www.instagram.com/reel/" + code + "/",
      embedUrl: "https://www.instagram.com/reel/" + code + "/embed",
      thumbnail: "",
      portrait: true
    };
  });
}

async function facebook() {
  var html = await fetchText("https://www.facebook.com/freedomandwhiskey/videos");
  var ids = [];
  var match;
  var re = /\/videos\/(\d{6,})/g;
  while ((match = re.exec(html)) && ids.length < PER_PLATFORM) {
    if (ids.indexOf(match[1]) === -1) ids.push(match[1]);
  }
  return ids.map(function (id) {
    var url = "https://www.facebook.com/freedomandwhiskey/videos/" + id + "/";
    return {
      platform: "facebook",
      id: id,
      title: "Facebook",
      date: null,
      url: url,
      embedUrl: "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(url) + "&show_text=false&width=500",
      thumbnail: "",
      portrait: true
    };
  });
}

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

async function countYouTube() {
  var html = await fetchText("https://www.youtube.com/@FreedomandWhiskey1776");
  var match = html.match(/@FreedomandWhiskey1776[\s\S]{0,48}?([0-9][0-9.,]*[KMB])\s+subscribers/i);
  return match ? publishCount(match[1]) : null;
}

async function countTikTok() {
  var html = await fetchText("https://www.tiktok.com/embed/@freedomwhiskey");
  var match = html.match(/"followerCount":(\d+)/);
  return match ? publishCount(match[1]) : null;
}

function readInstagramCount(html) {
  var text = String(html || "");
  var match = text.match(/([0-9][0-9.,]*[KMB]?)\s+Followers/i);
  if (match) return publishCount(match[1]);
  var json = text.match(/"edge_followed_by"\s*:\s*\{\s*"count"\s*:\s*(\d+)/);
  if (json) return publishCount(json[1]);
  var escaped = text.match(/edge_followed_by\\?"\s*:\s*\\?\{\s*\\?"count\\?"\s*:\s*(\d+)/);
  if (escaped) return publishCount(escaped[1]);
  var plain = text.match(/"follower_count"\s*:\s*(\d+)/);
  if (plain) return publishCount(plain[1]);
  return null;
}

async function countInstagramFromGoogle() {
  var html = await fetchText("https://profile.google.com/@freedomandwhiskeyus");
  var match = html.match(/Instagram\s+@freedomandwhiskeyus\s+([0-9][0-9.,]*[KMB]?)\s+followers/i);
  return match ? publishCount(match[1]) : null;
}

async function countInstagram() {
  var ua = "Mozilla/5.0 (compatible; FreedomAndWhiskey/1.0; +https://freedomandwhiskeyus.com/)";
  var profile = "https://www.instagram.com/freedomandwhiskeyus/";
  try {
    var page = await fetchHtml(profile, ua, "");
    var count = readInstagramCount(page.html);
    if (count) return count;
    if (page.cookie) {
      page = await fetchHtml(profile, ua, page.cookie);
      count = readInstagramCount(page.html);
      if (count) return count;
    }
  } catch (error) {
    // Instagram often answers Netlify with a login page. The Google profile still lists the count.
  }
  var published = await countInstagramFromGoogle();
  if (published) return published;
  throw new Error("Instagram follower count was not on the profile page or the Google profile");
}

async function countX() {
  var html = await fetchText("https://x.com/FreeAndWhiskey");
  var match = html.match(/followers:(\d+),following:\d+/);
  return match ? publishCount(match[1]) : null;
}

async function countFacebook() {
  var html = await fetchText("https://www.facebook.com/plugins/page.php?href=" + encodeURIComponent("https://www.facebook.com/freedomandwhiskey") + "&tabs=timeline&width=500&height=70&small_header=true&adapt_container_width=true&hide_cover=true&show_facepile=false");
  var match = html.match(/([0-9][0-9.,]*[KMB]?)\s+followers/i);
  return match ? publishCount(match[1]) : null;
}

async function safe(name, loader) {
  try {
    var posts = await loader();
    return { name: name, posts: posts || [] };
  } catch (error) {
    return { name: name, posts: [], error: String(error && error.message || error) };
  }
}

async function safeCount(name, loader) {
  try {
    return { name: name, count: await loader() };
  } catch (error) {
    return { name: name, count: null, error: String(error && error.message || error) };
  }
}

exports.handler = async function () {
  var results = await Promise.all([
    safe("youtube", youtube),
    safe("tiktok", tiktok),
    safe("x", xPosts),
    safe("instagram", instagram),
    safe("facebook", facebook),
    safeCount("youtube", countYouTube),
    safeCount("tiktok", countTikTok),
    safeCount("x", countX),
    safeCount("instagram", countInstagram),
    safeCount("facebook", countFacebook)
  ]);
  var posts = [];
  var counts = {};
  var errors = {};
  results.forEach(function (result) {
    if (result.posts) posts = posts.concat(result.posts);
    if (result.count) counts[result.name] = result.count;
    if (result.error) errors[Object.prototype.hasOwnProperty.call(result, "count") ? result.name + "Count" : result.name] = result.error;
  });
  return {
    statusCode: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": counts.instagram ? "public, max-age=900" : "public, max-age=60"
    },
    body: JSON.stringify({ posts: posts, counts: counts, errors: errors })
  };
};
