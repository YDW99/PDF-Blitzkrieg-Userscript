// ==UserScript==
// @name         PDF Blitzkrieg Extractor
// @namespace    dev.pdfblitzkrieg
// @version      0.1.3
// @description  Extract readable page content and generate PDF through the local Android bridge.
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      localhost
// @connect      127.0.0.1
// @connect      *
// @run-at       document-idle
// ==/UserScript==

"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // src/bridge.ts
  var PORTS = Array.from({ length: 11 }, (_, index) => 47500 + index);
  var memoryValues = /* @__PURE__ */ new Map();
  function readValue(key, fallback) {
    if (typeof GM_getValue === "function") return GM_getValue(key, fallback);
    return memoryValues.has(key) ? memoryValues.get(key) : fallback;
  }
  function writeValue(key, value) {
    if (typeof GM_setValue === "function") {
      GM_setValue(key, value);
      return;
    }
    memoryValues.set(key, value);
  }
  function fetchRequester(options) {
    const controller = new AbortController();
    const onload = options.onload;
    const onerror = options.onerror;
    const onabort = options.onabort;
    void fetch(String(options.url), {
      method: String(options.method || "GET"),
      headers: options.headers,
      body: options.data,
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal
    }).then(async (response) => {
      const responseHeaders = Array.from(response.headers.entries()).map(([key, value]) => `${key}: ${value}`).join("\r\n");
      if (options.responseType === "arraybuffer") {
        onload == null ? void 0 : onload({ status: response.status, responseText: "", response: await response.arrayBuffer(), responseHeaders });
      } else {
        const responseText = await response.text();
        onload == null ? void 0 : onload({ status: response.status, responseText, response: responseText, responseHeaders });
      }
    }).catch((error) => {
      if (controller.signal.aborted) onabort == null ? void 0 : onabort();
      else onerror == null ? void 0 : onerror(error);
    });
    return { abort: () => controller.abort() };
  }
  function requester() {
    if (typeof GM_xmlhttpRequest === "function") return (options) => GM_xmlhttpRequest(options);
    const modern = typeof GM !== "undefined" ? GM : void 0;
    if (typeof (modern == null ? void 0 : modern.xmlHttpRequest) === "function") {
      return (options) => modern.xmlHttpRequest(options);
    }
    if (typeof fetch === "function") return fetchRequester;
    throw new Error("BRIDGE_API_UNAVAILABLE");
  }
  function rawRequest(options) {
    return new Promise((resolve, reject) => {
      var _a;
      let request;
      try {
        request = requester();
      } catch (error) {
        reject(error);
        return;
      }
      let settled = false;
      let abort;
      let timer;
      const finish = (callback) => {
        if (settled) return;
        settled = true;
        if (timer !== void 0) clearTimeout(timer);
        callback();
      };
      const timeoutMs = Number(options.timeout || 0);
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timer = setTimeout(() => {
          try {
            abort == null ? void 0 : abort();
          } catch (e) {
          }
          finish(() => reject(new Error("TIMEOUT")));
        }, timeoutMs);
      }
      try {
        const handle = request(__spreadProps(__spreadValues({}, options), {
          onload: (response) => finish(() => resolve(response)),
          onerror: () => finish(() => reject(new Error("NETWORK"))),
          onabort: () => finish(() => reject(new Error("CANCELLED"))),
          ontimeout: () => finish(() => reject(new Error("TIMEOUT")))
        }));
        abort = (_a = handle == null ? void 0 : handle.abort) == null ? void 0 : _a.bind(handle);
      } catch (error) {
        finish(() => reject(error instanceof Error ? error : new Error("NETWORK")));
      }
    });
  }
  async function jsonRequest(port, method, path, token2 = "", body, timeout = 15e3) {
    const started = Date.now();
    const response = await rawRequest({
      method,
      url: `http://127.0.0.1:${port}${path}`,
      headers: __spreadValues(__spreadValues({}, body ? { "Content-Type": "application/json" } : {}), token2 ? { "X-Blitzkrieg-Token": token2 } : {}),
      data: body,
      timeout
    });
    let json = {};
    try {
      json = JSON.parse(response.responseText || "{}");
    } catch (e) {
    }
    return { status: response.status, body: json, durationMs: Date.now() - started };
  }
  async function healthy(port) {
    try {
      const result = await jsonRequest(port, "GET", "/v1/health", "", void 0, 700);
      return result.status === 200 && result.body.ok === true && Array.isArray(result.body.contractVersions) && result.body.contractVersions.includes(1);
    } catch (e) {
      return false;
    }
  }
  async function findBridge() {
    var _a;
    requester();
    const cached = Number(readValue("bridgePort", 0));
    if (cached >= 47500 && cached <= 47510 && await healthy(cached)) return cached;
    const candidates = PORTS.filter((port) => port !== cached);
    const results = await Promise.all(candidates.map(async (port) => await healthy(port) ? port : null));
    const found = (_a = results.find((port) => port !== null)) != null ? _a : null;
    if (found !== null) writeValue("bridgePort", found);
    return found;
  }

  // src/extractor.ts
  var ignored = "script,style,noscript,nav,form,aside,svg,canvas,iframe,footer,[role='navigation'],[role='contentinfo']";
  var negativeMarker = /comment|sidebar|footer|nav|menu|related|recommend|cookie|consent|paywall|subscribe/i;
  var blockSelector = "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,table,img,div,section";
  var nestedTextBlocks = "p,li,blockquote,pre,h1,h2,h3,h4,h5,h6";
  function hidden(element) {
    var _a;
    if (element.closest("[hidden],[aria-hidden='true'],[inert]")) return true;
    try {
      const style = (_a = element.ownerDocument.defaultView) == null ? void 0 : _a.getComputedStyle(element);
      return (style == null ? void 0 : style.display) === "none" || (style == null ? void 0 : style.visibility) === "hidden" || (style == null ? void 0 : style.visibility) === "collapse";
    } catch (e) {
      return false;
    }
  }
  function excluded(element, root) {
    if (hidden(element) || element.closest(ignored)) return true;
    let current = element;
    while (current && current !== root) {
      if (negativeMarker.test(`${current.id} ${String(current.className)}`)) return true;
      current = current.parentElement;
    }
    return false;
  }
  function selectArticle(document2) {
    const candidates = Array.from(document2.querySelectorAll("article,main,section,div,body"));
    let best = document2.body;
    let bestScore = -Infinity;
    for (const element of candidates) {
      if (excluded(element, document2.body)) continue;
      const text = (element.textContent || "").trim();
      if (text.length < 80 && element.tagName !== "BODY") continue;
      const paragraphs = Array.from(element.querySelectorAll("p")).filter((p) => !p.closest(ignored) && !hidden(p));
      const paragraphLength = paragraphs.reduce((sum, p) => sum + (p.textContent || "").trim().length, 0);
      const marker = `${element.id} ${String(element.className)}`;
      let score = paragraphLength + Math.min(text.length, 2e4) * 0.15;
      score += element.tagName === "ARTICLE" ? 500 : element.tagName === "MAIN" ? 250 : 0;
      score += Math.min(element.querySelectorAll("h1,h2,h3").length, 12) * 12;
      if (negativeMarker.test(marker)) score -= 1e3;
      if (/article|content|entry|post|story|main/i.test(marker)) score += 180;
      if (element.querySelectorAll("article,main").length > 0) score -= 120;
      if (score > bestScore) {
        best = element;
        bestScore = score;
      }
    }
    return best;
  }
  function runsFor(element, directOnly = false) {
    const document2 = element.ownerDocument;
    const walker = document2.createTreeWalker(
      element,
      4
      /* NodeFilter.SHOW_TEXT */
    );
    const runs = [];
    let current = walker.nextNode();
    while (current) {
      const text = current.textContent || "";
      const parent = current.parentElement;
      const nearestTextBlock = parent == null ? void 0 : parent.closest(nestedTextBlocks);
      const nestedGeneric = parent == null ? void 0 : parent.closest("div,section");
      const ownedByDirectContainer = nearestTextBlock === element || nearestTextBlock === null && nestedGeneric === element;
      if (text && parent && !parent.closest(ignored) && !hidden(parent) && (!directOnly || ownedByDirectContainer)) {
        runs.push({ text, bold: Boolean(parent.closest("strong,b")), size: 16, color: "#111111" });
      }
      current = walker.nextNode();
    }
    return runs;
  }
  function paragraph(element, directOnly = false) {
    const runs = runsFor(element, directOnly);
    return runs.reduce((sum, run) => sum + String(run.text).trim().length, 0) > 0 ? { type: "paragraph", runs } : null;
  }
  function bestSrcset(value) {
    if (!value) return "";
    let best = "";
    let bestDensity = -1;
    for (const item of value.split(",")) {
      const parts = item.trim().split(/\s+/);
      if (!parts[0]) continue;
      const density = Number.parseFloat(parts[1] || "1x") || 1;
      if (density > bestDensity) {
        best = parts[0];
        bestDensity = density;
      }
    }
    return best;
  }
  function placeholder(source) {
    return !source || source === "about:blank" || /^data:image\/gif;base64,R0lGODlhAQAB/i.test(source);
  }
  function imageSource(image) {
    const candidates = [
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      image.getAttribute("data-url"),
      image.getAttribute("data-fullsrc"),
      image.getAttribute("data-large_image"),
      image.getAttribute("data-actualsrc"),
      image.currentSrc,
      bestSrcset(image.getAttribute("srcset")),
      bestSrcset(image.getAttribute("data-srcset")),
      image.getAttribute("src")
    ];
    return candidates.find((candidate) => Boolean(candidate && !placeholder(candidate))) || "";
  }
  function base64(bytes) {
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 32768) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    }
    return btoa(binary);
  }
  function mimeOf(bytes, declared) {
    if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return "image/png";
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
    if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") return "image/webp";
    return declared.split(";", 1)[0].toLowerCase();
  }
  function validateImage(bytes, declared) {
    if (bytes.length === 0) throw new Error("EMPTY_IMAGE");
    if (bytes.length > 5 * 1024 * 1024) throw new Error("IMAGE_TOO_LARGE");
    const mime = mimeOf(bytes, declared);
    if (!["image/png", "image/jpeg", "image/webp"].includes(mime)) throw new Error("UNSUPPORTED_IMAGE");
    return { mime, data: base64(bytes) };
  }
  async function imageResource(image) {
    var _a, _b;
    if (image.url.startsWith("data:")) {
      const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(image.url);
      if (!match) throw new Error("INVALID_IMAGE");
      let bytes2;
      if (match[2]) {
        const binary = atob(match[3]);
        bytes2 = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      } else bytes2 = new TextEncoder().encode(decodeURIComponent(match[3]));
      return validateImage(bytes2, match[1] || "");
    }
    if (!/^https?:\/\//i.test(image.url)) throw new Error("UNSUPPORTED_IMAGE_URL");
    const response = await rawRequest({ method: "GET", url: image.url, responseType: "arraybuffer", timeout: 2e4 });
    if (response.status < 200 || response.status >= 300) throw new Error(`IMAGE_HTTP_${response.status}`);
    let bytes;
    if (response.response instanceof ArrayBuffer) bytes = new Uint8Array(response.response);
    else if (response.response instanceof Blob) bytes = new Uint8Array(await response.response.arrayBuffer());
    else {
      const text = response.responseText || "";
      bytes = Uint8Array.from(text, (character) => character.charCodeAt(0) & 255);
    }
    const headers = String(response.responseHeaders || "");
    const declared = ((_b = (_a = /content-type:\s*([^\r\n]+)/i.exec(headers)) == null ? void 0 : _a[1]) == null ? void 0 : _b.trim()) || "";
    return validateImage(bytes, declared);
  }
  function extractDocument(document2, sourceUrl = ((_a) => (_a = document2.location) == null ? void 0 : _a.href)() || "") {
    var _a2, _b, _c, _d;
    const root = selectArticle(document2);
    const blocks = [];
    const images = [];
    const warnings = [];
    const refsByUrl = /* @__PURE__ */ new Map();
    const nodes = [root, ...Array.from(root.querySelectorAll(blockSelector))];
    for (const element of nodes) {
      if (excluded(element, root)) continue;
      if (element !== root && element.closest("table") && element.tagName !== "TABLE") continue;
      const ancestor = (_a2 = element.parentElement) == null ? void 0 : _a2.closest(nestedTextBlocks);
      if (ancestor && root.contains(ancestor) && ["P", "LI", "BLOCKQUOTE", "PRE"].includes(element.tagName)) continue;
      if (/^H[1-6]$/.test(element.tagName)) {
        const text = (element.textContent || "").trim();
        if (text) blocks.push({ type: "heading", level: Number(element.tagName[1]), text });
      } else if (["P", "LI", "BLOCKQUOTE", "PRE"].includes(element.tagName)) {
        const block = paragraph(element);
        if (block) blocks.push(block);
      } else if (element.tagName === "DIV" || element.tagName === "SECTION") {
        const block = paragraph(element, true);
        if (block) blocks.push(block);
      } else if (element.tagName === "TABLE") {
        const rows = Array.from(element.querySelectorAll("tr")).filter((row) => row.closest("table") === element).map(
          (row) => Array.from(row.querySelectorAll("th,td")).filter((cell) => cell.closest("tr") === row).map((cell) => (cell.textContent || "").trim())
        ).filter((row) => row.length > 0);
        const width = ((_b = rows[0]) == null ? void 0 : _b.length) || 0;
        const rectangular = rows.filter((row) => row.length === width);
        if (width > 0 && width <= 24 && rectangular.length > 0) {
          blocks.push({ type: "table", rows: rectangular, headerRow: element.querySelector("th") !== null });
        }
      } else if (element.tagName === "IMG") {
        const image = element;
        const source = imageSource(image);
        if (!source) {
          warnings.push("\u5DF2\u8DF3\u8FC7\u65E0\u6709\u6548\u5730\u5740\u7684\u56FE\u7247");
          continue;
        }
        let url = source;
        try {
          url = new URL(source, sourceUrl || document2.baseURI).href;
        } catch (e) {
          warnings.push("\u5DF2\u8DF3\u8FC7\u5730\u5740\u65E0\u6548\u7684\u56FE\u7247");
          continue;
        }
        const widthHint = Math.min(Math.max(image.naturalWidth || image.width || 800, 16), 8192);
        let ref = refsByUrl.get(url);
        if (!ref) {
          ref = `img://${images.length}`;
          refsByUrl.set(url, ref);
          images.push({ ref, url, widthHint });
        }
        blocks.push({ type: "image", ref, widthHint });
      }
    }
    const title = ((_d = (_c = root.querySelector("h1")) == null ? void 0 : _c.textContent) == null ? void 0 : _d.trim()) || document2.title.trim() || "Untitled";
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 1,
        meta: { title: title.slice(0, 300), sourceUrl, createdAt: (/* @__PURE__ */ new Date()).toISOString() },
        pages: [{ blocks }],
        resources: {}
      },
      images,
      warnings
    };
  }

  // src/readiness.ts
  var defaults = {
    maxRounds: 24,
    stableRounds: 3,
    budgetMs: 12e3,
    stepDelayMs: 160,
    mutationQuietMs: 180,
    imageQuietMs: 900,
    shouldCancel: () => false
  };
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function heightOf(document2) {
    var _a, _b;
    return Math.max(((_a = document2.documentElement) == null ? void 0 : _a.scrollHeight) || 0, ((_b = document2.body) == null ? void 0 : _b.scrollHeight) || 0);
  }
  function placeholder2(source) {
    return !source || source === "about:blank" || /^data:image\/gif;base64,R0lGODlhAQAB/i.test(source);
  }
  function bestSrcset2(value) {
    let best = "";
    let bestDensity = -1;
    for (const item of value.split(",")) {
      const parts = item.trim().split(/\s+/);
      if (!parts[0]) continue;
      const descriptor = parts[1] || "1x";
      const density = Number.parseFloat(descriptor) || 1;
      if (density > bestDensity) {
        best = parts[0];
        bestDensity = density;
      }
    }
    return best;
  }
  function promoteLazyImages(document2) {
    for (const image of Array.from(document2.querySelectorAll("img"))) {
      image.loading = "eager";
      const lazySrcset = image.getAttribute("data-srcset");
      if (lazySrcset && !image.getAttribute("srcset")) image.srcset = lazySrcset;
      const current = image.currentSrc || image.getAttribute("src") || "";
      if (!placeholder2(current) && image.complete) continue;
      const candidate = [
        image.getAttribute("data-original"),
        image.getAttribute("data-lazy-src"),
        image.getAttribute("data-src"),
        image.getAttribute("data-url"),
        image.getAttribute("data-fullsrc"),
        image.getAttribute("data-large_image"),
        image.getAttribute("data-actualsrc"),
        bestSrcset2(image.getAttribute("srcset") || lazySrcset)
      ].find((value) => value && !placeholder2(value));
      if (candidate && candidate !== image.getAttribute("src")) image.src = candidate;
    }
  }
  async function observeQuiet(document2, quietMs, maxWaitMs) {
    var _a;
    const Observer = (_a = document2.defaultView) == null ? void 0 : _a.MutationObserver;
    if (maxWaitMs <= 0 || !Observer) return 0;
    return await new Promise((resolve) => {
      let mutations = 0;
      let quietTimer;
      let done = false;
      const observer = new Observer((records) => {
        mutations += records.length;
        if (quietTimer !== void 0) clearTimeout(quietTimer);
        quietTimer = setTimeout(finish, quietMs);
      });
      const finish = () => {
        if (done) return;
        done = true;
        observer.disconnect();
        if (quietTimer !== void 0) clearTimeout(quietTimer);
        clearTimeout(deadline);
        resolve(mutations);
      };
      const deadline = setTimeout(finish, maxWaitMs);
      observer.observe(document2.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset", "style", "class"] });
      quietTimer = setTimeout(finish, quietMs);
    });
  }
  async function waitForVisibleImages(document2, budgetMs) {
    const images = Array.from(document2.images).filter((image) => {
      const rect = image.getBoundingClientRect();
      return image.src && rect.width > 0 && rect.height > 0 && !image.complete;
    });
    if (!images.length || budgetMs <= 0) return;
    await Promise.race([
      Promise.all(images.map((image) => new Promise((resolve) => {
        const finish = () => {
          image.removeEventListener("load", finish);
          image.removeEventListener("error", finish);
          resolve();
        };
        image.addEventListener("load", finish, { once: true });
        image.addEventListener("error", finish, { once: true });
      }))),
      sleep(budgetMs)
    ]);
  }
  async function preparePage(document2, overrides = {}) {
    const options = __spreadValues(__spreadValues({}, defaults), overrides);
    const view = document2.defaultView;
    if (!view) return { mutations: 0, scrollRounds: 0, truncated: false };
    const started = Date.now();
    const originalX = view.scrollX;
    const originalY = view.scrollY;
    let mutations = 0;
    let rounds = 0;
    let stable = 0;
    let truncated = false;
    try {
      if (options.shouldCancel()) throw new Error("CANCELLED");
      promoteLazyImages(document2);
      mutations += await observeQuiet(document2, options.mutationQuietMs, Math.min(1200, options.budgetMs));
      let previousHeight = heightOf(document2);
      if (originalY !== 0) view.scrollTo(originalX, 0);
      while (rounds < options.maxRounds) {
        if (options.shouldCancel()) throw new Error("CANCELLED");
        const elapsed = Date.now() - started;
        if (elapsed >= options.budgetMs) {
          truncated = true;
          break;
        }
        const viewport = Math.max(view.innerHeight || 800, 200);
        const current = view.scrollY;
        const height = heightOf(document2);
        const next = Math.min(current + viewport * 0.85, Math.max(height - viewport * 0.15, 0));
        const observation = observeQuiet(document2, options.mutationQuietMs, Math.min(800, Math.max(options.budgetMs - (Date.now() - started), 0)));
        view.scrollTo(0, next);
        rounds++;
        await sleep(Math.min(options.stepDelayMs, Math.max(options.budgetMs - (Date.now() - started), 0)));
        if (options.shouldCancel()) throw new Error("CANCELLED");
        promoteLazyImages(document2);
        const changed = await observation;
        mutations += changed;
        const newHeight = heightOf(document2);
        const atEnd = next >= Math.max(newHeight - viewport * 0.2, 0) - 2;
        stable = changed === 0 && newHeight === previousHeight && atEnd ? stable + 1 : 0;
        previousHeight = newHeight;
        if (stable >= options.stableRounds) break;
        if (rounds >= options.maxRounds) truncated = true;
      }
      if (Date.now() - started >= options.budgetMs) truncated = true;
      await waitForVisibleImages(document2, Math.min(options.imageQuietMs, Math.max(options.budgetMs - (Date.now() - started), 0)));
      return { mutations, scrollRounds: rounds, truncated };
    } finally {
      try {
        view.scrollTo(originalX, originalY);
      } catch (e) {
      }
    }
  }

  // src/main.ts
  var BUTTON_ID = "pdf-blitzkrieg-generate";
  var STYLE_ID = "pdf-blitzkrieg-style";
  var IMAGE_CONCURRENCY = 4;
  var PAGE_BUDGET_MS = 3e4;
  var IMAGE_BUDGET_MS = 9e4;
  var TOTAL_BUDGET_MS = 8 * 6e4;
  function token() {
    let value = readValue("token", "");
    if (!(value.length >= 32 && value.length <= 128 && /^[A-Za-z0-9_-]+$/.test(value))) {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      value = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      writeValue("token", value);
    }
    return value;
  }
  function sleep2(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function openBridgeApp() {
    const uri = `pdfblitzkrieg://connect?token=${encodeURIComponent(token())}`;
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    frame.src = uri;
    document.documentElement.append(frame);
    setTimeout(() => frame.remove(), 4e3);
  }
  function install() {
    if (document.getElementById(BUTTON_ID)) return;
    if (typeof GM_registerMenuCommand === "function") {
      GM_registerMenuCommand("\u8BBE\u7F6E\u672C\u5730\u6865\u4EE4\u724C", () => {
        var _a;
        const entered = (_a = prompt("\u7C98\u8D34 PDF Blitzkrieg App \u4E2D\u663E\u793A\u7684\u4EE4\u724C", "")) == null ? void 0 : _a.trim();
        if (!entered) return;
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(entered)) {
          alert("\u4EE4\u724C\u683C\u5F0F\u65E0\u6548");
          return;
        }
        writeValue("token", entered);
        writeValue("bridgePort", 0);
        alert("\u4EE4\u724C\u5DF2\u4FDD\u5B58");
      });
    }
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `#${BUTTON_ID}{position:fixed;right:18px;bottom:18px;z-index:2147483647;border:0;border-radius:12px;padding:13px 18px;background:#17243b;color:#fff;font:600 14px system-ui;box-shadow:0 8px 28px #0004;cursor:pointer;max-width:min(86vw,430px)}#${BUTTON_ID}:disabled{opacity:.8;cursor:wait}`;
      document.documentElement.append(style);
    }
    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.textContent = "\u751F\u6210 PDF";
    document.documentElement.append(button);
    const workflow = new Workflow(button);
    button.addEventListener("click", () => {
      if (workflow.running) void workflow.cancel();
      else void workflow.run();
    });
  }
  var Workflow = class {
    constructor(button) {
      this.button = button;
      this.running = false;
      this.cancelRequested = false;
      this.timeoutRequested = false;
      this.submissionInFlight = false;
      this.port = null;
      this.jobId = null;
      this.authToken = "";
    }
    status(text) {
      this.button.textContent = text;
    }
    checkpoint() {
      if (this.cancelRequested) throw new Error("CANCELLED");
    }
    async connect() {
      this.authToken = token();
      let port = await findBridge();
      if (port !== null) {
        const auth = await jsonRequest(port, "GET", "/v1/jobs", this.authToken).catch(() => null);
        if ((auth == null ? void 0 : auth.status) === 200) {
          this.port = port;
          return;
        }
        if ((auth == null ? void 0 : auth.status) === 401) {
          this.authToken = token();
          const retry = await jsonRequest(port, "GET", "/v1/jobs", this.authToken).catch(() => null);
          if ((retry == null ? void 0 : retry.status) === 200) {
            this.port = port;
            return;
          }
        }
      }
      this.status("\u6B63\u5728\u542F\u52A8 PDF Blitzkrieg\u2026");
      try {
        openBridgeApp();
      } catch (e) {
      }
      const deadline = Date.now() + 15e3;
      while (Date.now() < deadline) {
        this.checkpoint();
        await sleep2(900);
        port = await findBridge();
        if (port === null) continue;
        const auth = await jsonRequest(port, "GET", "/v1/jobs", this.authToken).catch(() => null);
        if ((auth == null ? void 0 : auth.status) === 200) {
          this.port = port;
          return;
        }
        if ((auth == null ? void 0 : auth.status) === 401) continue;
      }
      throw new Error("NO_BRIDGE");
    }
    async loadContract() {
      this.status("\u7B49\u5F85\u9875\u9762\u4E0E\u56FE\u7247\u5C31\u7EEA\u2026");
      let timer;
      try {
        return await Promise.race([
          (async () => {
            await preparePage(document, { shouldCancel: () => this.cancelRequested });
            this.checkpoint();
            const extracted = extractDocument(document);
            if (extracted.contract.pages[0].blocks.length === 0) throw new Error("EMPTY_PAGE");
            return extracted;
          })(),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("PAGE_TIMEOUT")), PAGE_BUDGET_MS);
          })
        ]);
      } finally {
        if (timer !== void 0) clearTimeout(timer);
      }
    }
    async loadImages(extracted) {
      let cursor = 0;
      let completed = 0;
      const deadline = Date.now() + IMAGE_BUDGET_MS;
      const worker = async () => {
        while (cursor < extracted.images.length) {
          this.checkpoint();
          if (Date.now() >= deadline) throw new Error("IMAGE_TIMEOUT");
          const index = cursor++;
          const image = extracted.images[index];
          this.status(`\u5904\u7406\u56FE\u7247 ${Math.min(completed + 1, extracted.images.length)}/${extracted.images.length}\u2026`);
          try {
            const resource = await imageResource(image);
            this.checkpoint();
            extracted.contract.resources[image.ref] = resource;
          } catch (error) {
            if (error instanceof Error && error.message === "CANCELLED") throw error;
            extracted.warnings.push(`\u5DF2\u8DF3\u8FC7\u56FE\u7247 ${image.ref}`);
            extracted.contract.pages[0].blocks = extracted.contract.pages[0].blocks.filter((block) => block.ref !== image.ref);
          } finally {
            completed++;
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(IMAGE_CONCURRENCY, extracted.images.length) }, worker));
      this.checkpoint();
    }
    async recoverJob(port, submittedAt) {
      const response = await jsonRequest(port, "GET", "/v1/jobs", this.authToken, void 0, 8e3);
      if (response.status !== 200 || !Array.isArray(response.body.jobs)) return null;
      const jobs = response.body.jobs.filter((job) => Number(job.createdAt || 0) >= submittedAt - 2e3);
      jobs.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      return jobs[0] || null;
    }
    async pollJob(id) {
      let failures = 0;
      while (true) {
        this.checkpoint();
        try {
          const response = await jsonRequest(this.port, "GET", `/v1/jobs/${encodeURIComponent(id)}`, this.authToken, void 0, 8e3);
          if (response.status === 200) {
            failures = 0;
            const job = response.body;
            if (job.state === "COMPLETE") return job;
            if (job.state === "FAILED" || job.state === "CANCELLED") throw new Error(job.error || "GENERATION_FAILED");
            this.status(job.totalPages > 0 ? `\u751F\u6210 PDF ${job.completedPages}/${job.totalPages} \u9875\u2026` : "\u6B63\u5728\u751F\u6210 PDF\u2026");
          } else if (response.status === 404) {
            throw new Error("JOB_LOST");
          } else if (++failures >= 3) {
            throw new Error("BRIDGE_DISCONNECTED");
          }
        } catch (error) {
          if (error instanceof Error && ["CANCELLED", "JOB_LOST", "BRIDGE_DISCONNECTED"].includes(error.message)) throw error;
          if (error instanceof Error && !["NETWORK", "TIMEOUT"].includes(error.message)) throw error;
          if (++failures >= 3) {
            const replacement = await findBridge();
            if (replacement !== null) {
              this.port = replacement;
              failures = 0;
            } else throw new Error("BRIDGE_DISCONNECTED");
          }
        }
        await sleep2(700);
      }
    }
    async generate(extracted) {
      this.status("\u6B63\u5728\u63D0\u4EA4\u751F\u6210\u4EFB\u52A1\u2026");
      let job = null;
      const submittedAt = Date.now();
      this.submissionInFlight = true;
      try {
        const response = await jsonRequest(this.port, "POST", "/v1/generate", this.authToken, JSON.stringify(extracted.contract), 13e4);
        if (response.status === 200 || response.status === 202) job = response.body;
        else if (response.status === 409) throw new Error("BUSY");
        else if (response.status === 413) throw new Error("TOO_LARGE");
        else if (response.status === 401) throw new Error("TOKEN_MISMATCH");
        else throw new Error(response.body.error || `HTTP_${response.status}`);
      } catch (error) {
        if (!(error instanceof Error) || !["NETWORK", "TIMEOUT"].includes(error.message)) throw error;
        await sleep2(1e3);
        job = await this.recoverJob(this.port, submittedAt).catch(() => null);
        if (!job) throw new Error("RESULT_UNKNOWN");
        if (job.state === "FAILED" || job.state === "CANCELLED") throw new Error(job.error || "GENERATION_FAILED");
      } finally {
        this.submissionInFlight = false;
      }
      if (!job) throw new Error("GENERATION_FAILED");
      if (job.state === "COMPLETE") return job;
      this.jobId = typeof job.id === "string" ? job.id : null;
      if (!this.jobId) throw new Error("GENERATION_FAILED");
      if (this.cancelRequested) await this.cancelRemote();
      this.checkpoint();
      return await this.pollJob(this.jobId);
    }
    async perform() {
      var _a, _b;
      await this.connect();
      this.checkpoint();
      const extracted = await this.loadContract();
      await this.loadImages(extracted);
      const result = await this.generate(extracted);
      if (result.outputUri) this.download(result.outputUri);
      const failedPages = Number(result.failedPages || 0);
      const warningCount = Number(((_a = result.warnings) == null ? void 0 : _a.length) || 0) + extracted.warnings.length + failedPages;
      this.button.style.background = warningCount ? "#a15c00" : "#18794e";
      this.status(warningCount ? `\u5DF2\u751F\u6210\uFF0C\u542B ${warningCount} \u6761\u8B66\u544A` : `PDF \u5DF2\u751F\u6210 \xB7 ${result.pages || 0} \u9875`);
      if (extracted.warnings.length) console.warn("PDF Blitzkrieg", extracted.warnings);
      if ((_b = result.warnings) == null ? void 0 : _b.length) console.warn("PDF Blitzkrieg", result.warnings);
    }
    async run() {
      if (this.running) return;
      this.running = true;
      this.cancelRequested = false;
      this.timeoutRequested = false;
      this.submissionInFlight = false;
      this.jobId = null;
      this.button.disabled = false;
      this.button.style.background = "#17243b";
      this.status("\u51C6\u5907\u751F\u6210 \xB7 \u70B9\u51FB\u53D6\u6D88");
      const timer = setTimeout(() => {
        this.timeoutRequested = true;
        this.cancelRequested = true;
        this.status("\u751F\u6210\u8D85\u65F6\uFF0C\u6B63\u5728\u53D6\u6D88\u5E76\u6E05\u7406\u2026");
        void this.cancelRemote();
      }, TOTAL_BUDGET_MS);
      try {
        await this.perform();
      } catch (error) {
        let code = error instanceof Error ? error.message : "GENERATION_FAILED";
        if (this.timeoutRequested && code === "CANCELLED") code = "TIMEOUT";
        await this.cancelRemote();
        this.button.style.background = code === "CANCELLED" ? "#526072" : "#a42828";
        this.status(this.friendlyError(code));
        console.error("PDF Blitzkrieg", error);
      } finally {
        clearTimeout(timer);
        this.running = false;
        this.submissionInFlight = false;
        this.jobId = null;
        this.button.disabled = false;
        setTimeout(() => {
          if (!this.running) {
            this.button.textContent = "\u751F\u6210 PDF";
            this.button.style.background = "#17243b";
          }
        }, 6e3);
      }
    }
    async cancel() {
      if (!this.running) return;
      this.cancelRequested = true;
      this.button.disabled = true;
      this.status("\u6B63\u5728\u53D6\u6D88\u5E76\u6E05\u7406\u2026");
      await this.cancelRemote();
    }
    async cancelRemote() {
      if (!this.port || !this.jobId && !this.submissionInFlight) return;
      const id = this.jobId || "active";
      try {
        await jsonRequest(this.port, "POST", `/v1/jobs/${encodeURIComponent(id)}/cancel`, this.authToken, "{}", 5e3);
      } catch (e) {
      }
    }
    friendlyError(code) {
      switch (code) {
        case "CANCELLED":
          return "\u5DF2\u53D6\u6D88\uFF0C\u672A\u4FDD\u7559\u672A\u5B8C\u6210 PDF";
        case "TIMEOUT":
          return "\u751F\u6210\u8D85\u65F6\uFF0C\u5DF2\u53D6\u6D88\u5E76\u6E05\u7406";
        case "PAGE_TIMEOUT":
          return "\u9875\u9762\u5C55\u5F00\u8D85\u65F6\uFF0C\u8BF7\u51CF\u5C11\u5185\u5BB9\u540E\u91CD\u8BD5";
        case "IMAGE_TIMEOUT":
          return "\u56FE\u7247\u5904\u7406\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5";
        case "EMPTY_PAGE":
          return "\u672A\u8BC6\u522B\u5230\u6B63\u6587\uFF0C\u8BF7\u5C55\u5F00\u5185\u5BB9\u540E\u91CD\u8BD5";
        case "NO_BRIDGE":
          return "\u4ECD\u672A\u8FDE\u63A5\u672C\u5730\u6865\uFF1A\u8BF7\u6253\u5F00 App \u5E76\u4FDD\u6301\u540C\u673A\u6D4F\u89C8\u5668";
        case "TOKEN_MISMATCH":
          return "\u6865\u4EE4\u724C\u4E0D\u5339\u914D\uFF0C\u8BF7\u5728 App \u4E2D\u91CD\u65B0\u8FDE\u63A5";
        case "BUSY":
          return "\u5DF2\u6709 PDF \u6B63\u5728\u751F\u6210\uFF0C\u8BF7\u7B49\u5F85\u6216\u5148\u53D6\u6D88";
        case "TOO_LARGE":
          return "\u9875\u9762\u5185\u5BB9\u8D85\u8FC7\u5927\u5C0F\u9650\u5236";
        case "BRIDGE_DISCONNECTED":
          return "\u6865\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00 App";
        case "RESULT_UNKNOWN":
          return "\u63D0\u4EA4\u7ED3\u679C\u672A\u77E5\uFF0C\u8BF7\u5728 App \u68C0\u67E5\u4EFB\u52A1\uFF0C\u672A\u81EA\u52A8\u91CD\u53D1";
        case "BRIDGE_API_UNAVAILABLE":
          return "\u8BF7\u542F\u7528\u6CB9\u7334\u811A\u672C\u53CA GM \u8BF7\u6C42\u6743\u9650";
        default:
          return `\u751F\u6210\u5931\u8D25\uFF1A${code.slice(0, 90)}`;
      }
    }
    download(uri) {
      const anchor = document.createElement("a");
      anchor.href = uri;
      anchor.download = "PDF-Blitzkrieg.pdf";
      anchor.target = "_blank";
      document.documentElement.append(anchor);
      anchor.click();
      anchor.remove();
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true });
  else install();
})();
