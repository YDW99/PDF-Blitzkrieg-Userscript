// ==UserScript==
// @name         PDF Blitzkrieg Extractor
// @namespace    dev.pdfblitzkrieg
// @version      0.3.0
// @description  Preserve independent text, images, icons and decorations in browser order, then generate PDF through the local Android bridge.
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
      return result.status === 200 && result.body.ok === true && Array.isArray(result.body.contractVersions) && result.body.contractVersions.includes(1) && result.body.contractVersions.includes(2) && result.body.contractVersions.includes(3);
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
    var _a;
    const lazy = [
      image.getAttribute("data-original"),
      image.getAttribute("data-lazy-src"),
      image.getAttribute("data-src"),
      image.getAttribute("data-url"),
      image.getAttribute("data-fullsrc"),
      image.getAttribute("data-large_image"),
      image.getAttribute("data-actualsrc")
    ];
    const loadedCandidate = image.currentSrc || image.getAttribute("src") || "";
    const loaded = image.complete && image.naturalWidth > 0 && !(loadedCandidate.startsWith("data:") && lazy.some((value) => value && !placeholder(value))) ? loadedCandidate : "";
    const candidates = [
      loaded,
      ...lazy,
      image.currentSrc,
      bestSrcset(image.getAttribute("srcset")),
      bestSrcset(image.getAttribute("data-srcset")),
      image.getAttribute("src")
    ];
    return ((_a = candidates.find((candidate) => Boolean((candidate == null ? void 0 : candidate.trim()) && !placeholder(candidate.trim())))) == null ? void 0 : _a.trim()) || "";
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
    if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(4, 8)) === "ftyp") {
      const brand = String.fromCharCode(...bytes.subarray(8, 12));
      if (brand === "avif" || brand === "avis") return "image/avif";
    }
    return declared.split(";", 1)[0].toLowerCase();
  }
  function validateImage(bytes, declared, allowBrowserFormats = false) {
    if (bytes.length === 0) throw new Error("EMPTY_IMAGE");
    if (bytes.length > 5 * 1024 * 1024) throw new Error("IMAGE_TOO_LARGE");
    const mime = mimeOf(bytes, declared);
    const supported = ["image/png", "image/jpeg", "image/webp"];
    if (allowBrowserFormats) supported.push("image/avif");
    if (!supported.includes(mime)) throw new Error("UNSUPPORTED_IMAGE");
    return { mime, data: base64(bytes) };
  }
  async function imageResource(image, options = {}) {
    var _a, _b;
    if (image.url.startsWith("data:")) {
      const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(image.url);
      if (!match) throw new Error("INVALID_IMAGE");
      let bytes;
      if (match[2]) {
        const binary = atob(match[3]);
        bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      } else bytes = new TextEncoder().encode(decodeURIComponent(match[3]));
      return validateImage(bytes, match[1] || "", options.allowBrowserFormats === true);
    }
    if (!/^https?:\/\//i.test(image.url)) throw new Error("UNSUPPORTED_IMAGE_URL");
    let lastError = new Error("NETWORK");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await rawRequest({
          method: "GET",
          url: image.url,
          responseType: "arraybuffer",
          timeout: 1e4 + attempt * 2e3,
          headers: { Accept: options.allowBrowserFormats ? "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8" : "image/webp,image/png,image/jpeg,*/*;q=0.8" }
        });
        if (response.status < 200 || response.status >= 300) throw new Error(`IMAGE_HTTP_${response.status}`);
        const body = response.response;
        let bytes;
        if (body instanceof ArrayBuffer) bytes = new Uint8Array(body);
        else if (ArrayBuffer.isView(body)) bytes = new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
        else if (typeof Blob !== "undefined" && body instanceof Blob) bytes = new Uint8Array(await body.arrayBuffer());
        else if (body && typeof body.arrayBuffer === "function") {
          bytes = new Uint8Array(await body.arrayBuffer());
        } else {
          const text = response.responseText || (typeof body === "string" ? body : "");
          bytes = Uint8Array.from(text, (character) => character.charCodeAt(0) & 255);
        }
        const headers = String(response.responseHeaders || "");
        const declared = ((_b = (_a = /content-type:\s*([^\r\n]+)/i.exec(headers)) == null ? void 0 : _a[1]) == null ? void 0 : _b.trim()) || "";
        return validateImage(bytes, declared, options.allowBrowserFormats === true);
      } catch (error) {
        lastError = error;
        const code = error instanceof Error ? error.message : "NETWORK";
        const retryable = code === "NETWORK" || code === "TIMEOUT" || code === "IMAGE_HTTP_429" || /^IMAGE_HTTP_5\d\d$/.test(code);
        if (!retryable || attempt === 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    throw lastError;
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
          warnings.push("\u5DF2\u8DF3\u8FC7\u65E0\u6709\u6548\u5730\u5740\u7684\u5360\u4F4D\u56FE\u7247");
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
        meta: { title: title.slice(0, 300), sourceUrl, createdAt: (/* @__PURE__ */ new Date()).toISOString(), layout: "article" },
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
    if (!value) return "";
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
      if (!placeholder2(current) && image.complete && image.naturalWidth > 0) continue;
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

  // src/visual.ts
  var PDF_CONTENT_RATIO = 746 / 499;
  var MAX_VISUAL_PAGES = 200;
  var MAX_INLINE_RESOURCES = 1500;
  var MAX_INLINE_RESOURCE_CHARS = 44 * 1024 * 1024;
  var MAX_TOTAL_IMAGE_CHARS = 44 * 1024 * 1024;
  var MAX_VISUAL_TEXT_NODES = 3e4;
  var MAX_VISUAL_TEXT_RUNS = 3e4;
  var MAX_VISUAL_TEXT_RUNS_PER_SLICE = 2e3;
  var MAX_VISUAL_TEXT_CHARS = 6e5;
  var MAX_VISUAL_TEXT_RUN_CHARS = 2e3;
  var MAX_VISUAL_TEXT_NODE_CHARS = 2e5;
  var MAX_VISUAL_TEXT_JSON_BYTES = 2 * 1024 * 1024;
  var XHTML_NS = "http://www.w3.org/1999/xhtml";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var TRANSPARENT_PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYGBgAAAABQABeqhXUAAAAABJRU5ErkJggg==";
  var OWN_UI = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style";
  function normalizedText(value) {
    return value.replace(/\s+/g, " ").trim();
  }
  function rounded(value) {
    return Math.round(value * 1e3) / 1e3;
  }
  function visibleTextParent(element, view) {
    let current = element;
    while (current) {
      if (current.matches(OWN_UI) || current.closest(OWN_UI) || current.closest("[hidden],[aria-hidden='true'],[inert],script,style,noscript,iframe,object,embed")) return false;
      const style = view.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.contentVisibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) return false;
      if (current === element.ownerDocument.body) break;
      current = current.parentElement;
    }
    return true;
  }
  function textNodeLines(document2, node, options) {
    const value = node.textContent || "";
    const range = document2.createRange();
    const rectangles = () => Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
    const lines = [];
    if (!value.trim()) return { lines, complete: true };
    range.selectNodeContents(node);
    const initial = rectangles();
    if (!initial.length) return { lines, complete: true };
    if (initial.length === 1) {
      const text = normalizedText(value);
      if (text) lines.push({ text, rect: initial[0] });
      return { lines, complete: true };
    }
    let start = 0;
    let complete = true;
    let iterations = 0;
    while (start < value.length) {
      checkpoint(options);
      while (start < value.length && /\s/.test(value[start])) start++;
      if (start >= value.length) break;
      if (++iterations > initial.length + 8) {
        complete = false;
        break;
      }
      range.setStart(node, start);
      range.setEnd(node, value.length);
      const remaining = rectangles();
      if (!remaining.length) {
        if (normalizedText(value.slice(start))) complete = false;
        break;
      }
      if (remaining.length === 1) {
        const text2 = normalizedText(value.slice(start));
        if (text2) lines.push({ text: text2, rect: remaining[0] });
        break;
      }
      let low = start + 1;
      let high = value.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        range.setEnd(node, middle);
        if (rectangles().length > 1) high = middle;
        else low = middle + 1;
      }
      const split = low;
      const lineEnd = Math.max(start + 1, split - 1);
      range.setEnd(node, lineEnd);
      const lineRect = rectangles()[0];
      const text = normalizedText(value.slice(start, lineEnd));
      if (text && lineRect) lines.push({ text, rect: lineRect });
      const next = split - 1;
      start = next > start ? next : start + 1;
    }
    return { lines, complete };
  }
  function collectVisualText(document2, options) {
    const view = document2.defaultView;
    if (!view || !document2.body) return { runs: [], truncated: false, hasVisibleText: false };
    const runs = [];
    const walker = document2.createTreeWalker(
      document2.body,
      4
      /* NodeFilter.SHOW_TEXT */
    );
    let truncated = false;
    let nodes = 0;
    let characters = 0;
    let current = walker.nextNode();
    while (current) {
      checkpoint(options);
      if (++nodes > MAX_VISUAL_TEXT_NODES) {
        truncated = true;
        break;
      }
      const parent = current.parentElement;
      const raw = current.textContent || "";
      if (!parent || !raw.trim() || !visibleTextParent(parent, view)) {
        current = walker.nextNode();
        continue;
      }
      const style = view.getComputedStyle(parent);
      if (style.writingMode !== "horizontal-tb") {
        if (normalizedText(raw)) truncated = true;
        current = walker.nextNode();
        continue;
      }
      if (raw.length > MAX_VISUAL_TEXT_NODE_CHARS) {
        truncated = true;
        current = walker.nextNode();
        continue;
      }
      const fontSize = Number.parseFloat(style.fontSize);
      const weight = Number.parseInt(style.fontWeight, 10);
      const bold = /bold/i.test(style.fontWeight) || Number.isFinite(weight) && weight >= 600;
      const laidOut = textNodeLines(document2, current, options);
      if (!laidOut.complete) truncated = true;
      for (const line of laidOut.lines) {
        if (runs.length >= MAX_VISUAL_TEXT_RUNS || characters >= MAX_VISUAL_TEXT_CHARS) {
          truncated = true;
          break;
        }
        let text = line.text.slice(0, MAX_VISUAL_TEXT_RUN_CHARS);
        if (text.length !== line.text.length) truncated = true;
        if (characters + text.length > MAX_VISUAL_TEXT_CHARS) {
          truncated = true;
          break;
        }
        if (!Number.isFinite(fontSize) || fontSize < 1 || fontSize > 512) {
          truncated = true;
          continue;
        }
        runs.push({
          text,
          x: line.rect.left + view.scrollX,
          y: line.rect.top + view.scrollY,
          width: line.rect.width,
          height: line.rect.height,
          fontSize,
          bold
        });
        characters += text.length;
      }
      if (truncated && (runs.length >= MAX_VISUAL_TEXT_RUNS || characters >= MAX_VISUAL_TEXT_CHARS)) break;
      current = walker.nextNode();
    }
    const hasVisibleText = typeof document2.body.innerText === "string" ? Boolean(document2.body.innerText.trim()) : runs.length > 0;
    return { runs, truncated, hasVisibleText };
  }
  function layoutVisualTextRuns(runs, slices, sourceWidth) {
    const output = slices.map(() => []);
    let truncated = false;
    let totalRuns = 0;
    let totalCharacters = 0;
    let totalJsonBytes = 0;
    const encoder = new TextEncoder();
    for (const run of runs) {
      if (![run.x, run.y, run.width, run.height, run.fontSize].every(Number.isFinite) || !run.text.trim()) {
        truncated = true;
        continue;
      }
      const center = run.y + run.height / 2;
      let low = 0;
      let high = slices.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (slices[middle].top + slices[middle].height <= center) low = middle + 1;
        else high = middle;
      }
      const index = low;
      const slice = slices[index];
      if (!slice || center < slice.top || center >= slice.top + slice.height) {
        truncated = true;
        continue;
      }
      const left = Math.max(0, run.x);
      const right = Math.min(sourceWidth, run.x + run.width);
      const top = Math.max(0, run.y - slice.top);
      const bottom = Math.min(slice.height, run.y + run.height - slice.top);
      if (right - left <= 0 || bottom - top <= 0) {
        truncated = true;
        continue;
      }
      if (output[index].length >= MAX_VISUAL_TEXT_RUNS_PER_SLICE || totalRuns >= MAX_VISUAL_TEXT_RUNS || totalCharacters >= MAX_VISUAL_TEXT_CHARS) {
        truncated = true;
        break;
      }
      const text = run.text.slice(0, MAX_VISUAL_TEXT_RUN_CHARS);
      if (text.length !== run.text.length || totalCharacters + text.length > MAX_VISUAL_TEXT_CHARS) {
        truncated = true;
        if (totalCharacters + text.length > MAX_VISUAL_TEXT_CHARS) break;
      }
      const placed = {
        text,
        x: rounded(left),
        y: rounded(top),
        width: rounded(right - left),
        height: rounded(bottom - top),
        fontSize: run.fontSize,
        bold: run.bold
      };
      const bytes = encoder.encode(JSON.stringify(placed)).length + 1;
      if (totalJsonBytes + bytes > MAX_VISUAL_TEXT_JSON_BYTES) {
        truncated = true;
        break;
      }
      output[index].push(placed);
      totalRuns++;
      totalCharacters += text.length;
      totalJsonBytes += bytes;
    }
    return { slices: output, truncated };
  }
  function planVisualSlices(width, height, boundaries, maxPages = MAX_VISUAL_PAGES, ratio = PDF_CONTENT_RATIO) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error("EMPTY_PAGE");
    const numericLimit = Number.isFinite(maxPages) ? Math.floor(maxPages) : MAX_VISUAL_PAGES;
    const limit = Math.max(1, Math.min(MAX_VISUAL_PAGES, numericLimit));
    const idealHeight = width * ratio;
    const sorted = Array.from(new Set(boundaries.filter((value) => Number.isFinite(value) && value > 0 && value < height).map((value) => Math.round(value)))).sort((a, b) => a - b);
    const slices = [];
    let top = 0;
    let cursor = 0;
    while (top < height - 1 && slices.length < limit) {
      const remaining = height - top;
      let end = height;
      if (remaining > idealHeight * 1.08) {
        const ideal = top + idealHeight;
        const minimum = top + idealHeight * 0.55;
        while (cursor < sorted.length && sorted[cursor] <= top + 1) cursor++;
        let best = null;
        let bestDistance = Number.POSITIVE_INFINITY;
        for (let index = cursor; index < sorted.length && sorted[index] <= ideal; index++) {
          const candidate = sorted[index];
          if (candidate < minimum || height - candidate < 8) continue;
          const distance = ideal - candidate;
          if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
          }
        }
        end = best != null ? best : ideal;
        if (height - end < 8) end = height;
      }
      if (end > top) slices.push({ top, height: end - top });
      top = end;
    }
    return { slices, truncated: top < height - 1 };
  }
  function checkpoint(options) {
    var _a;
    if ((_a = options.shouldCancel) == null ? void 0 : _a.call(options)) throw new Error("CANCELLED");
  }
  function boundariesOf(document2, width, ratio = PDF_CONTENT_RATIO) {
    const view = document2.defaultView;
    if (!view || !document2.body) return [];
    const scrollY = view.scrollY || 0;
    const result = [];
    const maximumElementHeight = width * ratio * 1.1;
    for (const element of Array.from(document2.body.querySelectorAll("*"))) {
      if (element.matches(OWN_UI) || element.closest(OWN_UI)) continue;
      if (/^(IMG|PICTURE|VIDEO|CANVAS|SVG|H[1-6]|P|SPAN|SMALL|TIME|STRONG|EM|B|I)$/.test(element.tagName)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < width * 0.25 || rect.height < 6 || rect.height > maximumElementHeight) continue;
      const style = view.getComputedStyle(element);
      if (style.display === "none" || style.display === "inline" || style.visibility !== "visible" || style.position === "fixed") continue;
      result.push(rect.bottom + scrollY);
    }
    return result;
  }
  function cssText(style) {
    const declarations = [];
    for (let index = 0; index < style.length; index++) {
      const property = style.item(index);
      if (!property || /^(animation|transition|scroll-behavior|caret-color)/.test(property)) continue;
      const value = style.getPropertyValue(property);
      if (value) declarations.push(`${property}:${value}`);
    }
    declarations.push("animation:none", "transition:none", "content-visibility:visible", "caret-color:transparent", "overflow-anchor:none");
    return declarations.join(";");
  }
  function pseudoText(content) {
    if (!content || content === "none" || content === "normal" || content.includes("url(")) return null;
    const quote = content[0];
    if ((quote === '"' || quote === "'") && content.endsWith(quote)) return content.slice(1, -1);
    return null;
  }
  function cloneVisual(document2, width, height, options, root = document2.body) {
    const view = document2.defaultView;
    if (!view || !root) throw new Error("EMPTY_PAGE");
    const resources = /* @__PURE__ */ new Map();
    const tokensByUrl = /* @__PURE__ */ new Map();
    let resourceCount = 0;
    const tokenFor = (url) => {
      const existing = tokensByUrl.get(url);
      if (existing) return existing;
      if (resourceCount >= MAX_INLINE_RESOURCES) throw new Error("TOO_LARGE");
      const token2 = `data:application/x-pdf-blitzkrieg,${resourceCount++}`;
      resources.set(token2, url);
      tokensByUrl.set(url, token2);
      return token2;
    };
    const absoluteUrl = (raw) => raw.startsWith("data:") ? raw : new URL(raw, document2.baseURI).href;
    const replaceUrls = (css) => css.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (match, _quote, raw) => {
      if (!raw || raw.startsWith("#")) return match;
      try {
        return `url("${tokenFor(absoluteUrl(raw))}")`;
      } catch (e) {
        return "none";
      }
    });
    const applyStyle = (source, target, pseudo) => {
      const computed = view.getComputedStyle(source, pseudo || null);
      if (computed.display === "none") {
        target.setAttribute("style", "display:none");
        return;
      }
      let css = replaceUrls(cssText(computed));
      if (computed.position === "fixed" || computed.position === "sticky") {
        const rect = source.getBoundingClientRect();
        css += `;position:absolute;left:${rect.left + view.scrollX}px;top:${rect.top + view.scrollY}px;right:auto;bottom:auto`;
      }
      target.setAttribute("style", css);
    };
    const cloneNode = (source) => {
      checkpoint(options);
      if (source.nodeType === view.Node.TEXT_NODE) return document2.createTextNode(source.textContent || "");
      if (source.nodeType !== view.Node.ELEMENT_NODE) return null;
      const element = source;
      const tag = element.tagName.toLowerCase();
      if (["script", "style", "noscript", "link", "meta", "base", "iframe", "object", "embed", "source"].includes(tag)) return null;
      if (element.matches(OWN_UI) || element.closest(OWN_UI) || element.hasAttribute("hidden") || element.getAttribute("aria-hidden") === "true") return null;
      let target;
      if (tag === "canvas") {
        target = document2.createElementNS(XHTML_NS, "img");
        try {
          target.setAttribute("src", element.toDataURL("image/png"));
        } catch (e) {
          target.setAttribute("src", TRANSPARENT_PIXEL);
        }
      } else if (tag === "video") {
        target = document2.createElementNS(XHTML_NS, "img");
        const poster = element.poster;
        if (poster) {
          try {
            target.setAttribute("src", tokenFor(absoluteUrl(poster)));
          } catch (e) {
            target.setAttribute("src", TRANSPARENT_PIXEL);
          }
        } else target.setAttribute("src", TRANSPARENT_PIXEL);
      } else {
        const namespace = element.namespaceURI || XHTML_NS;
        target = document2.createElementNS(namespace, namespace === SVG_NS ? element.localName : tag);
        for (let index = 0; index < element.attributes.length; index++) {
          const attribute = element.attributes[index];
          if (/^on/i.test(attribute.name) || ["srcdoc", "nonce", "integrity", "srcset"].includes(attribute.name)) continue;
          if (tag === "img" && attribute.name === "src" || tag === "image" && namespace === SVG_NS && ["href", "xlink:href"].includes(attribute.name)) continue;
          target.setAttribute(attribute.name, attribute.value);
        }
      }
      applyStyle(element, target);
      if (tag === "img") {
        const image = element;
        const sourceUrl = imageSource(image);
        target.removeAttribute("srcset");
        if (sourceUrl) {
          try {
            target.setAttribute("src", tokenFor(absoluteUrl(sourceUrl)));
          } catch (e) {
            target.setAttribute("src", TRANSPARENT_PIXEL);
          }
        } else target.setAttribute("src", TRANSPARENT_PIXEL);
        if (!target.hasAttribute("alt")) target.setAttribute("alt", image.alt || "");
      }
      if (tag === "image" && element.namespaceURI === SVG_NS) {
        for (const name of ["href", "xlink:href"]) {
          const raw = element.getAttribute(name) || "";
          if (!raw || raw.startsWith("#")) continue;
          try {
            target.setAttribute(name, tokenFor(absoluteUrl(raw)));
          } catch (e) {
            target.removeAttribute(name);
          }
        }
      }
      if (tag === "use") {
        for (const name of ["href", "xlink:href"]) {
          const raw = target.getAttribute(name) || "";
          if (raw && !raw.startsWith("#")) target.removeAttribute(name);
        }
      }
      if (tag === "input") {
        const input = element;
        target.setAttribute("value", input.value);
        if (input.checked) target.setAttribute("checked", "checked");
        else target.removeAttribute("checked");
      }
      if (tag === "textarea") target.textContent = element.value;
      if (tag === "option") {
        if (element.selected) target.setAttribute("selected", "selected");
        else target.removeAttribute("selected");
      }
      const before = (() => {
        const style = view.getComputedStyle(element, "::before");
        const text = pseudoText(style.content);
        if (text === null || style.display === "none") return null;
        const span = document2.createElementNS(XHTML_NS, "span");
        span.textContent = text;
        applyStyle(element, span, "::before");
        return span;
      })();
      if (before) target.append(before);
      for (const child of Array.from(element.childNodes)) {
        const cloned = cloneNode(child);
        if (cloned) target.append(cloned);
      }
      const afterStyle = view.getComputedStyle(element, "::after");
      const afterText = pseudoText(afterStyle.content);
      if (afterText !== null && afterStyle.display !== "none") {
        const after = document2.createElementNS(XHTML_NS, "span");
        after.textContent = afterText;
        applyStyle(element, after, "::after");
        target.append(after);
      }
      return target;
    };
    const body = cloneNode(root);
    if (!body) throw new Error("EMPTY_PAGE");
    if (options.decorationOnly) while (body.firstChild) body.removeChild(body.firstChild);
    const wrapper = document2.createElementNS(XHTML_NS, "div");
    const bodyBackground = view.getComputedStyle(document2.body).backgroundColor;
    const htmlBackground = view.getComputedStyle(document2.documentElement).backgroundColor;
    const background = bodyBackground && bodyBackground !== "transparent" && bodyBackground !== "rgba(0, 0, 0, 0)" ? bodyBackground : htmlBackground;
    wrapper.setAttribute("style", `box-sizing:border-box;width:${width}px;min-height:${height}px;margin:0;padding:0;background-color:${options.transparentBackground ? "transparent" : background || "#fff"}`);
    wrapper.append(body);
    return { clone: wrapper, resources };
  }
  async function normalizeImageResource(document2, resource) {
    if (resource.mime !== "image/avif") return resource;
    const image = await loadImage(document2, `data:${resource.mime};base64,${resource.data}`);
    const sourceWidth = image.naturalWidth;
    const sourceHeight = image.naturalHeight;
    if (!(sourceWidth > 0 && sourceHeight > 0)) throw new Error("INVALID_IMAGE");
    const scale = Math.min(
      1,
      4096 / sourceWidth,
      4096 / sourceHeight,
      Math.sqrt(16e6 / (sourceWidth * sourceHeight))
    );
    if (!Number.isFinite(scale) || scale <= 0) throw new Error("IMAGE_TOO_LARGE");
    const canvas = document2.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(sourceWidth * scale));
    canvas.height = Math.max(1, Math.floor(sourceHeight * scale));
    try {
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("VISUAL_RENDER_FAILED");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return encodedJpeg(canvas);
    } finally {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
  async function browserImageData(document2, url) {
    const resource = await imageResource({ ref: "img://visual-source", url, widthHint: 800 }, { allowBrowserFormats: true });
    const normalized = await normalizeImageResource(document2, resource);
    return `data:${normalized.mime};base64,${normalized.data}`;
  }
  async function inlineResources(clone, options, warnings) {
    const entries = Array.from(clone.resources.entries());
    const cache = /* @__PURE__ */ new Map();
    let cursor = 0;
    let completed = 0;
    let failures = 0;
    let totalCharacters = 0;
    const fetchOne = (url) => {
      const cached = cache.get(url);
      if (cached) return cached;
      const promise = browserImageData(clone.clone.ownerDocument, url).catch((error) => {
        if (error instanceof Error && error.message === "CANCELLED") throw error;
        failures++;
        return TRANSPARENT_PIXEL;
      });
      cache.set(url, promise);
      return promise;
    };
    const replacements = /* @__PURE__ */ new Map();
    const worker = async () => {
      var _a;
      while (cursor < entries.length) {
        checkpoint(options);
        const index = cursor++;
        const [token2, url] = entries[index];
        const data = await fetchOne(url);
        checkpoint(options);
        replacements.set(token2, data);
        totalCharacters += data.length;
        if (totalCharacters > MAX_INLINE_RESOURCE_CHARS) throw new Error("TOO_LARGE");
        completed++;
        (_a = options.onProgress) == null ? void 0 : _a.call(options, completed, entries.length, "resources");
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, entries.length) }, worker));
    if (failures) warnings.push(`${failures} \u4E2A\u89C6\u89C9\u8D44\u6E90\u5730\u5740\u4E0D\u53EF\u7528\uFF0C\u5DF2\u4FDD\u7559\u5176\u5E03\u5C40\u4F4D\u7F6E`);
    let xml = new XMLSerializer().serializeToString(clone.clone);
    for (const [token2, data] of replacements) xml = xml.split(token2).join(data);
    clone.resources.clear();
    clone.xml = xml;
  }
  function loadImage(document2, url) {
    return new Promise((resolve, reject) => {
      var _a;
      const ImageConstructor = (_a = document2.defaultView) == null ? void 0 : _a.Image;
      if (!ImageConstructor) {
        reject(new Error("VISUAL_RENDER_FAILED"));
        return;
      }
      const image = new ImageConstructor();
      let settled = false;
      const timer = setTimeout(() => finish(new Error("VISUAL_RENDER_FAILED")), 2e4);
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        if (error) reject(error);
        else resolve(image);
      };
      image.onload = () => finish();
      image.onerror = () => finish(new Error("VISUAL_RENDER_FAILED"));
      image.src = url;
    });
  }
  async function renderSlice(document2, xml, width, totalHeight, slice, scale, transparent = false) {
    const output = document2.createElement("canvas");
    output.width = Math.max(1, Math.floor(width * scale));
    output.height = Math.max(1, Math.floor(slice.height * scale));
    const context = output.getContext("2d", { alpha: transparent });
    if (!context) throw new Error("VISUAL_RENDER_FAILED");
    if (!transparent) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, output.width, output.height);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${output.width}" height="${output.height}" viewBox="0 ${slice.top} ${width} ${slice.height}"><foreignObject x="0" y="0" width="${width}" height="${totalHeight}">${xml}</foreignObject></svg>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const image = await loadImage(document2, url);
    context.drawImage(image, 0, 0, output.width, output.height);
    return output;
  }
  function encodedJpeg(canvas) {
    let data = "";
    for (const quality of [0.92, 0.84, 0.76, 0.66, 0.56]) {
      data = canvas.toDataURL("image/jpeg", quality).split(",", 2)[1] || "";
      if (data && data.length * 3 / 4 <= 5 * 1024 * 1024) return { mime: "image/jpeg", data };
    }
    throw new Error("TOO_LARGE");
  }
  function encodedPng(canvas) {
    const data = canvas.toDataURL("image/png").split(",", 2)[1] || "";
    if (!data || data.length * 3 / 4 > 5 * 1024 * 1024) throw new Error("TOO_LARGE");
    return { mime: "image/png", data };
  }
  async function rasterizeIndependentElement(document2, element, options = {}) {
    const view = document2.defaultView;
    if (!view) throw new Error("EMPTY_PAGE");
    const rect = element.getBoundingClientRect();
    const width = Math.ceil(rect.width);
    const height = Math.ceil(rect.height);
    if (width < 1 || height < 1) throw new Error("EMPTY_IMAGE");
    const scaleLimit = Math.min(2, 4096 / width, 8192 / height, Math.sqrt(16e6 / (width * height)));
    const scale = Math.min(Math.max(0.75, Math.min(view.devicePixelRatio || 1, 2)), scaleLimit);
    if (!Number.isFinite(scale) || scale < 0.75) throw new Error("TOO_LARGE");
    const localOptions = __spreadProps(__spreadValues({}, options), { transparentBackground: true });
    const cloned = cloneVisual(document2, width, height, localOptions, element);
    const warnings = [];
    await inlineResources(cloned, localOptions, warnings);
    if (!cloned.xml) throw new Error("VISUAL_RENDER_FAILED");
    const canvas = await renderSlice(document2, cloned.xml, width, height, { top: 0, height }, scale, true);
    try {
      return encodedPng(canvas);
    } finally {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
  function mostlyBlank(document2, canvas) {
    const sample = document2.createElement("canvas");
    sample.width = 96;
    sample.height = 96;
    const context = sample.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context) return true;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, sample.width, sample.height);
    context.drawImage(canvas, 0, 0, sample.width, sample.height);
    const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
    let nonWhite = 0;
    let samples = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      samples++;
      if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhite++;
    }
    const blank = samples > 0 && nonWhite / samples < 1e-3;
    sample.width = 1;
    sample.height = 1;
    return blank;
  }
  async function captureVisualDocument(document2, options = {}) {
    var _a, _b;
    const view = document2.defaultView;
    if (!view || !document2.body) throw new Error("EMPTY_PAGE");
    const width = Math.ceil(Math.max(document2.documentElement.scrollWidth, document2.body.scrollWidth, view.innerWidth));
    const bodyRect = document2.body.getBoundingClientRect();
    const height = Math.ceil(Math.max(document2.body.scrollHeight, bodyRect.bottom + view.scrollY));
    if (width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (width > 8192 || height > 2e6) throw new Error("TOO_LARGE");
    checkpoint(options);
    const plan = planVisualSlices(width, height, boundariesOf(document2, width), options.maxPages, options.contentRatio);
    if (!plan.slices.length) throw new Error("EMPTY_PAGE");
    const warnings = [];
    if (plan.truncated) warnings.push("\u9875\u9762\u8FC7\u957F\uFF0C\u89C6\u89C9\u5FEB\u7167\u5DF2\u8FBE\u5230\u9875\u6570\u4E0A\u9650");
    const collectedText = collectVisualText(document2, options);
    const visualText = layoutVisualTextRuns(collectedText.runs, plan.slices, width);
    if (collectedText.truncated || visualText.truncated) {
      warnings.push("\u53EF\u89C1\u6587\u5B57\u8FC7\u591A\u6216\u5750\u6807\u4E0D\u53D7\u652F\u6301\uFF0C\u53EF\u9009\u62E9\u6587\u672C\u5C42\u5DF2\u6309\u4E0A\u9650\u622A\u65AD\uFF1B\u89C6\u89C9\u9875\u9762\u4E0D\u53D7\u5F71\u54CD");
    }
    if (collectedText.hasVisibleText && collectedText.runs.length === 0) {
      warnings.push("\u672A\u80FD\u8BFB\u53D6\u53EF\u89C1\u6587\u5B57\u5750\u6807\uFF0C\u5F53\u524D PDF \u53EF\u80FD\u6CA1\u6709\u53EF\u9009\u62E9\u6587\u672C");
    }
    const cloned = cloneVisual(document2, width, height, options);
    await inlineResources(cloned, options, warnings);
    if (!cloned.xml) throw new Error("VISUAL_RENDER_FAILED");
    const maxSliceHeight = Math.max(...plan.slices.map((slice) => slice.height));
    const scaleLimit = Math.min(
      2,
      4096 / width,
      8192 / maxSliceHeight,
      Math.sqrt(16e6 / (width * maxSliceHeight))
    );
    const desiredScale = Math.max(0.75, Math.min(view.devicePixelRatio || 1, 2));
    const scale = Math.min(desiredScale, scaleLimit);
    if (!Number.isFinite(scale) || scale < 0.75) throw new Error("TOO_LARGE");
    const pages = [];
    const resources = {};
    let totalCharacters = 0;
    let nonBlank = 0;
    for (let index = 0; index < plan.slices.length; index++) {
      checkpoint(options);
      const canvas = await renderSlice(document2, cloned.xml, width, height, plan.slices[index], scale);
      try {
        checkpoint(options);
        if (!mostlyBlank(document2, canvas)) nonBlank++;
        const resource = encodedJpeg(canvas);
        totalCharacters += resource.data.length;
        if (totalCharacters > MAX_TOTAL_IMAGE_CHARS) throw new Error("TOO_LARGE");
        const ref = `img://visual-${index}`;
        resources[ref] = resource;
        pages.push({ blocks: [{
          type: "image",
          ref,
          widthHint: 499,
          sourceWidth: width,
          sourceHeight: plan.slices[index].height,
          textRuns: visualText.slices[index]
        }] });
        (_a = options.onProgress) == null ? void 0 : _a.call(options, index + 1, plan.slices.length, "pages");
      } finally {
        canvas.width = 1;
        canvas.height = 1;
      }
    }
    if (!nonBlank && (document2.body.textContent || "").trim()) throw new Error("VISUAL_RENDER_FAILED");
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 1,
        meta: { title: document2.title.trim().slice(0, 300) || "Untitled", sourceUrl: ((_b = document2.location) == null ? void 0 : _b.href) || "", createdAt: (/* @__PURE__ */ new Date()).toISOString(), layout: "visual" },
        pages,
        resources
      },
      images: [],
      warnings
    };
  }

  // src/structured.ts
  var MAX_STRUCTURED_PAGES = 200;
  var MAX_DOM_NODES = 6e4;
  var MAX_STRUCTURED_ELEMENTS = 3e4;
  var MAX_STRUCTURED_ELEMENTS_PER_PAGE = 4e3;
  var MAX_STRUCTURED_TEXT_CHARS = 6e5;
  var MAX_STRUCTURED_JSON_BYTES = 6 * 1024 * 1024;
  var MAX_LOCAL_FALLBACKS = 300;
  var MAX_TOTAL_IMAGE_CHARS2 = 44 * 1024 * 1024;
  var MAX_STRUCTURED_LINKS = 1e4;
  var MAX_STRUCTURED_FRAGMENTS = 3e4;
  var MAX_LINK_FRAGMENTS_PER_LINK = 64;
  var MAX_STRUCTURED_DESTINATIONS = 5e3;
  var MAX_LINK_URI_CHARS = 8192;
  var OWN_UI2 = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style";
  function rounded2(value) {
    return Math.round(value * 1e3) / 1e3;
  }
  function checkpoint2(options) {
    var _a;
    if ((_a = options.shouldCancel) == null ? void 0 : _a.call(options)) throw new Error("CANCELLED");
  }
  function intersects(element, slice) {
    return element.y < slice.top + slice.height && element.y + element.height > slice.top;
  }
  function layoutStructuredElements(elements, slices, sourceWidth = Number.POSITIVE_INFINITY) {
    const pages = slices.map(() => []);
    const encoder = new TextEncoder();
    let truncated = false;
    let total = 0;
    let characters = 0;
    let jsonBytes = 0;
    for (const element of elements) {
      if (![element.x, element.y, element.width, element.height].every(Number.isFinite) || element.width <= 0 || element.height <= 0) {
        truncated = true;
        continue;
      }
      for (let index = 0; index < slices.length; index++) {
        const slice = slices[index];
        const isText = element.type === "text";
        const center = element.y + element.height / 2;
        if (isText ? !(center >= slice.top && center < slice.top + slice.height) : !intersects(element, slice)) continue;
        if (pages[index].length >= MAX_STRUCTURED_ELEMENTS_PER_PAGE || total >= MAX_STRUCTURED_ELEMENTS || characters >= MAX_STRUCTURED_TEXT_CHARS) {
          truncated = true;
          break;
        }
        let placed = __spreadProps(__spreadValues({}, element), { y: rounded2(element.y - slice.top) });
        if (placed.type === "text") {
          const left = Math.max(0, placed.x);
          const right = Math.min(sourceWidth, placed.x + placed.width);
          const top = Math.max(0, placed.y);
          const bottom = Math.min(slice.height, placed.y + placed.height);
          if (right - left <= 0 || bottom - top <= 0) {
            truncated = true;
            continue;
          }
          placed = __spreadProps(__spreadValues({}, placed), { x: rounded2(left), y: rounded2(top), width: rounded2(right - left), height: rounded2(bottom - top) });
          if (characters + placed.text.length > MAX_STRUCTURED_TEXT_CHARS) {
            truncated = true;
            break;
          }
        }
        const bytes = encoder.encode(JSON.stringify(placed)).length + 1;
        if (jsonBytes + bytes > MAX_STRUCTURED_JSON_BYTES) {
          truncated = true;
          break;
        }
        pages[index].push(placed);
        total++;
        jsonBytes += bytes;
        if (placed.type === "text") characters += placed.text.length;
      }
    }
    return { pages, truncated };
  }
  function layoutStructuredLinks(captured, capturedDestinations, slices, sourceWidth) {
    const links = slices.map(() => []);
    const destinations = slices.map(() => []);
    let truncated = false;
    let linkCount = 0;
    let fragmentCount = 0;
    for (const link of captured) {
      const fragments = slices.map(() => []);
      for (const fragment of link.fragments) {
        for (let index = 0; index < slices.length; index++) {
          const slice = slices[index];
          const left = Math.max(0, fragment.x);
          const right = Math.min(sourceWidth, fragment.x + fragment.width);
          const top = Math.max(slice.top, fragment.y);
          const bottom = Math.min(slice.top + slice.height, fragment.y + fragment.height);
          if (right - left <= 0 || bottom - top <= 0) continue;
          if (fragments[index].length >= MAX_LINK_FRAGMENTS_PER_LINK || fragmentCount >= MAX_STRUCTURED_FRAGMENTS) {
            truncated = true;
            continue;
          }
          fragments[index].push({
            x: rounded2(left),
            y: rounded2(top - slice.top),
            width: rounded2(right - left),
            height: rounded2(bottom - top)
          });
          fragmentCount++;
        }
      }
      fragments.forEach((items, index) => {
        if (!items.length) return;
        if (linkCount >= MAX_STRUCTURED_LINKS) {
          truncated = true;
          return;
        }
        links[index].push({ fragments: items, action: link.action, description: link.description });
        linkCount++;
      });
    }
    for (const destination of capturedDestinations) {
      if (destinations.flat().length >= MAX_STRUCTURED_DESTINATIONS) {
        truncated = true;
        break;
      }
      let index = slices.findIndex((slice) => destination.y >= slice.top && destination.y < slice.top + slice.height);
      if (index < 0) index = destination.y < 0 ? 0 : slices.length - 1;
      if (index < 0) continue;
      const y = Math.max(0, Math.min(slices[index].height, destination.y - slices[index].top));
      destinations[index].push({ id: destination.id, y: rounded2(y) });
    }
    return { links, destinations, truncated };
  }
  function withoutHash(url) {
    const copy = new URL(url.href);
    copy.hash = "";
    return copy.href;
  }
  function collectStructuredLinks(document2, view, sourceWidth, sourceHeight, options = {}) {
    var _a, _b;
    const links = [];
    const destinations = [];
    const destinationTargets = /* @__PURE__ */ new Map();
    let skipped = 0;
    let truncated = false;
    let fragments = 0;
    const documentUrl = new URL(((_a = document2.location) == null ? void 0 : _a.href) || document2.baseURI);
    const anchors = Array.from(document2.querySelectorAll("a[href]"));
    for (const item of anchors) {
      checkpoint2(options);
      const anchor = item;
      if (!visibleTextParent(anchor, view) || anchor.matches(OWN_UI2) || anchor.closest(OWN_UI2)) continue;
      if (links.length >= MAX_STRUCTURED_LINKS || fragments >= MAX_STRUCTURED_FRAGMENTS) {
        truncated = true;
        break;
      }
      try {
        const raw = ((_b = anchor.getAttribute("href")) == null ? void 0 : _b.trim()) || "";
        if (!raw || Array.from(raw).some((character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127)) {
          skipped++;
          continue;
        }
        const url = new URL(raw, document2.baseURI);
        let action;
        if (url.hash.length > 1 && withoutHash(url) === withoutHash(documentUrl)) {
          let id;
          try {
            id = decodeURIComponent(url.hash.slice(1));
          } catch (e) {
            skipped++;
            continue;
          }
          const target = document2.getElementById(id) || Array.from(document2.getElementsByName(id))[0];
          if (!target || !visibleTextParent(target, view)) {
            skipped++;
            continue;
          }
          let destination = destinationTargets.get(target);
          if (!destination) {
            if (destinations.length >= MAX_STRUCTURED_DESTINATIONS) {
              truncated = true;
              skipped++;
              continue;
            }
            const targetRect = target.getBoundingClientRect();
            if (!Number.isFinite(targetRect.top)) {
              skipped++;
              continue;
            }
            destination = `dest-${destinationTargets.size}`;
            destinationTargets.set(target, destination);
            destinations.push({
              id: destination,
              y: rounded2(Math.max(0, Math.min(sourceHeight, targetRect.top + view.scrollY)))
            });
          }
          action = { type: "goto", destination };
        } else {
          if (!["http:", "https:"].includes(url.protocol) || url.href.length > MAX_LINK_URI_CHARS) {
            skipped++;
            continue;
          }
          action = { type: "uri", uri: url.href };
        }
        const clientRects = typeof anchor.getClientRects === "function" ? Array.from(anchor.getClientRects()) : [];
        const rectangles = clientRects.length ? clientRects : [anchor.getBoundingClientRect()];
        const lineFragments = [];
        for (const rectangle of rectangles) {
          const x = rectangle.left + view.scrollX;
          const y = rectangle.top + view.scrollY;
          if (![x, y, rectangle.width, rectangle.height].every(Number.isFinite) || rectangle.width <= 0 || rectangle.height <= 0 || x >= sourceWidth || x + rectangle.width <= 0 || y >= sourceHeight || y + rectangle.height <= 0) continue;
          if (lineFragments.length >= MAX_LINK_FRAGMENTS_PER_LINK || fragments >= MAX_STRUCTURED_FRAGMENTS) {
            truncated = true;
            break;
          }
          lineFragments.push({
            x: rounded2(x),
            y: rounded2(y),
            width: rounded2(rectangle.width),
            height: rounded2(rectangle.height)
          });
          fragments++;
        }
        if (!lineFragments.length) {
          skipped++;
          continue;
        }
        links.push({
          fragments: lineFragments,
          action,
          description: (anchor.getAttribute("aria-label") || anchor.textContent || "").trim().slice(0, 500)
        });
      } catch (e) {
        skipped++;
      }
    }
    return { links, destinations, skipped, truncated };
  }
  function androidColor(value) {
    const input = value.trim().toLowerCase();
    if (!input || input === "transparent") return null;
    const short = /^#([0-9a-f]{3,4})$/i.exec(input);
    if (short) {
      const digits = short[1].split("").map((character) => character + character).join("");
      return androidColor(`#${digits}`);
    }
    const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(input);
    if (hex) return hex[2] ? `#${hex[2]}${hex[1]}`.toUpperCase() : `#${hex[1]}`.toUpperCase();
    const rgb = /^rgba?\(\s*([^)]*)\)$/.exec(input);
    if (!rgb) return null;
    const parts = rgb[1].split(/[\s,\/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (part) => {
      const number = Number.parseFloat(part);
      if (!Number.isFinite(number)) return null;
      return Math.round(Math.max(0, Math.min(255, part.endsWith("%") ? number * 2.55 : number)));
    };
    const channels = parts.slice(0, 3).map(channel);
    if (channels.some((channel2) => channel2 === null)) return null;
    let alpha = 255;
    if (parts.length >= 4) {
      const parsed = Number.parseFloat(parts[3]);
      if (!Number.isFinite(parsed)) return null;
      alpha = Math.round(Math.max(0, Math.min(1, parts[3].endsWith("%") ? parsed / 100 : parsed)) * 255);
    }
    if (alpha === 0) return null;
    const hexChannel = (number) => number.toString(16).padStart(2, "0");
    const color = channels.map(hexChannel).join("");
    return alpha === 255 ? `#${color}`.toUpperCase() : `#${hexChannel(alpha)}${color}`.toUpperCase();
  }
  function decoration(element, style, rect, view) {
    const x = rect.left + view.scrollX;
    const y = rect.top + view.scrollY;
    const base = { x: rounded2(x), y: rounded2(y), width: rounded2(rect.width), height: rounded2(rect.height) };
    const fill = androidColor(style.backgroundColor);
    const radius = Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0);
    const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].map((value) => Math.max(0, Number.parseFloat(value) || 0));
    const colors = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor].map(androidColor);
    const styles = [style.borderTopStyle, style.borderRightStyle, style.borderBottomStyle, style.borderLeftStyle];
    const visibleBorders = widths.map((width, index) => ({ width, color: colors[index], style: styles[index] })).filter((border) => border.width > 0 && border.color && border.style !== "none" && border.style !== "hidden");
    if (!visibleBorders.length) return fill ? [__spreadProps(__spreadValues({ type: "rect" }, base), { fill, radius })] : [];
    const uniform = visibleBorders.length === 4 && widths.every((width) => width === widths[0]) && colors.every((color) => color === colors[0]) && styles.every((value) => value === "solid");
    if (uniform) {
      return [__spreadProps(__spreadValues(__spreadValues({ type: "rect" }, base), fill ? { fill } : {}), { stroke: colors[0], strokeWidth: widths[0], radius })];
    }
    const output = fill ? [__spreadProps(__spreadValues({ type: "rect" }, base), { fill, radius })] : [];
    const sides = [
      { x, y, width: rect.width, height: widths[0], color: colors[0] },
      { x: x + rect.width - widths[1], y, width: widths[1], height: rect.height, color: colors[1] },
      { x, y: y + rect.height - widths[2], width: rect.width, height: widths[2], color: colors[2] },
      { x, y, width: widths[3], height: rect.height, color: colors[3] }
    ];
    sides.forEach((side, index) => {
      if (widths[index] <= 0 || !side.color || styles[index] === "none" || styles[index] === "hidden") return;
      output.push({
        type: "rect",
        x: rounded2(side.x),
        y: rounded2(side.y),
        width: rounded2(side.width),
        height: rounded2(side.height),
        fill: side.color,
        radius: 0
      });
    });
    return output;
  }
  function imageFit(style) {
    return style.objectFit === "cover" || style.objectFit === "contain" ? style.objectFit : "fill";
  }
  async function captureStructuredDocument(document2, options = {}) {
    var _a, _b;
    const view = document2.defaultView;
    if (!view || !document2.body) throw new Error("EMPTY_PAGE");
    checkpoint2(options);
    const width = Math.ceil(Math.max(document2.documentElement.scrollWidth, document2.body.scrollWidth, view.innerWidth));
    const bodyRect = document2.body.getBoundingClientRect();
    const height = Math.ceil(Math.max(document2.body.scrollHeight, bodyRect.bottom + view.scrollY));
    if (width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (width > 8192 || height > 2e6) throw new Error("TOO_LARGE");
    const plan = planVisualSlices(width, height, boundariesOf(document2, width, options.contentRatio), options.maxPages || MAX_STRUCTURED_PAGES, options.contentRatio);
    if (!plan.slices.length) throw new Error("EMPTY_PAGE");
    const warnings = [];
    if (plan.truncated) warnings.push("\u9875\u9762\u8FC7\u957F\uFF0C\u7ED3\u6784\u5316\u5143\u7D20\u5DF2\u8FBE\u5230\u9875\u6570\u4E0A\u9650");
    const records = [];
    const images = [];
    const refsByUrl = /* @__PURE__ */ new Map();
    const resources = {};
    const fallbackTasks = [];
    let order = 0;
    let nodes = 0;
    let truncatedText = false;
    let unsupported = 0;
    let fallbackOverflow = 0;
    const record = (element) => {
      records.push({ order: order++, element });
    };
    const sourceUrl = ((_a = document2.location) == null ? void 0 : _a.href) || document2.baseURI || "";
    const htmlFill = androidColor(view.getComputedStyle(document2.documentElement).backgroundColor);
    if (htmlFill) record({ type: "rect", x: 0, y: 0, width, height, fill: htmlFill, radius: 0 });
    const addImage = (element, url, role, style) => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      let ref = refsByUrl.get(url);
      if (!ref) {
        ref = `img://structured-${images.length}`;
        refsByUrl.set(url, ref);
        const natural = element instanceof view.HTMLImageElement ? element.naturalWidth : rect.width;
        images.push({ ref, url, widthHint: Math.min(8192, Math.max(16, Math.round(natural || rect.width || 800))) });
      }
      record({
        type: "image",
        ref,
        x: rounded2(rect.left + view.scrollX),
        y: rounded2(rect.top + view.scrollY),
        width: rounded2(rect.width),
        height: rounded2(rect.height),
        role,
        fit: imageFit(style),
        radius: Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0)
      });
    };
    const addFallback = (element, role, decorationOnly, complex) => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (fallbackTasks.length >= MAX_LOCAL_FALLBACKS) {
        fallbackOverflow++;
        return;
      }
      const style = view.getComputedStyle(element);
      const ref = `img://${role}-${fallbackTasks.length}`;
      fallbackTasks.push({ element, ref, decorationOnly, complex });
      record({
        type: "image",
        ref,
        x: rounded2(rect.left + view.scrollX),
        y: rounded2(rect.top + view.scrollY),
        width: rounded2(rect.width),
        height: rounded2(rect.height),
        role,
        fit: "fill",
        radius: Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0)
      });
    };
    const walker = document2.createTreeWalker(
      document2.body,
      1 | 4
      /* element and text nodes */
    );
    let current = walker.nextNode();
    while (current) {
      checkpoint2(options);
      if (++nodes > MAX_DOM_NODES) {
        truncatedText = true;
        break;
      }
      if (current.nodeType === view.Node.TEXT_NODE) {
        const text = current;
        const parent = text.parentElement;
        if (!parent || !(text.textContent || "").trim() || parent.closest("svg,canvas,script,style,noscript,iframe,object,embed") || !visibleTextParent(parent, view)) {
          current = walker.nextNode();
          continue;
        }
        const style2 = view.getComputedStyle(parent);
        if (style2.writingMode && style2.writingMode !== "horizontal-tb") {
          truncatedText = true;
          current = walker.nextNode();
          continue;
        }
        const laidOut2 = textNodeLines(document2, text, options);
        if (!laidOut2.complete) truncatedText = true;
        const weight = Number.parseInt(style2.fontWeight, 10);
        const bold = /bold/i.test(style2.fontWeight) || Number.isFinite(weight) && weight >= 600;
        const fontSize = Number.parseFloat(style2.fontSize);
        const color = androidColor(style2.color) || "#111111";
        for (const line of laidOut2.lines) {
          if (!Number.isFinite(fontSize) || fontSize < 1 || fontSize > 512) {
            truncatedText = true;
            continue;
          }
          record({
            type: "text",
            text: line.text,
            x: rounded2(line.rect.left + view.scrollX),
            y: rounded2(line.rect.top + view.scrollY),
            width: rounded2(line.rect.width),
            height: rounded2(line.rect.height),
            fontSize,
            bold,
            italic: /italic|oblique/i.test(style2.fontStyle),
            color
          });
        }
        current = walker.nextNode();
        continue;
      }
      const element = current;
      const tag = element.tagName.toUpperCase();
      if (element.matches(OWN_UI2) || element.closest(OWN_UI2) || ((_b = element.parentElement) == null ? void 0 : _b.closest("svg,canvas")) || element.closest("[hidden],[aria-hidden='true'],[inert],script,style,noscript,iframe,object,embed") || !visibleTextParent(element, view)) {
        current = walker.nextNode();
        continue;
      }
      const rect = element.getBoundingClientRect();
      const style = view.getComputedStyle(element);
      if (tag === "IMG") {
        const source = imageSource(element);
        if (!source) warnings.push("\u5DF2\u8DF3\u8FC7\u65E0\u6709\u6548\u5730\u5740\u7684\u5360\u4F4D\u56FE\u7247");
        else {
          try {
            addImage(element, new URL(source, sourceUrl).href, "image", style);
          } catch (e) {
            warnings.push("\u5DF2\u8DF3\u8FC7\u5730\u5740\u65E0\u6548\u7684\u56FE\u7247");
          }
        }
      } else if (tag === "VIDEO") {
        const poster = element.poster;
        if (poster) {
          try {
            addImage(element, new URL(poster, sourceUrl).href, "image", style);
          } catch (e) {
            unsupported++;
          }
        } else unsupported++;
      } else if (tag === "SVG") addFallback(element, "icon", false, false);
      else if (tag === "CANVAS") addFallback(element, "fallback", false, true);
      else if (["IFRAME", "OBJECT", "EMBED"].includes(tag)) unsupported++;
      else if (rect.width > 0 && rect.height > 0) {
        const complex = Boolean(style.backgroundImage && style.backgroundImage !== "none" || style.clipPath && style.clipPath !== "none" || style.maskImage && style.maskImage !== "none");
        if (complex) addFallback(element, "fallback", true, true);
        else decoration(element, style, rect, view).forEach(record);
      }
      current = walker.nextNode();
    }
    let cursor = 0;
    let failedFallbacks = 0;
    let complexFallbacks = 0;
    let totalCharacters = 0;
    const failedRefs = /* @__PURE__ */ new Set();
    const worker = async () => {
      var _a2;
      while (cursor < fallbackTasks.length) {
        checkpoint2(options);
        const index = cursor++;
        const task = fallbackTasks[index];
        try {
          const resource = await rasterizeIndependentElement(document2, task.element, __spreadProps(__spreadValues({}, options), {
            decorationOnly: task.decorationOnly
          }));
          totalCharacters += resource.data.length;
          if (totalCharacters > MAX_TOTAL_IMAGE_CHARS2) throw new Error("TOO_LARGE");
          resources[task.ref] = resource;
          if (task.complex) complexFallbacks++;
        } catch (error) {
          if (error instanceof Error && ["CANCELLED", "TOO_LARGE"].includes(error.message)) throw error;
          failedRefs.add(task.ref);
          failedFallbacks++;
        } finally {
          (_a2 = options.onProgress) == null ? void 0 : _a2.call(options, index + 1, fallbackTasks.length, "resources");
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, fallbackTasks.length) }, worker));
    const finalElements = records.filter((item) => !(item.element.type === "image" && failedRefs.has(item.element.ref))).sort((a, b) => a.order - b.order).map((item) => item.element);
    if (!finalElements.length) throw new Error("EMPTY_PAGE");
    const laidOut = layoutStructuredElements(finalElements, plan.slices, width);
    const collectedLinks = collectStructuredLinks(document2, view, width, height, options);
    const linkLayout = layoutStructuredLinks(collectedLinks.links, collectedLinks.destinations, plan.slices, width);
    if (truncatedText || laidOut.truncated) warnings.push("\u53EF\u89C1\u5143\u7D20\u8FC7\u591A\u6216\u5750\u6807\u4E0D\u53D7\u652F\u6301\uFF0C\u7ED3\u6784\u5316\u5185\u5BB9\u5DF2\u6309\u5B89\u5168\u4E0A\u9650\u622A\u65AD");
    if (collectedLinks.skipped) warnings.push(`${collectedLinks.skipped} \u4E2A\u65E0\u6548\u3001\u4E0D\u53EF\u89C1\u6216\u4E0D\u5B89\u5168\u7684\u94FE\u63A5\u5DF2\u8DF3\u8FC7`);
    if (collectedLinks.truncated || linkLayout.truncated) warnings.push("\u94FE\u63A5\u6216\u5185\u90E8\u76EE\u6807\u8D85\u8FC7\u5B89\u5168\u4E0A\u9650\uFF0C\u5DF2\u6309\u987A\u5E8F\u622A\u65AD");
    if (failedFallbacks) warnings.push(`${failedFallbacks} \u4E2A\u72EC\u7ACB\u56FE\u6807\u6216\u5C40\u90E8\u964D\u7EA7\u533A\u57DF\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (complexFallbacks) warnings.push(`${complexFallbacks} \u5904\u753B\u5E03\u6216\u590D\u6742\u80CC\u666F\u5DF2\u6309\u72EC\u7ACB\u5C40\u90E8\u56FE\u50CF\u4FDD\u7559\uFF0C\u672A\u751F\u6210\u6574\u9875\u622A\u56FE`);
    if (fallbackOverflow) warnings.push(`${fallbackOverflow} \u5904\u5C40\u90E8\u964D\u7EA7\u5185\u5BB9\u8D85\u8FC7\u6570\u91CF\u4E0A\u9650\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (unsupported) warnings.push(`${unsupported} \u5904\u5D4C\u5165\u5185\u5BB9\u65E0\u6CD5\u5B89\u5168\u62C6\u5206\uFF0C\u5DF2\u8DF3\u8FC7`);
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 3,
        meta: {
          title: document2.title.trim().slice(0, 300) || "Untitled",
          sourceUrl,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          layout: "structured"
        },
        pages: laidOut.pages.map((elements, index) => ({ blocks: [{
          type: "layout",
          sourceWidth: width,
          sourceHeight: plan.slices[index].height,
          elements,
          links: linkLayout.links[index],
          destinations: linkLayout.destinations[index]
        }] })),
        resources
      },
      images,
      warnings
    };
  }

  // src/print-options.ts
  var A4_WIDTH = 595;
  var A4_HEIGHT = 842;
  var LETTER_WIDTH = 612;
  var LETTER_HEIGHT = 792;
  var DEFAULT_PAPER = "a4";
  var DEFAULT_ORIENTATION = "portrait";
  var DEFAULT_MARGINS = { top: 48, right: 48, bottom: 48, left: 48 };
  var DEFAULT_PAGE_RANGE = "all";
  var DEFAULT_RATIO = 746 / 499;
  function paperDimensions(paper, orientation) {
    const isA4 = paper === "a4";
    const w = isA4 ? A4_WIDTH : LETTER_WIDTH;
    const h = isA4 ? A4_HEIGHT : LETTER_HEIGHT;
    return orientation === "landscape" ? { width: h, height: w } : { width: w, height: h };
  }
  function computeContentGeometry(print) {
    const { width: pageWidth, height: pageHeight } = paperDimensions(print.paper, print.orientation);
    const left = print.margins.left;
    const right = print.margins.right;
    const top = print.margins.top;
    const bottom = print.margins.bottom;
    const contentLeft = left;
    const contentTop = top;
    const contentRight = pageWidth - right;
    const contentBottom = pageHeight - Math.max(bottom, 28);
    const contentWidth = contentRight - contentLeft;
    const contentHeight = contentBottom - contentTop;
    return {
      contentLeft,
      contentTop,
      contentRight,
      contentBottom,
      contentWidth,
      contentHeight,
      contentRatio: contentHeight / contentWidth
    };
  }
  function isValidMargin(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 144;
  }
  function validatePageRange(raw) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.toLowerCase() === "all") return "all";
    const parts = trimmed.split(",").map((p) => p.trim());
    if (parts.some((p) => p === "")) throw new Error("\u9875\u8303\u56F4\u5305\u542B\u7A7A\u6BB5");
    if (parts.length > 100) throw new Error("\u9875\u8303\u56F4\u6BB5\u6570\u8FC7\u591A\uFF08\u6700\u591A 100 \u6BB5\uFF09");
    const intervals = [];
    for (const part of parts) {
      if (/^\d+$/.test(part)) {
        const page = Number(part);
        if (page === 0 || page > 1e5) throw new Error(`\u9875\u7801 ${page} \u8D85\u51FA\u8303\u56F4`);
        intervals.push([page, page]);
      } else if (/^\d+-\d+$/.test(part)) {
        const [aStr, bStr] = part.split("-");
        const a = Number(aStr);
        const b = Number(bStr);
        if (a === 0 || b === 0 || a > 1e5 || b > 1e5) throw new Error("\u9875\u7801\u8D85\u51FA\u8303\u56F4");
        if (a > b) throw new Error("\u9875\u8303\u56F4\u4E0D\u80FD\u9006\u5E8F");
        intervals.push([a, b]);
      } else {
        throw new Error(`\u9875\u8303\u56F4\u683C\u5F0F\u65E0\u6548\uFF1A${part}`);
      }
    }
    intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = [];
    for (const [start, end] of intervals) {
      const last = merged[merged.length - 1];
      if (last && start <= last[1] + 1) {
        last[1] = Math.max(last[1], end);
      } else {
        merged.push([start, end]);
      }
    }
    return merged.map(([s, e]) => s === e ? String(s) : `${s}-${e}`).join(",");
  }
  function validatePrintOptions(input) {
    let paper;
    if (input.paper === void 0) {
      paper = DEFAULT_PAPER;
    } else if (input.paper === "a4" || input.paper === "letter") {
      paper = input.paper;
    } else {
      throw new Error("\u7EB8\u5F20\u5FC5\u987B\u662F a4 \u6216 letter");
    }
    let orientation;
    if (input.orientation === void 0) {
      orientation = DEFAULT_ORIENTATION;
    } else if (input.orientation === "portrait" || input.orientation === "landscape") {
      orientation = input.orientation;
    } else {
      throw new Error("\u65B9\u5411\u5FC5\u987B\u662F portrait \u6216 landscape");
    }
    let margins;
    if (input.margins === void 0) {
      margins = __spreadValues({}, DEFAULT_MARGINS);
    } else if (input.margins && typeof input.margins === "object") {
      const m = input.margins;
      const top = m.top;
      const right = m.right;
      const bottom = m.bottom;
      const left = m.left;
      if (!isValidMargin(top) || !isValidMargin(right) || !isValidMargin(bottom) || !isValidMargin(left)) {
        throw new Error("\u8FB9\u8DDD\u5FC5\u987B\u662F 0\u2013144 pt \u4E4B\u95F4\u7684\u56DB\u4E2A\u6570\u503C");
      }
      margins = { top, right, bottom, left };
    } else {
      throw new Error("\u8FB9\u8DDD\u683C\u5F0F\u65E0\u6548");
    }
    const pageRange = input.pageRange === void 0 ? DEFAULT_PAGE_RANGE : validatePageRange(input.pageRange);
    const result = { paper, orientation, margins, pageRange };
    const geometry = computeContentGeometry(result);
    if (geometry.contentWidth < 72 || geometry.contentHeight < 72) {
      throw new Error(`\u5185\u5BB9\u533A\u57DF ${Math.round(geometry.contentWidth)}\xD7${Math.round(geometry.contentHeight)} \u8FC7\u5C0F\uFF08\u81F3\u5C11 72\xD772 pt\uFF09`);
    }
    return result;
  }
  function printOptionsFromStorage(readValue2) {
    const rawPaper = readValue2("printPaper", "");
    const rawOrientation = readValue2("printOrientation", "");
    const rawMargins = readValue2("printMargins", "");
    const rawPageRange = readValue2("printPageRange", "");
    const partial = {};
    if (rawPaper) partial.paper = rawPaper;
    if (rawOrientation) partial.orientation = rawOrientation;
    if (rawPageRange) partial.pageRange = rawPageRange;
    if (rawMargins === "none") {
      partial.margins = { top: 0, right: 0, bottom: 0, left: 0 };
    } else if (rawMargins === "default") {
      partial.margins = __spreadValues({}, DEFAULT_MARGINS);
    } else if (rawMargins) {
      const parts = rawMargins.split(",").map((p) => p.trim());
      if (parts.length === 4 && parts.every((p) => p !== "")) {
        const nums = parts.map((p) => Number(p));
        if (nums.every(isValidMargin)) {
          partial.margins = { top: nums[0], right: nums[1], bottom: nums[2], left: nums[3] };
        }
      }
    }
    try {
      return validatePrintOptions(partial);
    } catch (e) {
      return validatePrintOptions({});
    }
  }
  function confirmPrintOptions(print) {
    const geo = computeContentGeometry(print);
    const marginStr = `${print.margins.top},${print.margins.right},${print.margins.bottom},${print.margins.left}`;
    return `${print.paper.toUpperCase()} ${print.orientation === "portrait" ? "\u7EB5\u5411" : "\u6A2A\u5411"} \xB7 \u8FB9\u8DDD ${marginStr} pt \xB7 \u5185\u5BB9 ${Math.round(geo.contentWidth)}\xD7${Math.round(geo.contentHeight)} pt \xB7 \u8303\u56F4 ${print.pageRange}`;
  }

  // src/main.ts
  var BUTTON_ID = "pdf-blitzkrieg-generate";
  var STYLE_ID = "pdf-blitzkrieg-style";
  var IMAGE_CONCURRENCY = 4;
  var PAGE_BUDGET_MS = 18e4;
  var IMAGE_BUDGET_MS = 9e4;
  var TOTAL_BUDGET_MS = 8 * 6e4;
  function layoutMode() {
    const saved = readValue("layoutMode", "structured");
    return saved === "visual" || saved === "article" ? saved : "structured";
  }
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
      GM_registerMenuCommand("\u4F7F\u7528\u5143\u7D20\u4FDD\u771F\u5E03\u5C40\uFF08\u9ED8\u8BA4\uFF09", () => {
        writeValue("layoutMode", "structured");
        alert("\u5DF2\u9009\u62E9\u5143\u7D20\u4FDD\u771F\uFF1A\u6587\u672C\u3001\u56FE\u7247\u3001\u56FE\u6807\u548C\u5BB9\u5668\u6309\u539F\u987A\u5E8F\u72EC\u7ACB\u8F93\u51FA");
      });
      GM_registerMenuCommand("\u4F7F\u7528\u6574\u9875\u5FEB\u7167\uFF08\u517C\u5BB9\u6A21\u5F0F\uFF09", () => {
        writeValue("layoutMode", "visual");
        alert("\u5DF2\u9009\u62E9\u6574\u9875\u5FEB\u7167\uFF1A\u4FDD\u7559\u5916\u89C2\uFF0C\u4F46\u9875\u9762\u4E3B\u4F53\u662F\u4F4D\u56FE\uFF0C\u4EC5\u5EFA\u8BAE\u517C\u5BB9\u590D\u6742\u9875\u9762\u65F6\u4F7F\u7528");
      });
      GM_registerMenuCommand("\u4F7F\u7528\u6B63\u6587\u91CD\u6392\uFF08\u6587\u7AE0\u6A21\u5F0F\uFF09", () => {
        writeValue("layoutMode", "article");
        alert("\u5DF2\u9009\u62E9\u6B63\u6587\u91CD\u6392\uFF1A\u9002\u5408\u6587\u7AE0\u9605\u8BFB\uFF0C\u4E0D\u4FDD\u7559\u7F51\u9875\u539F\u7248\u5E03\u5C40");
      });
      GM_registerMenuCommand("\u6253\u5370\u9009\u9879\uFF08\u7EB8\u5F20\uFF0F\u65B9\u5411\uFF0F\u8FB9\u8DDD\uFF0F\u9875\u8303\u56F4\uFF09", () => {
        const paperInput = prompt("\u7EB8\u5F20\uFF1Aa4 \u6216 letter", readValue("printPaper", DEFAULT_PAPER));
        if (paperInput === null) return;
        const orientationInput = prompt("\u65B9\u5411\uFF1Aportrait \u6216 landscape", readValue("printOrientation", DEFAULT_ORIENTATION));
        if (orientationInput === null) return;
        const marginsInput = prompt("\u8FB9\u8DDD\uFF1Adefault\u3001none \u6216 top,right,bottom,left\uFF08pt\uFF09", readValue("printMargins", "default"));
        if (marginsInput === null) return;
        const rangeInput = prompt("\u9875\u8303\u56F4\uFF1Aall \u6216 \u5982 1-3,5", readValue("printPageRange", DEFAULT_PAGE_RANGE));
        if (rangeInput === null) return;
        const paper = paperInput.trim().toLowerCase();
        const orientation = orientationInput.trim().toLowerCase();
        const mTrim = marginsInput.trim().toLowerCase();
        const pageRange = rangeInput.trim() || "all";
        let validated;
        try {
          const marginsObj = mTrim === "none" ? { top: 0, right: 0, bottom: 0, left: 0 } : mTrim === "default" ? __spreadValues({}, DEFAULT_MARGINS) : (() => {
            const parts = mTrim.split(",").map((p) => p.trim());
            if (parts.length !== 4 || parts.some((p) => p === "")) throw new Error("\u8FB9\u8DDD\u683C\u5F0F\u65E0\u6548\uFF1A\u9700\u8981\u56DB\u4E2A\u7528\u9017\u53F7\u5206\u9694\u7684\u6570\u503C");
            const nums = parts.map((p) => Number(p));
            if (nums.some((v) => !Number.isFinite(v) || v < 0 || v > 144)) throw new Error("\u8FB9\u8DDD\u683C\u5F0F\u65E0\u6548\uFF1A\u6BCF\u9879\u5FC5\u987B\u662F 0\u2013144 \u4E4B\u95F4\u7684\u6570\u503C");
            return { top: nums[0], right: nums[1], bottom: nums[2], left: nums[3] };
          })();
          validated = validatePrintOptions({ paper, orientation, margins: marginsObj, pageRange });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          alert(`\u8BBE\u7F6E\u65E0\u6548\uFF1A${message}`);
          return;
        }
        writeValue("printPaper", validated.paper);
        writeValue("printOrientation", validated.orientation);
        writeValue("printMargins", mTrim === "none" ? "none" : mTrim === "default" ? "default" : marginsInput.trim());
        writeValue("printPageRange", validated.pageRange);
        alert(confirmPrintOptions(validated));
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
      let pageTimedOut = false;
      const shouldCancel = () => this.cancelRequested || pageTimedOut;
      try {
        return await Promise.race([
          (async () => {
            await preparePage(document, { shouldCancel });
            this.checkpoint();
            const print = printOptionsFromStorage(readValue);
            const ratio = computeContentGeometry(print).contentRatio;
            const attachPrint = (extracted) => {
              extracted.contract.meta.print = {
                paper: print.paper,
                orientation: print.orientation,
                margins: __spreadValues({}, print.margins),
                pageRange: print.pageRange
              };
              return extracted;
            };
            if (layoutMode() === "article") {
              this.status("\u6B63\u5728\u91CD\u6392\u6B63\u6587\u2026");
              const extracted = extractDocument(document);
              if (extracted.contract.pages[0].blocks.length === 0) throw new Error("EMPTY_PAGE");
              return attachPrint(extracted);
            }
            const mode = layoutMode();
            this.status(mode === "structured" ? "\u6B63\u5728\u63D0\u53D6\u72EC\u7ACB\u7F51\u9875\u5143\u7D20\u2026" : "\u6B63\u5728\u4FDD\u7559\u6574\u9875\u89C6\u89C9\u5FEB\u7167\u2026");
            try {
              if (mode === "structured") {
                const structured = await captureStructuredDocument(document, {
                  shouldCancel,
                  onProgress: (completed, total) => {
                    if (this.running && total > 0) this.status(`\u5904\u7406\u72EC\u7ACB\u56FE\u6807\u4E0E\u5C40\u90E8\u5185\u5BB9 ${completed}/${total}\u2026`);
                  },
                  contentRatio: ratio
                });
                if (!structured.contract.pages.length) throw new Error("EMPTY_PAGE");
                return attachPrint(structured);
              }
              const visual = await captureVisualDocument(document, {
                shouldCancel,
                onProgress: (completed, total, phase) => {
                  if (!this.running) return;
                  this.status(phase === "resources" ? `\u5185\u8054\u89C6\u89C9\u8D44\u6E90 ${completed}/${total}\u2026` : `\u6E32\u67D3\u7F51\u9875\u5207\u7247 ${completed}/${total}\u2026`);
                },
                contentRatio: ratio
              });
              if (!visual.contract.pages.length) throw new Error("EMPTY_PAGE");
              return attachPrint(visual);
            } catch (error) {
              const code = error instanceof Error ? error.message : "STRUCTURED_RENDER_FAILED";
              if (code === "CANCELLED" || code === "PAGE_TIMEOUT") throw error;
              console.warn(`PDF Blitzkrieg ${mode} capture failed; using article fallback`, error);
              this.status(mode === "structured" ? "\u5143\u7D20\u63D0\u53D6\u4E0D\u53EF\u7528\uFF0C\u6B63\u5728\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\u2026" : "\u89C6\u89C9\u5FEB\u7167\u4E0D\u53EF\u7528\uFF0C\u6B63\u5728\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\u2026");
              const fallback = extractDocument(document);
              fallback.warnings.unshift(mode === "structured" ? `\u5143\u7D20\u4FDD\u771F\u751F\u6210\u5931\u8D25\uFF08${code}\uFF09\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\uFF1BPDF \u4E0D\u4FDD\u7559\u7F51\u9875\u539F\u5E03\u5C40` : `\u6574\u9875\u5FEB\u7167\u751F\u6210\u5931\u8D25\uFF08${code}\uFF09\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\uFF1BPDF \u4E0D\u4FDD\u7559\u7F51\u9875\u539F\u7248\u5E03\u5C40`);
              if (fallback.contract.pages[0].blocks.length === 0) throw new Error("EMPTY_PAGE");
              return attachPrint(fallback);
            }
          })(),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              pageTimedOut = true;
              reject(new Error("PAGE_TIMEOUT"));
            }, PAGE_BUDGET_MS);
          })
        ]);
      } finally {
        if (timer !== void 0) clearTimeout(timer);
      }
    }
    async loadImages(extracted) {
      let cursor = 0;
      let completed = 0;
      let totalCharacters = Object.values(extracted.contract.resources).reduce((sum, resource) => sum + resource.data.length, 0);
      const deadline = Date.now() + IMAGE_BUDGET_MS;
      const worker = async () => {
        while (cursor < extracted.images.length) {
          this.checkpoint();
          if (Date.now() >= deadline) throw new Error("IMAGE_TIMEOUT");
          const index = cursor++;
          const image = extracted.images[index];
          this.status(`\u5904\u7406\u56FE\u7247 ${Math.min(completed + 1, extracted.images.length)}/${extracted.images.length}\u2026`);
          try {
            let resource = await imageResource(image, { allowBrowserFormats: extracted.contract.version >= 2 });
            if (extracted.contract.version >= 2) resource = await normalizeImageResource(document, resource);
            this.checkpoint();
            totalCharacters += resource.data.length;
            if (totalCharacters > 44 * 1024 * 1024) throw new Error("TOO_LARGE");
            extracted.contract.resources[image.ref] = resource;
          } catch (error) {
            if (error instanceof Error && ["CANCELLED", "TOO_LARGE"].includes(error.message)) throw error;
            extracted.warnings.push(`\u5DF2\u8DF3\u8FC7\u56FE\u7247 ${image.ref}`);
            for (const page of extracted.contract.pages) {
              page.blocks = page.blocks.map((block) => {
                if (block.type === "layout" && Array.isArray(block.elements)) {
                  return __spreadProps(__spreadValues({}, block), { elements: block.elements.filter((element) => element.ref !== image.ref) });
                }
                return block;
              }).filter((block) => block.ref !== image.ref);
            }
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
      const layoutLabel = extracted.contract.meta.layout === "structured" ? "\u5143\u7D20\u4FDD\u771F" : extracted.contract.meta.layout === "visual" ? "\u6574\u9875\u5FEB\u7167" : "\u6B63\u6587\u91CD\u6392";
      this.status(warningCount ? `${layoutLabel} PDF \u5DF2\u751F\u6210 \xB7 ${warningCount} \u6761\u8B66\u544A` : `${layoutLabel} PDF \u5DF2\u751F\u6210 \xB7 ${result.pages || 0} \u9875`);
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
          return "\u9875\u9762\u5C55\u5F00\u6216\u5143\u7D20\u63D0\u53D6\u8D85\u65F6\uFF0C\u8BF7\u51CF\u5C11\u5185\u5BB9\u540E\u91CD\u8BD5";
        case "IMAGE_TIMEOUT":
          return "\u56FE\u7247\u5904\u7406\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5";
        case "EMPTY_PAGE":
          return "\u672A\u8BFB\u53D6\u5230\u53EF\u751F\u6210\u5185\u5BB9\uFF0C\u8BF7\u5C55\u5F00\u9875\u9762\u540E\u91CD\u8BD5";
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
