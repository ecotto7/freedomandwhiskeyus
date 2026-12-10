(function () {
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  var root = document.querySelector("[data-latest-work]");
  if (!root) return;

  var grid = root.querySelector("[data-grid]");
  var note = root.querySelector("[data-note]");
  var limit = parseInt(root.getAttribute("data-limit") || "12", 10);
  var current = "all";
  var posts = [];
  var labels = {
    all: "All",
    youtube: "YouTube",
    tiktok: "TikTok",
    instagram: "Instagram",
    x: "X",
    facebook: "Facebook"
  };

  function byDate(list) {
    return list.slice().sort(function (a, b) {
      var ad = a.date ? Date.parse(a.date) : 0;
      var bd = b.date ? Date.parse(b.date) : 0;
      return bd - ad;
    });
  }

  function mixed(list, max) {
    var groups = {};
    list.forEach(function (post) {
      if (!groups[post.platform]) groups[post.platform] = [];
      groups[post.platform].push(post);
    });
    Object.keys(groups).forEach(function (name) {
      groups[name] = byDate(groups[name]);
    });
    var order = ["youtube", "tiktok", "instagram", "x", "facebook"];
    var mixedPosts = [];
    var index = 0;
    while (mixedPosts.length < max) {
      var added = false;
      order.forEach(function (name) {
        if (groups[name] && groups[name][index]) {
          mixedPosts.push(groups[name][index]);
          added = true;
        }
      });
      if (!added) break;
      index += 1;
    }
    return mixedPosts.slice(0, max);
  }

  function visible() {
    if (current === "all") return mixed(posts, limit);
    return byDate(posts.filter(function (post) { return post.platform === current; })).slice(0, limit);
  }

  function play(event) {
    var button = event.currentTarget;
    var frame = document.createElement("iframe");
    frame.src = button.getAttribute("data-embed");
    frame.title = button.getAttribute("data-title") || "Video";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    if (button.classList.contains("portrait")) frame.className = "portrait";
    button.replaceWith(frame);
  }

  function card(post) {
    var article = document.createElement("article");
    article.className = "card";
    var button = document.createElement("button");
    button.type = "button";
    button.className = "card-play" + (post.portrait ? " portrait" : "");
    button.setAttribute("data-embed", post.embedUrl);
    button.setAttribute("data-title", post.title);
    if (post.thumbnail) {
      var image = document.createElement("img");
      image.src = post.thumbnail;
      image.alt = "";
      image.addEventListener("error", function () { image.remove(); });
      button.appendChild(image);
    }
    var mark = document.createElement("span");
    mark.className = "play-mark";
    mark.textContent = "Play";
    button.appendChild(mark);
    button.addEventListener("click", play);
    var body = document.createElement("div");
    body.className = "card-body";
    var tag = document.createElement("div");
    tag.className = "platform-tag";
    tag.textContent = labels[post.platform] || post.platform;
    var title = document.createElement("h3");
    var link = document.createElement("a");
    link.href = post.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = post.title;
    title.appendChild(link);
    body.appendChild(tag);
    body.appendChild(title);
    article.appendChild(button);
    article.appendChild(body);
    return article;
  }

  function showFallback(name) {
    root.querySelectorAll("[data-fallback]").forEach(function (panel) {
      var on = panel.getAttribute("data-fallback") === name;
      panel.hidden = !on;
      if (on) {
        panel.querySelectorAll("iframe[data-src]").forEach(function (frame) {
          if (!frame.getAttribute("src")) frame.setAttribute("src", frame.getAttribute("data-src"));
        });
      }
      if (on && panel.getAttribute("data-script") && !panel.getAttribute("data-loaded")) {
        var script = document.createElement("script");
        script.src = panel.getAttribute("data-script");
        script.async = true;
        document.body.appendChild(script);
        panel.setAttribute("data-loaded", "1");
      }
    });
  }

  function render() {
    var list = visible();
    grid.replaceChildren.apply(grid, list.map(card));
    var empty = list.length === 0;
    grid.hidden = empty;
    if (current === "all") {
      showFallback("");
      note.hidden = !empty;
    } else {
      note.hidden = true;
      showFallback(empty ? current : "");
    }
    root.querySelectorAll(".filters button").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-filter") === current ? "true" : "false");
    });
  }

  root.querySelectorAll(".filters button").forEach(function (button) {
    button.addEventListener("click", function () {
      current = button.getAttribute("data-filter");
      render();
    });
  });

  var countRun = 0;

  function parseCount(value) {
    var match = String(value).trim().match(/^([0-9]+(?:\.[0-9]+)?)([KMB])?$/i);
    if (!match) return null;
    return {
      number: Number(match[1]),
      suffix: match[2] ? match[2].toUpperCase() : "",
      decimals: (match[1].split(".")[1] || "").length
    };
  }

  function formatCount(value, decimals, suffix) {
    var shown = decimals ? value.toFixed(decimals) : String(Math.round(value));
    return shown + suffix;
  }

  function applyCounts(counts) {
    if (!counts) return;
    var jobs = [];
    document.querySelectorAll("[data-count]").forEach(function (node) {
      var raw = counts[node.getAttribute("data-count")];
      if (!raw) return;
      var parsed = parseCount(raw);
      if (!parsed) {
        node.textContent = raw;
        return;
      }
      jobs.push({
        node: node,
        target: parsed.number,
        decimals: parsed.decimals,
        suffix: parsed.suffix
      });
    });
    if (!jobs.length) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      jobs.forEach(function (job) {
        job.node.textContent = formatCount(job.target, job.decimals, job.suffix);
      });
      return;
    }
    var start = null;
    var duration = 2600;
    var token = ++countRun;
    function frame(now) {
      if (token !== countRun) return;
      if (start === null) start = now;
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      jobs.forEach(function (job) {
        job.node.textContent = formatCount(job.target * eased, job.decimals, job.suffix);
      });
      if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function loadJson(url) {
    var options = {};
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) options.signal = AbortSignal.timeout(8000);
    return fetch(url, options).then(function (response) {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }).catch(function () {
      return {};
    });
  }

  note.textContent = "Loading the latest interviews…";
  Promise.all([
    loadJson("/.netlify/functions/latest-work"),
    loadJson("/instagram-count")
  ]).then(function (results) {
    var data = results[0] || {};
    var instagram = results[1] || {};
    posts = data.posts || [];
    var counts = Object.assign({}, data.counts || {});
    if (instagram.count) counts.instagram = instagram.count;
    applyCounts(counts);
    note.textContent = "The latest interviews will show here once the feed responds.";
    render();
  });
})();
