// ==UserScript==
// @name         PDF Blitzkrieg Extractor
// @namespace    dev.pdfblitzkrieg
// @version      0.4.0-rc.9
// @description  Preserve independent text, images, icons and decorations in browser order, then generate PDF through the local Android bridge.
// @match        *://*/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      127.0.0.1
// @connect      *
// @run-at       document-idle
// @license      MPL-2.0
// ==/UserScript==
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 YDW99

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
  var __objRest = (source, exclude) => {
    var target = {};
    for (var prop in source)
      if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
        target[prop] = source[prop];
    if (source != null && __getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(source)) {
        if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
          target[prop] = source[prop];
      }
    return target;
  };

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
      const modernFn = modern.xmlHttpRequest;
      return (options) => modernFn(options);
    }
    if (typeof fetch === "function") return fetchRequester;
    throw new Error("BRIDGE_API_UNAVAILABLE");
  }
  function rawRequest(options) {
    return new Promise((resolve, reject) => {
      const _a = options, { signal: rawSignal } = _a, requestOptions = __objRest(_a, ["signal"]);
      const signal = rawSignal;
      const isAborted = () => Boolean(signal && signal.aborted);
      if (isAborted()) {
        reject(new Error("CANCELLED"));
        return;
      }
      let request;
      try {
        request = requester();
      } catch (error) {
        reject(error);
        return;
      }
      let settled = false;
      let abort;
      let abortWhenReady = false;
      let timer;
      const removeSignalListener = () => {
        try {
          signal == null ? void 0 : signal.removeEventListener("abort", onExternalAbort);
        } catch (e) {
        }
      };
      const finish = (callback) => {
        if (settled) return;
        settled = true;
        if (timer !== void 0) clearTimeout(timer);
        removeSignalListener();
        callback();
      };
      function onExternalAbort() {
        if (settled) return;
        settled = true;
        if (timer !== void 0) clearTimeout(timer);
        removeSignalListener();
        if (abort) {
          try {
            abort();
          } catch (e) {
          }
        } else abortWhenReady = true;
        reject(new Error("CANCELLED"));
      }
      const timeoutMs = Number(options.timeout || 0);
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          if (timer !== void 0) clearTimeout(timer);
          removeSignalListener();
          try {
            abort == null ? void 0 : abort();
          } catch (e) {
          }
          reject(new Error("TIMEOUT"));
        }, timeoutMs);
      }
      if (signal && typeof signal.addEventListener === "function") {
        try {
          signal.addEventListener("abort", onExternalAbort, { once: true });
        } catch (e) {
        }
      }
      try {
        const handle = request(__spreadProps(__spreadValues({}, requestOptions), {
          onload: (response) => finish(() => resolve(response)),
          onerror: () => finish(() => reject(new Error("NETWORK"))),
          onabort: () => finish(() => reject(new Error("CANCELLED"))),
          ontimeout: () => finish(() => reject(new Error("TIMEOUT")))
        }));
        if (handle && typeof handle.abort === "function") {
          abort = handle.abort.bind(handle);
        }
        if (abortWhenReady || isAborted()) {
          if (!settled) onExternalAbort();
          else if (settled && abortWhenReady) {
            try {
              abort == null ? void 0 : abort();
            } catch (e) {
            }
          }
        }
        if (handle && typeof handle.then === "function") {
          Promise.resolve(handle).then(
            (value) => {
              if (value && typeof value.status === "number") {
                finish(() => resolve(value));
              }
            },
            (error) => {
              const message = error instanceof Error ? `${error.name} ${error.message}` : String(error || "");
              finish(() => reject(new Error(/timeout|timed\s*out/i.test(message) ? "TIMEOUT" : "NETWORK")));
            }
          );
        }
      } catch (error) {
        finish(() => reject(error instanceof Error ? error : new Error("NETWORK")));
      }
    });
  }
  async function jsonRequest(port, method, path, token2 = "", body, timeout = 15e3, extra) {
    const started = Date.now();
    const response = await rawRequest(__spreadValues({
      method,
      url: `http://127.0.0.1:${port}${path}`,
      headers: __spreadValues(__spreadValues(__spreadValues({}, body !== void 0 ? { "Content-Type": "application/json; charset=utf-8" } : {}), token2 ? { "X-Blitzkrieg-Token": token2 } : {}), (extra == null ? void 0 : extra.headers) || {}),
      data: body,
      timeout
    }, (extra == null ? void 0 : extra.signal) ? { signal: extra.signal } : {}));
    let json = {};
    try {
      const parsed = JSON.parse(response.responseText || "{}");
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        json = parsed;
      } else {
        console.warn("PDF Blitzkrieg non-object JSON response ignored", String(response.responseText || "").length);
      }
    } catch (e) {
    }
    return { status: response.status, body: json, durationMs: Date.now() - started };
  }
  async function healthy(port) {
    try {
      const result = await jsonRequest(port, "GET", "/v1/health", "", void 0, 700);
      return result.status === 200 && result.body.ok === true && Array.isArray(result.body.contractVersions) && result.body.contractVersions.includes(4);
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

  // src/image-utils.ts
  function bestSrcset(value) {
    if (!value) return "";
    const candidates = [];
    const length = value.length;
    let index = 0;
    const isSpace = (ch) => /\s/.test(ch);
    while (index < length) {
      while (index < length && (isSpace(value[index]) || value[index] === ",")) index++;
      if (index >= length) break;
      const start = index;
      while (index < length && !isSpace(value[index])) index++;
      let url = value.slice(start, index);
      if (!url) continue;
      if (url.endsWith(",")) {
        url = url.replace(/,+$/, "");
        if (url) candidates.push({ url, kind: "x", score: 1 });
        continue;
      }
      const descStart = index;
      let parens = 0;
      while (index < length) {
        const ch = value[index];
        if (ch === "(") parens++;
        else if (ch === ")" && parens > 0) parens--;
        else if (ch === "," && parens === 0) break;
        index++;
      }
      const descriptor = value.slice(descStart, index).trim();
      let kind = "x";
      let score = 1;
      if (descriptor) {
        const match = /^(\d+(?:\.\d+)?)([wx])$/.exec(descriptor);
        if (!match) continue;
        score = Number(match[1]);
        if (!(score > 0) || match[2] === "w" && !Number.isInteger(score)) continue;
        kind = match[2];
      }
      candidates.push({ url, kind, score });
    }
    const pool = candidates.some((candidate) => candidate.kind === "x") ? candidates.filter((candidate) => candidate.kind === "x") : candidates;
    let best = "";
    let bestScore = -1;
    for (const candidate of pool) {
      if (candidate.score > bestScore) {
        best = candidate.url;
        bestScore = candidate.score;
      }
    }
    return best;
  }
  function decodeBase64Prefix(source, maxChars = 64) {
    const match = /^data:image\/[a-z0-9.+-]+;base64,([\s\S]+)$/i.exec(source);
    if (!match) return null;
    try {
      const clean = match[1].replace(/\s+/g, "");
      const binary = atob(clean.slice(0, Math.min(clean.length - clean.length % 4, maxChars)));
      return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    } catch (e) {
      return null;
    }
  }
  function isPlaceholderSource(source) {
    if (!source || source === "about:blank" || /^data:image\/gif;base64,R0lGODlhAQAB/i.test(source)) return true;
    if (!/^data:image\/(?:png|webp);base64,/i.test(source)) return false;
    const bytes = decodeBase64Prefix(source, 64);
    if (bytes && bytes.length >= 24 && bytes[0] === 137 && bytes[1] === 80) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return view.getUint32(16) === 1 && view.getUint32(20) === 1;
    }
    if (bytes && bytes.length >= 30 && String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) === "VP8X") {
      const w = (bytes[24] | bytes[25] << 8 | bytes[26] << 16) + 1;
      const h = (bytes[27] | bytes[28] << 8 | bytes[29] << 16) + 1;
      if (w === 1 && h === 1) return true;
    }
    return false;
  }

  // src/contract-v4.ts
  function safeSourceUrl(value) {
    try {
      const u = new URL(value || "");
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      if (!u.hostname || u.username || u.password || u.href.length > 8192) return "";
      if (/[\u0000-\u0020\u007F]/.test(u.href)) return "";
      return u.href;
    } catch (e) {
      return "";
    }
  }
  var DEFAULT_H_CAP = 2e4;
  var DEFAULT_P_CAP = 200;
  var MAX_PAGE_PT = 13999.5;
  function cleanSingleLine(value, maxLen = 500, fallback = "unspecified") {
    const cleaned = String(value || "").replace(/[\u0000-\u001F\u007F\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
    const result = (cleaned || fallback).slice(0, maxLen).trim();
    return result || fallback;
  }
  function buildDefaultEnvelope(partial = {}) {
    const strategy = partial.strategy === "viewport-sequence" ? "viewport-sequence" : "document";
    return {
      strategy,
      interactionState: partial.interactionState === "expand-all" ? "expand-all" : "visible",
      colorSpace: "srgb",
      scrollLazyLoad: partial.scrollLazyLoad !== void 0 ? partial.scrollLazyLoad : true,
      lazyReturnToTop: partial.lazyReturnToTop !== void 0 ? partial.lazyReturnToTop : true,
      animationFreeze: partial.animationFreeze !== void 0 ? partial.animationFreeze : true,
      stickyMode: partial.stickyMode || (strategy === "document" ? "in-flow" : "viewport"),
      fixedMode: partial.fixedMode || (strategy === "document" ? "once-ledger" : "per-viewport"),
      hCap: Number.isFinite(partial.hCap) && partial.hCap >= 64 ? partial.hCap : DEFAULT_H_CAP,
      pCap: Number.isFinite(partial.pCap) ? Math.max(1, Math.min(DEFAULT_P_CAP, Math.floor(partial.pCap))) : DEFAULT_P_CAP,
      finalHeightPx: Number.isFinite(partial.finalHeightPx) && partial.finalHeightPx >= 0 ? partial.finalHeightPx : 0,
      coverageRatio: Number.isFinite(partial.coverageRatio) ? Math.max(0, Math.min(1, partial.coverageRatio)) : 1,
      stopReason: partial.stopReason || "complete",
      frozen: partial.frozen !== void 0 ? partial.frozen : true,
      snapshotId: partial.snapshotId && /^[A-Za-z0-9_-]{1,128}$/.test(partial.snapshotId) ? partial.snapshotId : "default"
    };
  }
  function fingerprintText(input) {
    const seeds = [2166136261, 2654435769, 2246822507, 3266489909];
    let hex = "";
    for (let s = 0; s < seeds.length; s++) {
      let hash = seeds[s] >>> 0;
      for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i) & 65535;
        hash = Math.imul(hash, 16777619) >>> 0;
      }
      hex += ("00000000" + hash.toString(16)).slice(-8);
    }
    return hex;
  }
  function canonicalJson(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
    const obj = value;
    const keys = Object.keys(obj).filter((k) => obj[k] !== void 0).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(obj[k])).join(",") + "}";
  }
  function computeContentFingerprint(contract) {
    return fingerprintText(canonicalJson({
      pages: contract.pages || [],
      resources: contract.resources || {},
      losses: contract.losses || []
    }));
  }
  var LOSS_CODE_RE = /^[A-Z][A-Z0-9_]{2,63}$/;
  var MECHANISM_RE = /^M([0-9]|1[0-3])$/;
  function makeLoss(entry) {
    if (!LOSS_CODE_RE.test(entry.code) || !MECHANISM_RE.test(entry.mechanism)) return null;
    const count = Math.floor(Number(entry.count));
    if (!Number.isFinite(count) || count < 1) return null;
    const out = {
      code: entry.code,
      count: Math.min(1e7, count),
      mechanism: entry.mechanism,
      reason: cleanSingleLine(entry.reason, 500),
      severity: entry.severity || "warn"
    };
    if (entry.bbox) {
      const b = entry.bbox;
      if ([b.x, b.y, b.width, b.height].every(Number.isFinite) && b.width > 0 && b.height > 0) {
        out.bbox = { x: Math.round(b.x * 1e3) / 1e3, y: Math.round(b.y * 1e3) / 1e3, width: Math.max(0.5, Math.round(b.width * 1e3) / 1e3), height: Math.max(0.5, Math.round(b.height * 1e3) / 1e3) };
      }
    } else {
      out.bbox = null;
    }
    if (entry.category) out.category = entry.category;
    if (entry.sliceIndex !== void 0 && entry.sliceIndex !== null && entry.sliceIndex >= 0) out.sliceIndex = Math.floor(entry.sliceIndex);
    return out;
  }
  function finalizeLosses(entries, maxEntries = 1e4) {
    const valid = [];
    for (const item of entries) {
      if (!item) continue;
      const clean = makeLoss(item);
      if (clean) valid.push(clean);
    }
    if (valid.length <= maxEntries) return valid;
    const kept = valid.slice(0, maxEntries - 1);
    const rest = valid.slice(maxEntries - 1);
    const overflowCount = rest.reduce((sum, item) => sum + item.count, 0);
    kept.push({
      code: "PAGE_BUDGET_REACHED",
      count: Math.max(1, overflowCount),
      bbox: null,
      mechanism: "M5",
      reason: cleanSingleLine(`Loss ledger capped at ${maxEntries} entries; ${rest.length} distinct entries aggregated (${overflowCount} items)`),
      severity: "warn"
    });
    return kept;
  }
  function applyCssTextTransform(text, transform) {
    if (transform === "uppercase") return text.toUpperCase();
    if (transform === "lowercase") return text.toLowerCase();
    if (transform === "capitalize") {
      return text.replace(/(^|\s)(\S)/g, (_m, space, ch) => space + ch.toUpperCase());
    }
    return text;
  }

  // src/extractor.ts
  var ignored = "script,style,noscript,nav,form,aside,svg,canvas,iframe,footer,[role='navigation'],[role='contentinfo']";
  var negativeMarker = /comment|sidebar|footer|nav|menu|related|recommend|cookie|consent|paywall|subscribe/i;
  var BLOCK_BOUNDARY = /^(H[1-6]|P|LI|BLOCKQUOTE|PRE|TABLE|IMG|DIV|SECTION|ARTICLE|MAIN|UL|OL)$/;
  var MAX_ARTICLE_PAGES = 500;
  var MAX_ARTICLE_BLOCKS_PER_PAGE = 2e3;
  var MAX_ARTICLE_TOTAL_BLOCKS = 2e4;
  var MAX_ARTICLE_PARAGRAPH_CHARS = 1e6;
  var MAX_ARTICLE_TABLE_ROWS = 2e3;
  var MAX_ARTICLE_TABLE_COLS = 24;
  var MAX_ARTICLE_CELL_CHARS = 1e5;
  var hiddenCache = /* @__PURE__ */ new WeakMap();
  function hidden(element) {
    var _a;
    const cached = hiddenCache.get(element);
    if (cached !== void 0) return cached;
    let result = Boolean(element.closest("[hidden],[aria-hidden='true'],[inert]"));
    if (!result) {
      try {
        const style = (_a = element.ownerDocument.defaultView) == null ? void 0 : _a.getComputedStyle(element);
        result = (style == null ? void 0 : style.display) === "none" || (style == null ? void 0 : style.visibility) === "hidden" || (style == null ? void 0 : style.visibility) === "collapse";
      } catch (e) {
        result = false;
      }
    }
    hiddenCache.set(element, result);
    return result;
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
    var _a;
    hiddenCache = /* @__PURE__ */ new WeakMap();
    const body = document2.body || document2.documentElement;
    const stats = /* @__PURE__ */ new WeakMap();
    const skipped = /* @__PURE__ */ new WeakSet();
    const postorder = [];
    const stack = [{ el: body, parentSkip: false }];
    while (stack.length) {
      const { el, parentSkip } = stack.pop();
      if (parentSkip) continue;
      const style = (_a = document2.defaultView) == null ? void 0 : _a.getComputedStyle(el);
      const skipHere = el.hasAttribute("hidden") || el.hasAttribute("inert") || el.getAttribute("aria-hidden") === "true" || el.matches(ignored) || (style == null ? void 0 : style.display) === "none" || (style == null ? void 0 : style.visibility) === "hidden" || (style == null ? void 0 : style.visibility) === "collapse";
      if (skipHere) {
        skipped.add(el);
        hiddenCache.set(el, true);
        continue;
      }
      hiddenCache.set(el, false);
      postorder.push(el);
      stats.set(el, { textLen: 0, paraLen: 0, headings: 0, landmarks: 0 });
      for (const child of Array.from(el.children)) stack.push({ el: child, parentSkip: false });
    }
    for (let i = postorder.length - 1; i >= 0; i--) {
      const el = postorder[i];
      const own = stats.get(el);
      let textLen = 0;
      let paraLen = 0;
      let headings = /^H[1-3]$/.test(el.tagName) ? 1 : 0;
      let landmarks = /^(ARTICLE|MAIN)$/.test(el.tagName) ? 1 : 0;
      for (const child of Array.from(el.children)) {
        if (skipped.has(child)) continue;
        const cs = stats.get(child);
        if (!cs) continue;
        textLen += cs.textLen;
        paraLen += cs.paraLen;
        headings += cs.headings;
        landmarks += cs.landmarks;
      }
      if (el.tagName === "P") paraLen += textLen;
      let ownDirectText = 0;
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === 3) ownDirectText += (child.textContent || "").trim().length;
      }
      own.textLen = Math.min(5e4, textLen + ownDirectText);
      own.paraLen = paraLen;
      own.headings = headings;
      own.landmarks = landmarks;
    }
    const prioritized = Array.from(document2.querySelectorAll("article,main,[role='main']")).slice(0, 160);
    const regular = Array.from(document2.querySelectorAll("section,div,body")).slice(0, 139);
    const pool = prioritized.concat(regular).filter((el, idx, arr) => arr.indexOf(el) === idx);
    if (!pool.includes(body)) pool.push(body);
    let best = body;
    let bestScore = -Infinity;
    for (const element of pool) {
      if (element !== body && excluded(element, body)) continue;
      const s = stats.get(element);
      if (!s) continue;
      const textLength = s.textLen;
      if (textLength < 80 && element.tagName !== "BODY") continue;
      const marker = `${element.id} ${String(element.className)}`;
      let score = s.paraLen + Math.min(textLength, 2e4) * 0.15;
      score += element.tagName === "ARTICLE" ? 500 : element.tagName === "MAIN" ? 250 : 0;
      score += Math.min(s.headings, 12) * 12;
      if (/article|content|entry|post|story|main/i.test(marker)) score += 180;
      if (s.landmarks - (element.tagName === "ARTICLE" || element.tagName === "MAIN" ? 1 : 0) > 0) score -= 120;
      if (score > bestScore) {
        best = element;
        bestScore = score;
      }
    }
    return best;
  }
  function mergeRuns(runs, collapseWhitespace) {
    const merged = [];
    for (const run of runs) {
      const raw = String(run.text || "");
      const text = collapseWhitespace ? raw.replace(/\s+/g, " ") : raw;
      if (!text) continue;
      const last = merged[merged.length - 1];
      if (last && last.bold === run.bold && last.size === run.size && last.color === run.color) {
        last.text = String(last.text) + text;
      } else {
        merged.push(__spreadProps(__spreadValues({}, run), { text }));
      }
    }
    if (collapseWhitespace && merged.length) {
      merged[0].text = String(merged[0].text).replace(/^\s+/, "");
      if (!merged[0].text) merged.shift();
    }
    if (collapseWhitespace && merged.length) {
      const last = merged[merged.length - 1];
      last.text = String(last.text).replace(/\s+$/, "");
      if (!last.text) merged.pop();
    }
    return merged.filter((run) => String(run.text).length > 0);
  }
  function paragraphBlocksFromRuns(runs) {
    if (!runs.some((run) => String(run.text).trim())) return [];
    const blocks = [];
    let current = [];
    let chars = 0;
    const flush = () => {
      if (current.length) {
        blocks.push({ type: "paragraph", runs: current });
        current = [];
        chars = 0;
      }
    };
    for (const run of runs) {
      let remaining = String(run.text);
      while (remaining.length) {
        const room = MAX_ARTICLE_PARAGRAPH_CHARS - chars;
        if (remaining.length <= room) {
          current.push(__spreadProps(__spreadValues({}, run), { text: remaining }));
          chars += remaining.length;
          remaining = "";
          if (chars >= MAX_ARTICLE_PARAGRAPH_CHARS) flush();
          break;
        }
        let end = room;
        const last = remaining.charCodeAt(end - 1);
        if (last >= 55296 && last <= 56319) {
          const next = remaining.charCodeAt(end);
          if (next >= 56320 && next <= 57343) {
            if (end <= 1) {
              flush();
              continue;
            }
            end -= 1;
          } else {
            remaining = remaining.slice(0, end - 1) + remaining.slice(end);
            if (!remaining.length) break;
            continue;
          }
        }
        const piece = remaining.slice(0, end);
        current.push(__spreadProps(__spreadValues({}, run), { text: piece }));
        chars += piece.length;
        remaining = remaining.slice(end);
        if (chars >= MAX_ARTICLE_PARAGRAPH_CHARS) flush();
      }
    }
    flush();
    return blocks;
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
  function mimeOf(bytes) {
    if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return "image/png";
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
    if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") return "image/webp";
    if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(4, 8)) === "ftyp") {
      const brand = String.fromCharCode(...bytes.subarray(8, 12));
      if (brand === "avif" || brand === "avis") return "image/avif";
    }
    return "";
  }
  function looksLikeSvg(bytes) {
    const limit = Math.min(bytes.length, 1024);
    let head = "";
    for (let index = 0; index < limit; index++) head += String.fromCharCode(bytes[index]);
    return /<svg[\s>]/i.test(head) || /<!doctype\s+svg/i.test(head);
  }
  function encodeCanvasPng(canvas) {
    return canvas.toDataURL("image/png").split(",", 2)[1] || "";
  }
  async function rasterizeSvg(bytes, widthHint) {
    if (bytes.length > 5 * 1024 * 1024) throw new Error("IMAGE_TOO_LARGE");
    const doc = globalThis.document;
    if (!doc || typeof doc.createElement !== "function" || typeof URL.createObjectURL !== "function") {
      throw new Error("UNSUPPORTED_IMAGE");
    }
    let canRasterize = false;
    try {
      canRasterize = Boolean(doc.createElement("canvas").getContext("2d"));
    } catch (e) {
      canRasterize = false;
    }
    if (!canRasterize) throw new Error("UNSUPPORTED_IMAGE");
    const blob = new Blob([bytes], { type: "image/svg+xml" });
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = doc.createElement("img");
      await new Promise((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("UNSUPPORTED_IMAGE"));
        image.src = objectUrl;
      });
      const naturalWidth = image.naturalWidth || widthHint || 0;
      const naturalHeight = image.naturalHeight || 0;
      if (!(naturalWidth > 0 && naturalHeight > 0)) throw new Error("UNSUPPORTED_IMAGE");
      const longest = Math.max(naturalWidth, naturalHeight);
      let scale = Math.min(3, 2048 / longest);
      if (!(scale > 0.05)) throw new Error("ELEMENT_TOO_LARGE");
      let canvas = doc.createElement("canvas");
      canvas.width = Math.max(1, Math.round(naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("UNSUPPORTED_IMAGE");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (let attempt = 0; attempt < 4; attempt++) {
        const data = encodeCanvasPng(canvas);
        if (data && data.length * 3 / 4 <= 5 * 1024 * 1024) return { mime: "image/png", data };
        const next = doc.createElement("canvas");
        next.width = Math.max(1, Math.round(canvas.width * 0.6));
        next.height = Math.max(1, Math.round(canvas.height * 0.6));
        const nextContext = next.getContext("2d");
        if (!nextContext) break;
        nextContext.drawImage(canvas, 0, 0, next.width, next.height);
        canvas = next;
      }
      throw new Error("IMAGE_TOO_LARGE");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  function validateImage(bytes, allowBrowserFormats = false) {
    if (bytes.length === 0) throw new Error("EMPTY_IMAGE");
    if (bytes.length > 5 * 1024 * 1024) throw new Error("IMAGE_TOO_LARGE");
    const mime = mimeOf(bytes);
    const supported = ["image/png", "image/jpeg", "image/webp"];
    if (allowBrowserFormats) supported.push("image/avif");
    if (!mime || !supported.includes(mime)) throw new Error("UNSUPPORTED_IMAGE");
    return { mime, data: base64(bytes) };
  }
  function throwIfAborted(signal) {
    if (signal == null ? void 0 : signal.aborted) throw new Error("CANCELLED");
  }
  async function imageResource(image, options = {}) {
    var _a, _b;
    throwIfAborted(options.signal);
    if (image.url.startsWith("data:")) {
      const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(image.url);
      if (!match) throw new Error("INVALID_IMAGE");
      let bytes;
      if (match[2]) {
        const binary = atob(match[3]);
        bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      } else bytes = new TextEncoder().encode(decodeURIComponent(match[3]));
      if (looksLikeSvg(bytes) || /image\/svg\+xml/i.test(match[1] || "")) return rasterizeSvg(bytes, image.widthHint || 0);
      return validateImage(bytes, options.allowBrowserFormats === true);
    }
    if (!/^https?:\/\//i.test(image.url)) throw new Error("UNSUPPORTED_IMAGE_URL");
    let lastError = new Error("NETWORK");
    for (let attempt = 0; attempt < 2; attempt++) {
      throwIfAborted(options.signal);
      try {
        const response = await rawRequest(__spreadProps(__spreadValues({
          method: "GET",
          url: image.url,
          responseType: "arraybuffer",
          timeout: 1e4 + attempt * 2e3,
          anonymous: true
        }, options.signal ? { signal: options.signal } : {}), {
          headers: { Accept: options.allowBrowserFormats ? "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8" : "image/webp,image/png,image/jpeg,*/*;q=0.8" }
        }));
        throwIfAborted(options.signal);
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
        if (looksLikeSvg(bytes) || /image\/svg\+xml/i.test(declared)) return rasterizeSvg(bytes, image.widthHint || 0);
        return validateImage(bytes, options.allowBrowserFormats === true);
      } catch (error) {
        throwIfAborted(options.signal);
        lastError = error;
        const code = error instanceof Error ? error.message : "NETWORK";
        const retryable = code === "NETWORK" || code === "TIMEOUT" || code === "IMAGE_HTTP_429" || /^IMAGE_HTTP_5\d\d$/.test(code);
        if (!retryable || attempt === 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    throw lastError;
  }
  function computeArticleTruncationCounts(emitted, buffered, retained, droppedByBudget) {
    const budgetDrops = Math.max(0, droppedByBudget);
    const pageDrops = Math.max(0, buffered - retained);
    const droppedTotal = budgetDrops + pageDrops;
    return { droppedByBudget: budgetDrops, droppedByPageLimit: pageDrops, droppedTotal };
  }
  function extractDocument(document2, sourceUrlInput, options) {
    var _a, _b;
    const sourceUrl = sourceUrlInput === void 0 ? (document2.location ? document2.location.href : "") || "" : sourceUrlInput;
    hiddenCache = /* @__PURE__ */ new WeakMap();
    const root = selectArticle(document2);
    const blocks = [];
    const images = [];
    const warnings = [];
    const refsByUrl = /* @__PURE__ */ new Map();
    let emitted = 0;
    let droppedByBudget = 0;
    let budgetFull = false;
    const pushBlock = (block) => {
      emitted++;
      if (blocks.length >= MAX_ARTICLE_TOTAL_BLOCKS) {
        droppedByBudget++;
        budgetFull = true;
        return;
      }
      blocks.push(block);
    };
    const emitParagraphRuns = (runs) => {
      for (const block of paragraphBlocksFromRuns(runs)) pushBlock(block);
    };
    const emitTable = (element) => {
      var _a2;
      const rawRows = Array.from(element.querySelectorAll("tr")).filter((row) => row.closest("table") === element).map(
        (row) => Array.from(row.querySelectorAll("th,td")).filter((cell) => cell.closest("tr") === row).map((cell) => (cell.textContent || "").trim())
      ).filter((row) => row.length > 0);
      const width = Math.min(((_a2 = rawRows[0]) == null ? void 0 : _a2.length) || 0, MAX_ARTICLE_TABLE_COLS);
      if (width < 1) return;
      const rows = rawRows.map((row) => row.slice(0, width).concat(Array(Math.max(0, width - row.length)).fill("")).map((cell) => cell.slice(0, MAX_ARTICLE_CELL_CHARS)));
      const headerRow = element.querySelector("th") !== null && rows.length > 0;
      const header = rows[0];
      const bodyRows = headerRow ? rows.slice(1) : rows;
      const maxChunkRows = headerRow ? MAX_ARTICLE_TABLE_ROWS - 1 : MAX_ARTICLE_TABLE_ROWS;
      const makeChunks = bodyRows.length ? bodyRows : [null];
      for (let start = 0; start < makeChunks.length; start += maxChunkRows) {
        const sliceRows = bodyRows.length ? bodyRows.slice(start, start + maxChunkRows) : [header];
        pushBlock({ type: "table", rows: headerRow ? [header, ...sliceRows] : sliceRows, headerRow });
      }
    };
    const emitImage = (element) => {
      const image = element;
      const source = imageSource(image);
      if (!source) {
        warnings.push("\u5DF2\u8DF3\u8FC7\u65E0\u6709\u6548\u5730\u5740\u7684\u5360\u4F4D\u56FE\u7247");
        return;
      }
      let url = source;
      try {
        url = new URL(source, sourceUrl || document2.baseURI).href;
      } catch (e) {
        warnings.push("\u5DF2\u8DF3\u8FC7\u5730\u5740\u65E0\u6548\u7684\u56FE\u7247");
        return;
      }
      const widthHint = Math.min(Math.max(image.naturalWidth || image.width || 800, 16), 8192);
      let ref = refsByUrl.get(url);
      if (!ref) {
        ref = `img://${images.length}`;
        refsByUrl.set(url, ref);
        images.push({ ref, url, widthHint });
      }
      pushBlock({ type: "image", ref, widthHint });
    };
    const visitInlineNode = (node, runs, flush) => {
      if (node.nodeType === 3) {
        const text = node.textContent || "";
        const parent = node.parentElement;
        if (text && parent) runs.push({ text, bold: Boolean(parent.closest("strong,b")), size: 16, color: "#111111" });
        return;
      }
      if (node.nodeType !== 1) return;
      const el = node;
      if (BLOCK_BOUNDARY.test(el.tagName)) {
        flush();
        visitElement(el);
        return;
      }
      if (excluded(el, root)) return;
      for (const child of Array.from(el.childNodes)) visitInlineNode(child, runs, flush);
    };
    const visitChildren = (container) => {
      const inlineRuns = [];
      const isPre = container.tagName === "PRE";
      const flushInline = () => {
        if (!inlineRuns.length) return;
        const merged = mergeRuns(inlineRuns, !isPre);
        inlineRuns.length = 0;
        emitParagraphRuns(merged);
      };
      for (const child of Array.from(container.childNodes)) {
        if (budgetFull) {
          flushInline();
          return;
        }
        visitInlineNode(child, inlineRuns, flushInline);
      }
      flushInline();
    };
    const visitElement = (element) => {
      if (budgetFull || element !== root && excluded(element, root)) return;
      if (element.tagName === "TABLE") {
        emitTable(element);
        return;
      }
      if (element.tagName === "IMG") {
        emitImage(element);
        return;
      }
      if (/^H[1-6]$/.test(element.tagName)) {
        const text = (element.textContent || "").trim();
        if (text) pushBlock({ type: "heading", level: Number(element.tagName[1]), text });
        return;
      }
      visitChildren(element);
    };
    visitElement(root);
    const pages = [];
    for (let start = 0; start < blocks.length; start += MAX_ARTICLE_BLOCKS_PER_PAGE) {
      if (pages.length >= MAX_ARTICLE_PAGES) break;
      pages.push({ blocks: blocks.slice(start, start + MAX_ARTICLE_BLOCKS_PER_PAGE) });
    }
    const retained = pages.reduce((sum, page) => sum + page.blocks.length, 0);
    const { droppedByBudget: budgetDrops, droppedByPageLimit, droppedTotal } = computeArticleTruncationCounts(emitted, blocks.length, retained, droppedByBudget);
    if (retained < emitted || droppedTotal > 0) {
      warnings.push(`\u6B63\u6587\u8D85\u957F\u5DF2\u622A\u65AD\uFF1A\u539F\u751F\u9875\u6570/\u5757\u6570\u4E0A\u9650\u5185\u4FDD\u7559\u524D ${retained} \u4E2A\u5185\u5BB9\u5757\uFF08\u539F\u63D0\u53D6 ${emitted} \u5757\uFF09`);
    }
    const title = ((_b = (_a = root.querySelector("h1")) == null ? void 0 : _a.textContent) == null ? void 0 : _b.trim()) || document2.title.trim() || "Untitled";
    const truncated = retained < emitted || droppedTotal > 0;
    const losses = [];
    if (truncated) {
      losses.push({
        code: "CONTENT_TRUNCATED",
        count: Math.max(1, droppedTotal),
        bbox: null,
        mechanism: "M5",
        reason: `Article reflow truncated by native budget: retained ${retained}/${emitted} blocks (${budgetDrops} dropped by total-block budget, ${droppedByPageLimit} by page budget)`,
        severity: "warn"
      });
    }
    const safeUrl = safeSourceUrl(sourceUrl);
    if (sourceUrl && !safeUrl) warnings.push("\u6765\u6E90 URL \u4E0D\u662F\u53EF\u5B89\u5168\u5BFC\u51FA\u7684 http(s) \u5730\u5740\uFF0C\u5DF2\u5728\u5951\u7EA6 meta.sourceUrl \u4E2D\u7701\u7565\uFF08\u4EC5\u4FDD\u7559\u5728\u672C\u5730\u9875\u9762\u4E0A\u4E0B\u6587\uFF09");
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 4,
        meta: {
          title: title.slice(0, 300),
          sourceUrl: safeUrl,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          layout: "article",
          captureMode: "article",
          coverageClass: "U_sem",
          envelope: buildDefaultEnvelope({
            strategy: "document",
            stickyMode: "in-flow",
            fixedMode: "once-ledger",
            interactionState: (options == null ? void 0 : options.interactionState) === "expand-all" ? "expand-all" : "visible",
            finalHeightPx: 0,
            coverageRatio: emitted > 0 ? Math.min(1, retained / emitted) : 1,
            stopReason: truncated ? "budget" : "complete",
            snapshotId: `article-${Math.min(retained, 99999999)}-${truncated ? 1 : 0}`
          })
        },
        pages: pages.length ? pages : [{ blocks: [] }],
        resources: {},
        losses: finalizeLosses(losses),
        attestation: {
          status: losses.length ? "PARTIAL" : "NOT_RUN",
          scope: "contract-geometry",
          referenceRasterizer: "",
          dpi: 0,
          mad: null,
          deltaGt8Ratio: null,
          blankFallbacksAccepted: 0,
          notes: ["Article reflow mode intentionally re-flows DOM text/headings/tables/images and does not claim source layout pixels."]
        }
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
    hydrationBudgetMs: 8e3,
    shouldCancel: () => false
  };
  var PLACEHOLDER_SOURCE = /\[[a-z][a-z0-9-]{1,24}:\]/;
  var PLACEHOLDER_SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "TITLE"]);
  function countUnhydratedPlaceholders(document2) {
    const body = document2.body;
    if (!body || typeof body.childNodes === "undefined") return { count: 0, sample: null };
    const view = document2.defaultView;
    let count = 0;
    let sample = null;
    let visited = 0;
    const hiddenHost = (element) => {
      for (let node = element; node && node !== body.parentElement; node = node.parentElement) {
        if (node.hasAttribute && (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true")) return true;
        if (view && typeof view.getComputedStyle === "function") {
          try {
            const style = view.getComputedStyle(node);
            if (style && (style.display === "none" || style.visibility === "hidden")) return true;
          } catch (e) {
          }
        }
      }
      return false;
    };
    const stack = [body];
    while (stack.length && visited < 4e4) {
      const node = stack.pop();
      visited++;
      if (node.nodeType === 3) {
        const text = node.nodeValue || "";
        if (!text || text.indexOf("[") < 0) continue;
        const match = PLACEHOLDER_SOURCE.exec(text);
        if (!match) continue;
        const parent = node.parentElement;
        if (parent && !hiddenHost(parent)) {
          count++;
          if (!sample) sample = match[0];
        }
        continue;
      }
      if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) continue;
      const element = node;
      if (element.nodeType === 1) {
        const tag = element.tagName.toUpperCase();
        if (PLACEHOLDER_SKIP_TAGS.has(tag)) continue;
        if (element.id === "pdf-blitzkrieg-generate" || element.id === "pdf-blitzkrieg-style") continue;
        if (element.id === "pdf-blitzkrieg-root") continue;
      }
      const children = node.childNodes;
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    }
    return { count, sample };
  }
  async function waitForPlaceholdersClear(document2, budgetMs, options) {
    var _a;
    if (budgetMs <= 0 || countUnhydratedPlaceholders(document2).count === 0) return;
    const Observer = (_a = document2.defaultView) == null ? void 0 : _a.MutationObserver;
    await new Promise((resolve) => {
      let done = false;
      let lastScan = 0;
      let scheduled;
      let pollTimer;
      let observer;
      const finish = () => {
        if (done) return;
        done = true;
        if (scheduled !== void 0) clearTimeout(scheduled);
        if (pollTimer !== void 0) clearInterval(pollTimer);
        clearTimeout(deadline);
        try {
          observer == null ? void 0 : observer.disconnect();
        } catch (e) {
        }
        resolve();
      };
      const scan = () => {
        if (done) return;
        lastScan = Date.now();
        try {
          if (options.shouldCancel && options.shouldCancel()) {
            finish();
            return;
          }
          if (countUnhydratedPlaceholders(document2).count === 0) finish();
        } catch (e) {
          finish();
        }
      };
      const requestScan = () => {
        if (done) return;
        const elapsed = Date.now() - lastScan;
        if (elapsed >= 80) {
          scan();
          return;
        }
        if (scheduled === void 0) {
          scheduled = setTimeout(() => {
            scheduled = void 0;
            scan();
          }, 80 - elapsed);
        }
      };
      const deadline = setTimeout(finish, Math.max(1, budgetMs));
      pollTimer = setInterval(requestScan, 200);
      if (Observer) {
        try {
          observer = new Observer(requestScan);
          observer.observe(document2.documentElement || document2, { childList: true, subtree: true, characterData: true });
        } catch (e) {
          observer = void 0;
        }
      }
    });
  }
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function heightOf(document2) {
    var _a, _b;
    return Math.max(((_a = document2.documentElement) == null ? void 0 : _a.scrollHeight) || 0, ((_b = document2.body) == null ? void 0 : _b.scrollHeight) || 0);
  }
  function placeholder2(source) {
    return isPlaceholderSource(source);
  }
  function hasNonPlaceholderLazySource(image) {
    const attrs = ["data-original", "data-lazy-src", "data-src", "data-url", "data-fullsrc", "data-large_image", "data-actualsrc"];
    return attrs.some((attr) => {
      const value = image.getAttribute(attr);
      return Boolean(value && !placeholder2(value));
    }) || Boolean(bestSrcset(image.getAttribute("data-srcset")));
  }
  function promoteLazyImages(document2) {
    for (const image of Array.from(document2.querySelectorAll("img"))) {
      image.loading = "eager";
      const lazySrcset = image.getAttribute("data-srcset");
      if (lazySrcset && !image.getAttribute("srcset")) image.srcset = lazySrcset;
      const current = image.currentSrc || image.getAttribute("src") || "";
      const tinyPlaceholder = image.naturalWidth > 0 && image.naturalWidth <= 2 && image.naturalHeight <= 2 && hasNonPlaceholderLazySource(image);
      if (!placeholder2(current) && !tinyPlaceholder && image.complete && image.naturalWidth > 0) continue;
      const candidate = [
        image.getAttribute("data-original"),
        image.getAttribute("data-lazy-src"),
        image.getAttribute("data-src"),
        image.getAttribute("data-url"),
        image.getAttribute("data-fullsrc"),
        image.getAttribute("data-large_image"),
        image.getAttribute("data-actualsrc"),
        bestSrcset(image.getAttribute("srcset") || lazySrcset)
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
    await new Promise((resolve) => {
      let done = false;
      const handlers = /* @__PURE__ */ new Map();
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        for (const [image, handler] of handlers) {
          image.removeEventListener("load", handler);
          image.removeEventListener("error", handler);
        }
        handlers.clear();
        resolve();
      };
      const timer = setTimeout(finish, budgetMs);
      let remaining = images.length;
      for (const image of images) {
        const handler = () => {
          if (handlers.has(image)) {
            image.removeEventListener("load", handler);
            image.removeEventListener("error", handler);
            handlers.delete(image);
            if (--remaining <= 0) finish();
          }
        };
        handlers.set(image, handler);
        image.addEventListener("load", handler);
        image.addEventListener("error", handler);
      }
    });
  }
  function instantScroll(document2, view, x, y) {
    var _a, _b;
    const root = document2.documentElement;
    const body = document2.body;
    const previousRoot = (_a = root == null ? void 0 : root.style.scrollBehavior) != null ? _a : "";
    const previousBody = (_b = body == null ? void 0 : body.style.scrollBehavior) != null ? _b : "";
    try {
      if (root) root.style.scrollBehavior = "auto";
      if (body) body.style.scrollBehavior = "auto";
      view.scrollTo(x, y);
    } finally {
      if (root) root.style.scrollBehavior = previousRoot;
      if (body) body.style.scrollBehavior = previousBody;
    }
  }
  function revealAnimatedContent(document2) {
    const view = document2.defaultView;
    if (!view || !document2.body || typeof document2.body.querySelectorAll !== "function") return 0;
    const selector = [
      '[class*="animation"]',
      '[class*="animate"]',
      '[class*="reveal"]',
      '[class*="aos"]',
      "[data-aos]",
      "[data-animate]",
      "[data-reveal]",
      "[data-scroll-reveal]"
    ].join(", ");
    let revealed = 0;
    let candidates = [];
    try {
      candidates = Array.from(document2.body.querySelectorAll(selector)).slice(0, 4e3);
    } catch (e) {
      return 0;
    }
    for (const element of candidates) {
      if (element.closest(OWN_UI_SELECTOR)) continue;
      let style;
      try {
        style = view.getComputedStyle(element);
      } catch (e) {
        continue;
      }
      if (!style || style.display === "none") continue;
      const opacity = Number.parseFloat(style.opacity);
      if (!(Number.isFinite(opacity) && opacity < 0.99)) continue;
      const inline = element.style;
      if (!inline || typeof inline.setProperty !== "function") continue;
      inline.setProperty("animation", "none", "important");
      inline.setProperty("transition", "none", "important");
      inline.setProperty("opacity", "1", "important");
      if (style.transform && style.transform !== "none") inline.setProperty("transform", "none", "important");
      revealed++;
    }
    return revealed;
  }
  var OWN_UI_SELECTOR = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style,#pdf-blitzkrieg-limitations";
  async function preparePage(document2, overrides = {}) {
    const options = __spreadValues(__spreadValues({}, defaults), overrides);
    const view = document2.defaultView;
    if (!view) return { mutations: 0, scrollRounds: 0, truncated: false, pendingPlaceholders: 0, placeholderSample: null };
    const started = Date.now();
    const originalX = view.scrollX;
    const originalY = view.scrollY;
    let mutations = 0;
    let rounds = 0;
    let stable = 0;
    let truncated = false;
    let hydrationSpent = 0;
    let hydrationDeadline = 0;
    const waitForHydration = async () => {
      if (options.hydrationBudgetMs <= 0) return;
      const state = countUnhydratedPlaceholders(document2);
      if (state.count === 0) {
        hydrationDeadline = 0;
        return;
      }
      if (!hydrationDeadline) hydrationDeadline = Date.now() + options.hydrationBudgetMs;
      const remaining = hydrationDeadline - Date.now();
      if (remaining <= 0) return;
      const before = Date.now();
      await waitForPlaceholdersClear(document2, remaining, options);
      hydrationSpent += Date.now() - before;
    };
    try {
      if (options.shouldCancel()) throw new Error("CANCELLED");
      promoteLazyImages(document2);
      mutations += await observeQuiet(document2, options.mutationQuietMs, Math.min(1200, options.budgetMs + hydrationSpent));
      await waitForHydration();
      let previousHeight = heightOf(document2);
      if (originalY !== 0) instantScroll(document2, view, originalX, 0);
      while (rounds < options.maxRounds) {
        if (options.shouldCancel()) throw new Error("CANCELLED");
        const elapsed = Date.now() - started - hydrationSpent;
        if (elapsed >= options.budgetMs) {
          truncated = true;
          break;
        }
        const viewport = Math.max(view.innerHeight || 800, 200);
        const current = view.scrollY;
        const height = heightOf(document2);
        const next = Math.min(current + viewport * 0.85, Math.max(height - viewport * 0.15, 0));
        const observation = observeQuiet(document2, options.mutationQuietMs, Math.min(800, Math.max(options.budgetMs - (Date.now() - started - hydrationSpent), 0)));
        instantScroll(document2, view, 0, next);
        rounds++;
        await sleep(Math.min(options.stepDelayMs, Math.max(options.budgetMs - (Date.now() - started - hydrationSpent), 0)));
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
      await waitForHydration();
      if (Date.now() - started - hydrationSpent >= options.budgetMs) truncated = true;
      revealAnimatedContent(document2);
      await waitForVisibleImages(document2, Math.min(options.imageQuietMs, Math.max(options.budgetMs - (Date.now() - started - hydrationSpent), 0)));
      await waitForVisibleImages(document2, Math.min(2e3, Math.max(600, options.budgetMs - (Date.now() - started - hydrationSpent))));
      const pending = countUnhydratedPlaceholders(document2);
      return { mutations, scrollRounds: rounds, truncated, pendingPlaceholders: pending.count, placeholderSample: pending.sample };
    } finally {
      try {
        instantScroll(document2, view, originalX, originalY);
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
  var MAX_RENDER_CHUNK_HEIGHT = 16384;
  var MAX_LOCAL_RASTER_PIXELS = 6e6;
  var MAX_USE_DEPTH = 16;
  var MAX_USE_EXPANDED_NODES = 6e4;
  var XHTML_NS = "http://www.w3.org/1999/xhtml";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var TRANSPARENT_PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYGBgAAAABQABeqhXUAAAAABJRU5ErkJggg==";
  var OWN_UI = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style,#pdf-blitzkrieg-limitations";
  var HIDDEN_SELECTOR = "[hidden],[inert],script,style,noscript,iframe,object,embed";
  function normalizedText(value) {
    return value.replace(/\s+/g, " ").trim();
  }
  function rounded(value) {
    return Math.round(value * 1e3) / 1e3;
  }
  function centerY(rect) {
    var _a;
    return rect.top + (((_a = rect.bottom) != null ? _a : rect.top + rect.height) - rect.top) / 2;
  }
  function truncateUtf16(value, max) {
    if (value.length <= max) return value;
    const sliced = value.slice(0, max);
    return /[\uD800-\uDBFF]$/.test(sliced) ? sliced.slice(0, -1) : sliced;
  }
  function checkpoint(options) {
    var _a, _b;
    if (((_a = options.shouldCancel) == null ? void 0 : _a.call(options)) || ((_b = options.signal) == null ? void 0 : _b.aborted)) throw new Error("CANCELLED");
  }
  function clipPathHidesAll(style, current) {
    const clip = style.clip || "";
    if (clip && clip !== "auto") {
      const match = /rect\(([^)]+)\)/i.exec(clip);
      if (match) {
        const edges = match[1].trim().split(/[\s,]+/);
        if (edges.length === 4) {
          const num = (edge) => edge === "auto" ? null : Number.isFinite(Number.parseFloat(edge)) ? Number.parseFloat(edge) : null;
          const top = num(edges[0]);
          const right = num(edges[1]);
          const bottom = num(edges[2]);
          const left = num(edges[3]);
          if (top !== null && bottom !== null && bottom <= top || left !== null && right !== null && right <= left) return true;
        }
      }
    }
    const cp = (style.clipPath || "").trim();
    if (cp && cp !== "none") {
      const circle = /^circle\(\s*([^)]+)\)/i.exec(cp);
      if (circle) {
        const radius = circle[1].split(/\s+/)[0];
        if (Number.parseFloat(radius) === 0) return true;
      }
      const ellipse = /^ellipse\(\s*([^)]+)\)/i.exec(cp);
      if (ellipse) {
        const radii = ellipse[1].split(/\s+/).slice(0, 2);
        if (radii.some((r) => Number.parseFloat(r) === 0)) return true;
      }
      const inset = /^inset\(\s*([^)]+)\)/i.exec(cp);
      if (inset) {
        const tokens = inset[1].trim().split(/[\s,]+/).filter(Boolean).map((token2) => ({
          value: Number.parseFloat(token2),
          percent: token2.endsWith("%")
        })).filter((t) => Number.isFinite(t.value));
        if (tokens.length >= 1 && tokens.length <= 4) {
          const [t, r, b, l] = tokens.length === 1 ? [tokens[0], tokens[0], tokens[0], tokens[0]] : tokens.length === 2 ? [tokens[0], tokens[1], tokens[0], tokens[1]] : tokens.length === 3 ? [tokens[0], tokens[1], tokens[2], tokens[1]] : tokens;
          const needBox = [t, r, b, l].some((v) => !v.percent);
          const box = needBox ? current.getBoundingClientRect() : null;
          const toPx = (v, base) => v.percent ? v.value * base / 100 : v.value;
          const w = (box == null ? void 0 : box.width) || 0;
          const h = (box == null ? void 0 : box.height) || 0;
          const verticalHidden = t.percent && b.percent ? t.value + b.value >= 99.9 : h > 0 && toPx(t, h) + toPx(b, h) >= h - 0.01;
          const horizontalHidden = l.percent && r.percent ? l.value + r.value >= 99.9 : w > 0 && toPx(l, w) + toPx(r, w) >= w - 0.01;
          if (verticalHidden || horizontalHidden) return true;
        }
      }
    }
    return false;
  }
  function hiddenInsideClosedDetails(element) {
    let current = element.parentElement;
    while (current) {
      if (current.tagName === "DETAILS" && !current.open) {
        const summary = Array.from(current.children).find((child) => child.tagName === "SUMMARY") || null;
        if (!summary || !summary.contains(element)) return true;
      }
      if (current === element.ownerDocument.body) break;
      current = current.parentElement;
    }
    return false;
  }
  function visibleParent(element, view, allowAriaHidden, ignoreAriaHidden = false) {
    if (element.closest(OWN_UI) || element.closest(HIDDEN_SELECTOR) || hiddenInsideClosedDetails(element)) return false;
    const inSvg = element.namespaceURI === SVG_NS || Boolean(element.closest("svg"));
    let current = element;
    while (current) {
      const style = view.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.contentVisibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) return false;
      if (!allowAriaHidden && !ignoreAriaHidden && current.getAttribute("aria-hidden") === "true" && !inSvg) return false;
      if (clipPathHidesAll(style, current)) return false;
      if ((style.position === "absolute" || style.position === "fixed") && (style.overflowX === "hidden" || style.overflowX === "clip" || style.overflowY === "hidden" || style.overflowY === "clip")) {
        const box = current.getBoundingClientRect();
        if (box.width <= 2 && box.height <= 2) return false;
      }
      if (current === element.ownerDocument.body) break;
      current = current.parentElement;
    }
    return true;
  }
  function visibleTextParent(element, view, options) {
    return visibleParent(element, view, false, Boolean(options == null ? void 0 : options.ignoreAriaHidden));
  }
  function visibleAriaHiddenTickerText(element, view) {
    if (visibleParent(element, view, false, false)) return false;
    if (!visibleParent(element, view, true, false)) return false;
    let hider = null;
    let current = element;
    while (current && current !== element.ownerDocument.body) {
      if (current.getAttribute && current.getAttribute("aria-hidden") === "true") {
        hider = current;
        break;
      }
      current = current.parentElement;
    }
    if (!hider) return false;
    const slide = hider.getBoundingClientRect();
    if (!(slide.width > 0 && slide.height > 0 && slide.height <= 96)) return false;
    const slideStyle = view.getComputedStyle(hider);
    const positioned = slideStyle.position === "relative" || slideStyle.position === "absolute" || Boolean(slideStyle.transform && slideStyle.transform !== "none");
    if (!positioned) return false;
    let clip = hider.parentElement;
    while (clip && clip !== element.ownerDocument.body) {
      const style = view.getComputedStyle(clip);
      const hidden2 = /hidden|clip/.test(style.overflowX || "") || /hidden|clip/.test(style.overflowY || "") || /hidden|clip/.test(style.overflow || "");
      if (hidden2) {
        const viewport = clip.getBoundingClientRect();
        if (viewport.width > 0 && viewport.height > 0 && viewport.height <= 96) {
          const overlapH = Math.min(slide.bottom, viewport.bottom) - Math.max(slide.top, viewport.top);
          const overlapW = Math.min(slide.right, viewport.right) - Math.max(slide.left, viewport.left);
          if (overlapH >= Math.min(slide.height, viewport.height) * 0.5 && overlapW >= Math.min(slide.width, viewport.width) * 0.25) return true;
        }
      }
      clip = clip.parentElement;
    }
    return false;
  }
  function detectAriaHiddenContentTrap(document2, view) {
    var _a, _b;
    const win = view || document2.defaultView;
    const body = document2.body;
    const idle = { active: false, root: null, hiddenChars: 0, totalChars: 0, ratio: 0 };
    if (!win || !body || typeof document2.createTreeWalker !== "function") return idle;
    let totalChars = 0;
    let hiddenChars = 0;
    let visited = 0;
    const rootChars = /* @__PURE__ */ new Map();
    const skipTags = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "TITLE"]);
    const structurallyVisible = (element) => {
      if (element.closest(OWN_UI) || element.closest(HIDDEN_SELECTOR)) return false;
      let current = element;
      while (current) {
        let style;
        try {
          style = win.getComputedStyle(current);
        } catch (e) {
          return false;
        }
        if (!style || style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.contentVisibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) return false;
        if (current === body) break;
        current = current.parentElement;
      }
      return true;
    };
    try {
      const walker = document2.createTreeWalker(
        body,
        4
        /* NodeFilter.SHOW_TEXT */
      );
      let node = walker.nextNode();
      while (node) {
        if (++visited > 4e4) break;
        const text = (node.nodeValue || "").trim();
        const parent = node.parentElement;
        if (text && parent && !skipTags.has(parent.tagName.toUpperCase()) && !parent.closest("svg,canvas,script,style,noscript,template,iframe,object,embed") && !parent.closest(OWN_UI) && structurallyVisible(parent)) {
          totalChars += text.length;
          let current = parent;
          let hiddenBy = null;
          while (current) {
            if (current.getAttribute && current.getAttribute("aria-hidden") === "true") {
              hiddenBy = current;
              break;
            }
            if (current === body) break;
            current = current.parentElement;
          }
          if (hiddenBy) {
            hiddenChars += text.length;
            rootChars.set(hiddenBy, (rootChars.get(hiddenBy) || 0) + text.length);
          }
        }
        node = walker.nextNode();
      }
    } catch (e) {
      return idle;
    }
    const ratio = totalChars > 0 ? hiddenChars / totalChars : 0;
    let dominant = null;
    let dominantChars = 0;
    for (const [element, chars] of rootChars) {
      if (chars > dominantChars) {
        dominant = element;
        dominantChars = chars;
      }
    }
    let largeEnough = false;
    if (dominant) {
      try {
        const box = dominant.getBoundingClientRect();
        const docWidth = Math.max(((_a = document2.documentElement) == null ? void 0 : _a.clientWidth) || 0, body.clientWidth || body.getBoundingClientRect().width || 0);
        const docHeight = Math.max(((_b = document2.documentElement) == null ? void 0 : _b.scrollHeight) || 0, body.scrollHeight || body.getBoundingClientRect().height || 0);
        largeEnough = box.width >= Math.max(160, docWidth * 0.5) && box.height >= Math.max(200, docHeight * 0.3);
      } catch (e) {
        largeEnough = false;
      }
    }
    const active = totalChars >= 24 && hiddenChars >= 24 && ratio >= 0.85 && largeEnough;
    let root = null;
    if (dominant) {
      const id = dominant.id ? `#${dominant.id}` : "";
      const cls = typeof dominant.className === "string" && dominant.className.trim() ? `.${dominant.className.trim().split(/\s+/)[0].slice(0, 32)}` : "";
      root = `${dominant.tagName.toUpperCase()}${id}${cls}`;
    }
    return { active, root, hiddenChars, totalChars, ratio };
  }
  function visibleDecorationParent(element, view) {
    return visibleParent(element, view, true);
  }
  function isHorizontalClipShell(view, ancestor) {
    const document2 = view.document;
    return ancestor === document2.body || ancestor === document2.documentElement || ancestor.getAttribute(EXPAND_ATTR) !== null || isPageScrollContainer(view, ancestor);
  }
  function layoutScale(element) {
    const rect = element.getBoundingClientRect();
    const size = element;
    const offsetWidth = size.offsetWidth || 0;
    const offsetHeight = size.offsetHeight || 0;
    return {
      x: offsetWidth > 0 && rect.width > 0 ? rect.width / offsetWidth : 1,
      y: offsetHeight > 0 && rect.height > 0 ? rect.height / offsetHeight : 1
    };
  }
  function ancestorOverflowClipBox(document2, parent) {
    let left = -Number.MAX_VALUE, top = -Number.MAX_VALUE;
    let right = Number.MAX_VALUE, bottom = Number.MAX_VALUE;
    const view = document2.defaultView;
    if (view) {
      let ancestor = parent;
      while (ancestor) {
        const style = view.getComputedStyle(ancestor);
        const overflowX = style.overflowX || style.overflow || "";
        const overflowY = style.overflowY || style.overflow || "";
        if (overflowX && overflowX !== "visible" || overflowY && overflowY !== "visible") {
          const bounds = ancestor.getBoundingClientRect();
          if (bounds.width > 0 && bounds.height > 0) {
            const scale = layoutScale(ancestor);
            const padLeft = bounds.left + (ancestor.clientLeft || 0) * scale.x;
            const padTop = bounds.top + (ancestor.clientTop || 0) * scale.y;
            const clientW = ancestor.clientWidth > 0 ? ancestor.clientWidth * scale.x : bounds.width;
            const clientH = ancestor.clientHeight > 0 ? ancestor.clientHeight * scale.y : bounds.height;
            const expandsPage = isHorizontalClipShell(view, ancestor);
            if (overflowX && overflowX !== "visible" && !expandsPage) {
              left = Math.max(left, padLeft);
              right = Math.min(right, padLeft + clientW);
            }
            if (overflowY && overflowY !== "visible") {
              top = Math.max(top, padTop);
              bottom = Math.min(bottom, padTop + clientH);
            }
          }
        }
        if (ancestor === document2.body) break;
        ancestor = ancestor.parentElement;
      }
    }
    return { left, right, top, bottom };
  }
  function visibleAncestorClipBox(document2, element) {
    var _a;
    return ancestorOverflowClipBox(document2, (_a = element.parentElement) != null ? _a : element);
  }
  function contentClipBox(document2, element) {
    return ancestorOverflowClipBox(document2, element);
  }
  function visibleElementClipBox(document2, element) {
    const view = document2.defaultView;
    if (!view) return null;
    const rect = element.getBoundingClientRect();
    const box = ancestorOverflowClipBox(document2, element);
    const left = Math.max(rect.left, box.left);
    const right = Math.min(rect.right, box.right);
    const top = Math.max(rect.top, box.top);
    const bottom = Math.min(rect.bottom, box.bottom);
    if (!(right - left > 0.5) || !(bottom - top > 0.5)) return null;
    return { left, top, right, bottom };
  }
  function capturePageWidth(document2) {
    const view = document2.defaultView;
    const root = document2.documentElement;
    const body = document2.body;
    const viewport = Math.max((view == null ? void 0 : view.innerWidth) || 0, (root == null ? void 0 : root.clientWidth) || 0);
    if (!view || !root || !body || viewport < 16) {
      return Math.ceil(Math.max((root == null ? void 0 : root.scrollWidth) || 0, (body == null ? void 0 : body.scrollWidth) || 0, 0));
    }
    let width = viewport;
    width = Math.max(
      width,
      (root.scrollWidth || 0) * layoutScale(root).x,
      (body.scrollWidth || 0) * layoutScale(body).x
    );
    const shells = /* @__PURE__ */ new Set([
      ...findExpandableScrollContainers(document2),
      ...Array.from(document2.querySelectorAll(`[${EXPAND_ATTR}="pin"]`))
    ]);
    for (const element of shells) {
      const box = element.getBoundingClientRect();
      const scale = layoutScale(element).x;
      const extent = ((element.clientLeft || 0) + (element.scrollWidth || 0)) * scale;
      width = Math.max(width, box.left + extent, box.left + box.width);
    }
    return Math.ceil(width);
  }
  var EXPAND_ATTR = "data-pdf-blitzkrieg-expand";
  var EXPAND_STYLE_ID = "pdf-blitzkrieg-expand-style";
  var EXPAND_WIDTH_VAR = "--pdf-blitzkrieg-expand-width";
  var EXPAND_CSS = [
    `[${EXPAND_ATTR}="pin"]{height:auto!important;max-height:none!important;overflow-x:visible!important;overflow-y:visible!important;width:var(${EXPAND_WIDTH_VAR})!important}`,
    `html[${EXPAND_ATTR}="root"],body[${EXPAND_ATTR}="root"]{height:auto!important;max-height:none!important;overflow-x:visible!important;overflow-y:visible!important}`
  ].join("\n");
  function isFixedPositioned(view, element) {
    const root = view.document.documentElement;
    for (let node = element; node && node !== root; node = node.parentElement) {
      if (view.getComputedStyle(node).position === "fixed") return true;
    }
    return false;
  }
  function isPageScrollContainer(view, element) {
    if (element.matches(OWN_UI) || element.closest(OWN_UI) || element.closest("svg,canvas")) return false;
    const style = view.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) return false;
    const overflowX = style.overflowX || style.overflow || "";
    const overflowY = style.overflowY || style.overflow || "";
    const verticalScrollable = /(auto|scroll|overlay)/.test(overflowY);
    const horizontalScrollable = /(auto|scroll|overlay)/.test(overflowX);
    if (!verticalScrollable && !horizontalScrollable) return false;
    const root = view.document.documentElement;
    const viewportWidth = Math.max(view.innerWidth || 0, (root == null ? void 0 : root.clientWidth) || 0);
    const viewportHeight = Math.max(view.innerHeight || 0, (root == null ? void 0 : root.clientHeight) || 0);
    const box = element.getBoundingClientRect();
    if (box.width < 160 || box.height < 160) return false;
    if (viewportWidth >= 160 && box.width < viewportWidth * 0.5) return false;
    const verticalExtent = verticalScrollable && element.clientHeight > 0 && element.scrollHeight > element.clientHeight + 40 && element.scrollHeight >= element.clientHeight * 1.08;
    const horizontalExtent = horizontalScrollable && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 40 && element.scrollWidth >= element.clientWidth * 1.08;
    if (!verticalExtent && !horizontalExtent) return false;
    if (viewportHeight >= 160 && box.height < viewportHeight * 0.6) return false;
    if (isFixedPositioned(view, element)) return false;
    return true;
  }
  function findExpandableScrollContainers(document2) {
    const view = document2.defaultView;
    const root = document2.documentElement;
    if (!view || !document2.body || !root) return [];
    const candidates = [];
    for (const element of Array.from(document2.body.querySelectorAll("*"))) {
      if (isPageScrollContainer(view, element)) candidates.push(element);
    }
    return candidates;
  }
  function expandScrollContainers(document2) {
    const view = document2.defaultView;
    const root = document2.documentElement;
    if (!view || !document2.body || !root) return { count: 0, restore: () => {
    } };
    const candidates = findExpandableScrollContainers(document2);
    if (!candidates.length) return { count: 0, restore: () => {
    } };
    const shellSet = new Set(candidates);
    const viewportWidth = Math.max(view.innerWidth || 0, root.clientWidth || 0);
    const viewportHeight = Math.max(view.innerHeight || 0, root.clientHeight || 0);
    for (const candidate of candidates) {
      let parent = candidate.parentElement;
      while (parent && parent !== document2.body && parent !== root) {
        if (!parent.matches(OWN_UI) && !parent.closest(OWN_UI) && !parent.closest("svg,canvas")) {
          const style = view.getComputedStyle(parent);
          const overflowX = style.overflowX || style.overflow || "";
          const overflowY = style.overflowY || style.overflow || "";
          const clips = overflowX && overflowX !== "visible" || overflowY && overflowY !== "visible";
          if (clips) {
            const box = parent.getBoundingClientRect();
            const large = box.width >= 160 && box.height >= 160 && (viewportWidth < 160 || box.width >= viewportWidth * 0.5) && (viewportHeight < 160 || box.height >= viewportHeight * 0.5);
            if (large) shellSet.add(parent);
          }
        }
        parent = parent.parentElement;
      }
    }
    const shells = Array.from(shellSet);
    const saved = [];
    const mark = (element, value, pinnedWidth) => {
      var _a;
      const htmlElement = element;
      saved.push({
        element,
        previous: element.getAttribute(EXPAND_ATTR),
        previousWidth: ((_a = htmlElement.style) == null ? void 0 : _a.getPropertyValue(EXPAND_WIDTH_VAR)) || "",
        previousScrollLeft: typeof htmlElement.scrollLeft === "number" ? htmlElement.scrollLeft : void 0,
        previousScrollTop: typeof htmlElement.scrollTop === "number" ? htmlElement.scrollTop : void 0
      });
      if (pinnedWidth !== void 0) htmlElement.style.setProperty(EXPAND_WIDTH_VAR, `${pinnedWidth}px`);
      element.setAttribute(EXPAND_ATTR, value);
    };
    const pinWidthFor = (element) => {
      const box = element.getBoundingClientRect();
      const style = view.getComputedStyle(element);
      const px = (value) => Number.parseFloat(value) || 0;
      const scale = layoutScale(element).x;
      const borderPx = px(style.borderLeftWidth) + px(style.borderRightWidth);
      const padPx = px(style.paddingLeft) + px(style.paddingRight);
      const fullScrollVisualWidth = ((element.clientLeft || 0) + (element.scrollWidth || 0)) * scale;
      const targetVisualWidth = Math.max(box.width, fullScrollVisualWidth);
      if (style.boxSizing === "border-box") return Math.max(1, targetVisualWidth);
      return Math.max(1, targetVisualWidth - (padPx + borderPx) * scale);
    };
    const styleElement = document2.createElement("style");
    styleElement.id = EXPAND_STYLE_ID;
    styleElement.textContent = EXPAND_CSS;
    (document2.head || root).appendChild(styleElement);
    for (const element of shells) mark(element, "pin", Math.round(pinWidthFor(element) * 100) / 100);
    mark(root, "root");
    if (document2.body !== root) mark(document2.body, "root");
    for (const element of shells) {
      const htmlElement = element;
      if (typeof htmlElement.scrollLeft === "number" && htmlElement.scrollLeft !== 0) htmlElement.scrollLeft = 0;
      if (typeof htmlElement.scrollTop === "number" && htmlElement.scrollTop !== 0) htmlElement.scrollTop = 0;
    }
    void root.getBoundingClientRect();
    return {
      count: candidates.length,
      restore: () => {
        for (const item of saved) {
          const htmlElement = item.element;
          if (item.previous === null) item.element.removeAttribute(EXPAND_ATTR);
          else if (item.previous !== void 0) item.element.setAttribute(EXPAND_ATTR, item.previous);
          if (htmlElement.style) {
            if (item.previousWidth) htmlElement.style.setProperty(EXPAND_WIDTH_VAR, item.previousWidth);
            else htmlElement.style.removeProperty(EXPAND_WIDTH_VAR);
          }
          if (item.previousScrollLeft !== void 0) htmlElement.scrollLeft = item.previousScrollLeft;
          if (item.previousScrollTop !== void 0) htmlElement.scrollTop = item.previousScrollTop;
        }
        styleElement.remove();
      }
    };
  }
  async function settleExpandedPage(document2) {
    var _a;
    const view = document2.defaultView;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    if (view && typeof view.requestAnimationFrame === "function") {
      await new Promise((resolve) => view.requestAnimationFrame(() => resolve()));
      await new Promise((resolve) => view.requestAnimationFrame(() => resolve()));
    } else {
      await wait(16);
    }
    const deadline = Date.now() + 900;
    let lastHeight = -1;
    let stableTicks = 0;
    while (Date.now() < deadline) {
      const height = ((_a = document2.body) == null ? void 0 : _a.scrollHeight) || 0;
      if (height > 0 && height === lastHeight) stableTicks++;
      else stableTicks = 0;
      lastHeight = height;
      if (stableTicks >= 2) break;
      await wait(60);
    }
  }
  async function withExpandedPage(document2, run) {
    const expansion = expandScrollContainers(document2);
    try {
      if (expansion.count > 0) await settleExpandedPage(document2);
      return await run(expansion.count > 0);
    } finally {
      expansion.restore();
    }
  }
  function unionClippedLineRect(document2, parent, rects) {
    if (!rects.length) return null;
    const box = ancestorOverflowClipBox(document2, parent);
    const left = Math.max(Math.min(...rects.map((rect) => rect.left)), box.left);
    const top = Math.max(Math.min(...rects.map((rect) => rect.top)), box.top);
    const right = Math.min(Math.max(...rects.map((rect) => rect.right)), box.right);
    const bottom = Math.min(Math.max(...rects.map((rect) => rect.bottom)), box.bottom);
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return null;
    return { x: left, y: top, width, height, left, right, top, bottom };
  }
  function textNodeLines(document2, node, options) {
    var _a, _b;
    const contextEl = options.contextElement || node.parentElement;
    if (!contextEl) return { lines: [], complete: false };
    const value = node.textContent || "";
    const range = document2.createRange();
    const rectangles = () => Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
    const lines = [];
    const rectsFor = (from, to) => {
      try {
        range.setStart(node, from);
        range.setEnd(node, to);
      } catch (e) {
      }
      return Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
    };
    const charRects = /* @__PURE__ */ new Map();
    const charBox = (index) => {
      if (index < 0 || index >= value.length) return null;
      const cached = charRects.get(index);
      if (cached) return cached;
      let box = null;
      try {
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        if (typeof range.getBoundingClientRect === "function") {
          const b = range.getBoundingClientRect();
          if (b && b.width > 0 && b.height > 0) {
            box = { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height };
          }
        }
      } catch (e) {
      }
      if (!box) {
        const list = rectsFor(index, index + 1);
        if (list.length) {
          const b = list[0];
          box = { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height };
        }
      }
      if (box) charRects.set(index, box);
      return box;
    };
    const charCenter = (index, anchor) => {
      const box = charBox(index);
      return box ? centerY(box) : anchor;
    };
    let cssFontSize = 16;
    let directionRtl = false;
    try {
      const style = (_a = document2.defaultView) == null ? void 0 : _a.getComputedStyle(contextEl);
      const parsed = Number.parseFloat((style == null ? void 0 : style.fontSize) || "");
      if (Number.isFinite(parsed) && parsed > 0) cssFontSize = parsed;
      directionRtl = (style == null ? void 0 : style.direction) === "rtl";
    } catch (e) {
    }
    let lastEmittedNonSpace = -1;
    let overflowHiddenText = false;
    const lastNonSpaceIn = (lo, hi) => {
      for (let i = hi - 1; i >= lo; i--) if (!/\s/.test(value[i])) return i;
      return -1;
    };
    const lineIndexSpans = [];
    const spanWidth = (lo, hi) => {
      let width = 0;
      for (let i = lo; i < hi; i++) {
        const b = charBox(i);
        width += b && b.width > 0 && b.width <= Math.max(24, cssFontSize * 2.5) ? b.width : cssFontSize * 0.5;
      }
      return width;
    };
    const cssDrawsEllipsis = () => {
      var _a2;
      let current = contextEl;
      let lineClamped = false;
      let ellipsis = false;
      while (current) {
        try {
          const style = (_a2 = document2.defaultView) == null ? void 0 : _a2.getComputedStyle(current);
          if (style) {
            const clampRaw = style.webkitLineClamp || (typeof style.getPropertyValue === "function" ? style.getPropertyValue("-webkit-line-clamp") : "");
            if (clampRaw && clampRaw !== "none" && clampRaw !== "0") lineClamped = true;
            const overflowX = style.overflowX || style.overflow || "";
            const textOverflow = style.textOverflow || "";
            if (/hidden|clip/.test(overflowX) && (textOverflow === "ellipsis" || textOverflow === "")) ellipsis = true;
          }
        } catch (e) {
        }
        if (current === document2.body) break;
        current = current.parentElement;
      }
      return ellipsis || lineClamped;
    };
    const appendEllipsisIfClamped = () => {
      if (!lines.length || !lineIndexSpans.length) return;
      let globalLast = value.length - 1;
      while (globalLast >= 0 && /\s/.test(value[globalLast])) globalLast--;
      if (lastEmittedNonSpace < 0 || lastEmittedNonSpace >= globalLast || !overflowHiddenText) return;
      const last = lines[lines.length - 1];
      if (/…$|\.\.\.$/.test(last.text)) return;
      const clipBox = ancestorOverflowClipBox(document2, contextEl);
      const maxW = clipBox.right - last.rect.left;
      if (!Number.isFinite(maxW) || maxW < cssFontSize * 1.4) return;
      const [spanStart, spanEnd] = lineIndexSpans[lineIndexSpans.length - 1];
      if (!cssDrawsEllipsis()) {
        let clipEnd = Math.max(spanStart, spanEnd);
        let clipBody = normalizedText(value.slice(spanStart, clipEnd));
        let guard = 0;
        while (clipBody && spanWidth(spanStart, clipEnd) > maxW && clipEnd > spanStart && guard++ < 400) {
          clipEnd--;
          while (clipEnd > spanStart && /\s/.test(value[clipEnd - 1])) clipEnd--;
          clipBody = normalizedText(value.slice(spanStart, clipEnd));
        }
        if (!clipBody) return;
        last.text = clipBody;
        last.clipX = true;
        const fitted = Math.min(maxW, Math.max(spanWidth(spanStart, clipEnd), cssFontSize * 0.5));
        const newWidth2 = Math.min(maxW, Math.max(last.rect.width, fitted));
        last.rect.width = newWidth2;
        last.rect.right = last.rect.left + newWidth2;
        last.rect.x = last.rect.left;
        return;
      }
      let endIdx = Math.max(spanStart, spanEnd);
      let body = normalizedText(value.slice(spanStart, endIdx));
      let drops = 0;
      while (spanWidth(spanStart, endIdx) + cssFontSize > maxW && body.length > 1 && drops < 4) {
        endIdx--;
        while (endIdx > spanStart && /\s/.test(value[endIdx - 1])) endIdx--;
        body = normalizedText(value.slice(spanStart, endIdx));
        drops++;
      }
      if (!body || spanWidth(spanStart, endIdx) + cssFontSize > maxW) return;
      last.text = `${body}\u2026`;
      last.clipX = true;
      const needed = spanWidth(spanStart, endIdx) + cssFontSize;
      const newWidth = Math.min(maxW, Math.max(last.rect.width, needed));
      last.rect.width = newWidth;
      last.rect.right = last.rect.left + newWidth;
      last.rect.x = last.rect.left;
    };
    const pushLine = (from, to, rects, refCenter, lineStep, fallbackChar) => {
      const baseText = normalizedText(value.slice(from, to));
      if (!baseText) return;
      const tolerance = Math.max(2, lineStep * 0.65);
      const kept = rects.filter((rect2) => Math.abs(centerY(rect2) - refCenter) <= tolerance);
      const usable = kept.length ? kept : fallbackChar ? [fallbackChar] : rects.slice(0, 1);
      if (!usable.length) return;
      const rect = unionClippedLineRect(document2, contextEl, usable);
      if (!rect) {
        overflowHiddenText = true;
        return;
      }
      const minTop = Math.min(...usable.map((r) => r.top));
      const maxBottom = Math.max(...usable.map((r) => r.bottom));
      const verticalClipped = rect.top > minTop + 0.5 || rect.bottom < maxBottom - 0.5;
      if (verticalClipped && (refCenter < rect.top - 0.5 || refCenter > rect.bottom + 0.5)) {
        overflowHiddenText = true;
        return;
      }
      const rawLeft = Math.min(...usable.map((r) => r.left));
      const rawRight = Math.max(...usable.map((r) => r.right));
      const hClipped = !directionRtl && (rect.left > rawLeft + 0.5 || rect.right < rawRight - 0.5);
      let plausibleBoxes = 0;
      if (hClipped) {
        for (let i = from; i < to && plausibleBoxes < 3; i++) {
          if (/\s/.test(value[i])) continue;
          const b = charBox(i);
          if (b && b.width > 0 && b.width <= Math.max(24, cssFontSize * 2.5)) plausibleBoxes++;
        }
      }
      if (hClipped && plausibleBoxes > 0) {
        const maxOverhang = Math.max(1.5, cssFontSize * 0.2);
        const charVisible = (i) => {
          if (/\s/.test(value[i])) return true;
          const b = charBox(i);
          if (!b || b.width > Math.max(24, cssFontSize * 2.5)) return true;
          const cx = (b.left + b.right) / 2;
          return b.left >= rect.left - 1 && b.right <= rect.right + maxOverhang && cx >= rect.left - 0.5 && cx <= rect.right + 0.5;
        };
        let firstKept = -1;
        let lastKept = -1;
        for (let i = from; i < to; i++) {
          if (/\s/.test(value[i])) continue;
          if (!charVisible(i)) {
            if (firstKept === -1) continue;
            break;
          }
          if (firstKept === -1) firstKept = i;
          lastKept = i;
        }
        if (firstKept < 0 || lastKept < firstKept) {
          overflowHiddenText = true;
          return;
        }
        const textOut = normalizedText(value.slice(firstKept, lastKept + 1));
        if (!textOut) {
          overflowHiddenText = true;
          return;
        }
        lastEmittedNonSpace = Math.max(lastEmittedNonSpace, lastKept);
        const firstOrig = (() => {
          for (let i = from; i < to; i++) if (!/\s/.test(value[i])) return i;
          return from;
        })();
        const lastOrig = lastNonSpaceIn(from, to);
        const droppedSome = firstKept > firstOrig || lastKept < lastOrig;
        if (droppedSome) {
          const firstBox = charBox(firstKept);
          const lastBox = charBox(lastKept);
          const lineLeft = firstBox ? Math.max(rect.left, firstBox.left) : rect.left;
          const lineRight = lastBox ? Math.max(lineLeft + 1, lastBox.right) : rect.right;
          lines.push({
            text: textOut,
            rect: {
              x: lineLeft,
              y: rect.top,
              width: lineRight - lineLeft,
              height: rect.height,
              left: lineLeft,
              right: lineRight,
              top: rect.top,
              bottom: rect.bottom
            },
            clipX: true
          });
          lineIndexSpans.push([firstKept, lastKept + 1]);
          overflowHiddenText = true;
          return;
        }
      }
      const lastNs = lastNonSpaceIn(from, to);
      if (lastNs >= 0) lastEmittedNonSpace = Math.max(lastEmittedNonSpace, lastNs);
      let outRect = rect;
      const firstNs = (() => {
        for (let i = from; i < to; i++) if (!/\s/.test(value[i])) return i;
        return -1;
      })();
      if (firstNs >= from && lastNs >= firstNs && (firstNs > from || lastNs < to - 1)) {
        const firstBox = charBox(firstNs);
        const lastBox = charBox(lastNs);
        const sameLine = (b) => Boolean(b) && Math.abs(centerY(b) - refCenter) <= tolerance;
        if (sameLine(firstBox) && sameLine(lastBox)) {
          const left = Math.max(rect.left, Math.min(rect.right - 0.5, firstBox.left));
          const right = Math.max(left + 0.5, Math.min(rect.right, lastBox.right));
          outRect = __spreadProps(__spreadValues({}, rect), { x: left, left, right, width: right - left });
        }
      }
      lines.push({ text: baseText, rect: outRect });
      lineIndexSpans.push([from, to]);
    };
    if (!value.trim()) return { lines, complete: true };
    range.selectNodeContents(node);
    const initial = rectangles();
    if (!initial.length) return { lines, complete: true };
    if (initial.length === 1) {
      pushLine(0, value.length, initial, centerY(initial[0]), Math.max(2, (initial[0].bottom - initial[0].top) * 0.5));
      appendEllipsisIfClamped();
      return { lines, complete: true };
    }
    let start = 0;
    let complete = true;
    let iterations = 0;
    while (start < value.length) {
      checkpoint(options);
      while (start < value.length && /\s/.test(value[start])) start++;
      if (start >= value.length) break;
      if (++iterations > value.length + 8) {
        complete = false;
        break;
      }
      const remaining = rectsFor(start, value.length);
      if (!remaining.length) {
        if (normalizedText(value.slice(start))) overflowHiddenText = true;
        break;
      }
      if (remaining.length === 1) {
        const refBox = charBox(start);
        const refCenter = refBox ? centerY(refBox) : centerY(remaining[0]);
        pushLine(start, value.length, remaining, refCenter, Math.max(2, remaining[0].height * 0.5), refBox);
        break;
      }
      let fontSize = initial[0].height || 16;
      try {
        const parsed = Number.parseFloat(((_b = document2.defaultView) == null ? void 0 : _b.getComputedStyle(contextEl).fontSize) || "");
        if (Number.isFinite(parsed) && parsed > 0) fontSize = parsed;
      } catch (e) {
      }
      const firstBox = charBox(start);
      const anchorCenter = firstBox ? centerY(firstBox) : centerY(remaining[0]);
      let lineStep = Math.max(2, fontSize * 0.5);
      for (let i = start + 1; i < Math.min(value.length, start + 120); i++) {
        if (/\s/.test(value[i])) continue;
        const delta = charCenter(i, anchorCenter) - anchorCenter;
        if (delta > Math.max(2, fontSize * 0.2)) {
          lineStep = delta;
          break;
        }
      }
      const threshold = anchorCenter + lineStep * 0.5;
      let low = start + 1;
      let high = value.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (charCenter(middle - 1, anchorCenter) > threshold) high = middle;
        else low = middle + 1;
      }
      const reachedNextLine = low < value.length || charCenter(value.length - 1, anchorCenter) > threshold;
      let lineEnd = reachedNextLine ? Math.max(start + 1, low - 1) : value.length;
      while (lineEnd > start + 1 && charCenter(lineEnd - 1, anchorCenter) > threshold) lineEnd--;
      if (lineEnd > start && lineEnd < value.length && /[\uD800-\uDBFF]/.test(value[lineEnd - 1]) && /[\uDC00-\uDFFF]/.test(value[lineEnd])) {
        if (charCenter(lineEnd + 1, anchorCenter) <= threshold || lineEnd + 1 >= value.length) lineEnd++;
        else lineEnd--;
      }
      while (lineEnd > start && /\s/.test(value[lineEnd - 1])) lineEnd--;
      if (lineEnd <= start) lineEnd = Math.min(value.length, start + 1);
      const lineRects = rectsFor(start, lineEnd);
      pushLine(start, lineEnd, lineRects, anchorCenter, lineStep, firstBox);
      start = lineEnd;
    }
    appendEllipsisIfClamped();
    return { lines, complete };
  }
  function hasFixedOffset(element, view) {
    let current = element;
    while (current) {
      const position = view.getComputedStyle(current).position;
      if (position === "fixed" || position === "sticky") return true;
      if (current === element.ownerDocument.body) break;
      current = current.parentElement;
    }
    return false;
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
    const fixedCache = /* @__PURE__ */ new WeakMap();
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
      if (!Number.isFinite(fontSize) || fontSize < 1) {
        current = walker.nextNode();
        continue;
      }
      const weight = Number.parseInt(style.fontWeight, 10);
      const bold = /bold/i.test(style.fontWeight) || Number.isFinite(weight) && weight >= 600;
      let fixedOffset = fixedCache.get(parent);
      if (fixedOffset === void 0) {
        fixedOffset = hasFixedOffset(parent, view);
        fixedCache.set(parent, fixedOffset);
      }
      const offsetX = fixedOffset ? 0 : view.scrollX;
      const offsetY = fixedOffset ? 0 : view.scrollY;
      const laidOut = textNodeLines(document2, current, options);
      if (!laidOut.complete) truncated = true;
      for (const line of laidOut.lines) {
        if (runs.length >= MAX_VISUAL_TEXT_RUNS || characters >= MAX_VISUAL_TEXT_CHARS) {
          truncated = true;
          break;
        }
        const text = truncateUtf16(line.text, MAX_VISUAL_TEXT_RUN_CHARS);
        if (text.length !== line.text.length) truncated = true;
        if (!text.trim()) continue;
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
          x: line.rect.left + offsetX,
          y: line.rect.top + offsetY,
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
      if (totalRuns >= MAX_VISUAL_TEXT_RUNS || totalCharacters >= MAX_VISUAL_TEXT_CHARS) {
        truncated = true;
        break;
      }
      if (output[index].length >= MAX_VISUAL_TEXT_RUNS_PER_SLICE) {
        truncated = true;
        continue;
      }
      const text = truncateUtf16(run.text, MAX_VISUAL_TEXT_RUN_CHARS);
      if (text.length !== run.text.length) truncated = true;
      if (totalCharacters + text.length > MAX_VISUAL_TEXT_CHARS) {
        truncated = true;
        break;
      }
      if (!text.trim()) continue;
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
  function planVisualSlices(width, height, boundaries, maxPages = MAX_VISUAL_PAGES, ratio = PDF_CONTENT_RATIO, hCap) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error("EMPTY_PAGE");
    const numericLimit = Number.isFinite(maxPages) ? Math.floor(maxPages) : MAX_VISUAL_PAGES;
    const limit = Math.max(1, Math.min(MAX_VISUAL_PAGES, numericLimit));
    const effectiveHeight = Number.isFinite(hCap) && hCap >= 64 ? Math.min(height, Math.floor(hCap)) : height;
    const idealHeight = width * ratio;
    const sorted = Array.from(new Set(boundaries.filter((value) => Number.isFinite(value) && value > 0 && value < effectiveHeight).map((value) => Math.round(value)))).sort((a, b) => a - b);
    const slices = [];
    let top = 0;
    let cursor = 0;
    while (top < effectiveHeight - 1 && slices.length < limit) {
      const remaining = effectiveHeight - top;
      let end = effectiveHeight;
      if (remaining > idealHeight * 1.08) {
        const ideal = top + idealHeight;
        const minimum = top + idealHeight * 0.55;
        while (cursor < sorted.length && sorted[cursor] <= top + 1) cursor++;
        let best = null;
        let bestDistance = Number.POSITIVE_INFINITY;
        for (let index = cursor; index < sorted.length && sorted[index] <= ideal; index++) {
          const candidate = sorted[index];
          if (candidate < minimum || effectiveHeight - candidate < 8) continue;
          const distance = ideal - candidate;
          if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
          }
        }
        end = best != null ? best : ideal;
        if (effectiveHeight - end < 8) end = effectiveHeight;
      }
      if (end > top) slices.push({ top, height: end - top });
      top = end;
    }
    return { slices, truncated: effectiveHeight < height || top < effectiveHeight - 1 };
  }
  function boundariesOf(document2, width, ratio = PDF_CONTENT_RATIO, options) {
    const view = document2.defaultView;
    if (!view || !document2.body) return [];
    const scrollY = view.scrollY || 0;
    const result = [];
    const maximumElementHeight = width * ratio * 1.1;
    const elements = Array.from(document2.body.querySelectorAll("*"));
    for (let i = 0; i < elements.length; i++) {
      if (options && i % 100 === 0) checkpoint(options);
      const element = elements[i];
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
  var STYLE_PROPERTIES = [
    "display",
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "float",
    "clear",
    "width",
    "height",
    "min-width",
    "min-height",
    "max-width",
    "max-height",
    "box-sizing",
    "aspect-ratio",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "font-stretch",
    "line-height",
    "letter-spacing",
    "word-spacing",
    "text-align",
    "text-decoration",
    "text-decoration-color",
    "text-decoration-line",
    "text-decoration-style",
    "text-transform",
    "text-indent",
    "text-shadow",
    "white-space",
    "word-break",
    "overflow-wrap",
    "tab-size",
    "direction",
    "unicode-bidi",
    "color",
    "background-color",
    "background-image",
    "background-position",
    "background-repeat",
    "background-size",
    "background-origin",
    "background-clip",
    "background-attachment",
    "background-blend-mode",
    "border-top-width",
    "border-top-style",
    "border-top-color",
    "border-right-width",
    "border-right-style",
    "border-right-color",
    "border-bottom-width",
    "border-bottom-style",
    "border-bottom-color",
    "border-left-width",
    "border-left-style",
    "border-left-color",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-right-radius",
    "border-bottom-left-radius",
    "border-collapse",
    "border-spacing",
    "box-shadow",
    "opacity",
    "visibility",
    "z-index",
    "overflow-x",
    "overflow-y",
    "clip",
    "clip-path",
    "mask-image",
    "mask-size",
    "mask-repeat",
    "mask-position",
    "filter",
    "backdrop-filter",
    "transform",
    "transform-origin",
    "transform-box",
    "transform-style",
    "perspective",
    "perspective-origin",
    "flex-direction",
    "flex-wrap",
    "flex-grow",
    "flex-shrink",
    "flex-basis",
    "align-items",
    "align-self",
    "align-content",
    "justify-content",
    "justify-items",
    "justify-self",
    "order",
    "gap",
    "row-gap",
    "column-gap",
    "grid-template-columns",
    "grid-template-rows",
    "grid-column",
    "grid-row",
    "grid-auto-flow",
    "grid-auto-columns",
    "grid-auto-rows",
    "object-fit",
    "object-position",
    "vertical-align",
    "writing-mode",
    "isolation",
    "mix-blend-mode",
    "list-style-type",
    "list-style-position",
    "list-style-image",
    "table-layout",
    "caption-side",
    "empty-cells",
    "fill",
    "fill-opacity",
    "fill-rule",
    "stroke",
    "stroke-width",
    "stroke-opacity",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-dasharray",
    "stroke-dashoffset",
    "d",
    "clip-rule",
    "stop-color",
    "stop-opacity",
    "flood-color",
    "flood-opacity",
    "shape-rendering",
    "paint-order",
    "vector-effect",
    "-webkit-line-clamp",
    "-webkit-box-orient"
  ];
  function cssText(style) {
    const declarations = [];
    for (const property of STYLE_PROPERTIES) {
      const value = style.getPropertyValue(property);
      if (value && value !== "normal") declarations.push(`${property}:${value}`);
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
  function normalizedFallbackRootCss(width, height) {
    return `display:block;position:static;left:auto;top:auto;margin:0;transform:none;box-sizing:border-box;width:${Math.ceil(width)}px;height:${Math.ceil(height)}px;max-width:none;max-height:none`;
  }
  function resolveSvgLength(raw, base, fallback) {
    if (!raw) return fallback;
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.includes("%") ? value * base / 100 : value;
  }
  function svgViewport(element, fallbackW, fallbackH) {
    const svg = element.closest("svg");
    if (!svg) return { vw: fallbackW, vh: fallbackH };
    const vb = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return { vw: vb[2], vh: vb[3] };
    const box = svg.getBoundingClientRect();
    const vw = Number.parseFloat(svg.getAttribute("width") || "") || box.width || fallbackW;
    const vh = Number.parseFloat(svg.getAttribute("height") || "") || box.height || fallbackH;
    return { vw: vw || fallbackW, vh: vh || fallbackH };
  }
  var externalSvgCache = /* @__PURE__ */ new Map();
  function fetchExternalSvg(document2, url, options) {
    const cached = externalSvgCache.get(url);
    if (cached) return cached;
    const promise = (async () => {
      var _a;
      try {
        const response = await rawRequest(__spreadProps(__spreadValues({
          method: "GET",
          url,
          timeout: 8e3,
          anonymous: true
        }, options.signal ? { signal: options.signal } : {}), {
          headers: { Accept: "image/svg+xml,application/xml,text/xml,*/*;q=0.5" }
        }));
        if (response.status < 200 || response.status >= 300) return null;
        const text = response.responseText || (typeof response.response === "string" ? response.response : "");
        if (!text || text.length > 5 * 1024 * 1024) return null;
        const Parser = ((_a = document2.defaultView) == null ? void 0 : _a.DOMParser) || DOMParser;
        const parsed = new Parser().parseFromString(text, "image/svg+xml");
        if (parsed.querySelector("parsererror")) return null;
        const byId = /* @__PURE__ */ new Map();
        for (const el of Array.from(parsed.getElementsByTagName("*"))) {
          const id = el.getAttribute("id");
          if (id && !byId.has(id)) byId.set(id, el);
        }
        return byId;
      } catch (e) {
        return null;
      }
    })();
    externalSvgCache.set(url, promise);
    if (externalSvgCache.size > 32) {
      const oldest = externalSvgCache.keys().next().value;
      if (oldest && oldest !== url) externalSvgCache.delete(oldest);
    }
    return promise;
  }
  async function resolveExternalUses(document2, root, options, warnings) {
    const externalUses = /* @__PURE__ */ new Map();
    const list = [];
    if (root.tagName.toLowerCase() === "use") list.push(root);
    list.push(...Array.from(root.querySelectorAll("use")));
    const byUrl = /* @__PURE__ */ new Map();
    let failures = 0;
    for (const use of list) {
      checkpoint(options);
      const raw = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
      if (!raw || raw.startsWith("#")) continue;
      try {
        const parsed = new URL(raw, document2.baseURI);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          failures++;
          continue;
        }
        let id = "";
        try {
          id = decodeURIComponent(parsed.hash.slice(1));
        } catch (e) {
          failures++;
          continue;
        }
        parsed.hash = "";
        if (!byUrl.has(parsed.href)) byUrl.set(parsed.href, fetchExternalSvg(document2, parsed.href, options));
        const byId = await byUrl.get(parsed.href);
        const target = (byId == null ? void 0 : byId.get(id)) || null;
        if (target) externalUses.set(use, target);
        else failures++;
      } catch (e) {
        failures++;
      }
    }
    if (failures) warnings.push("\u90E8\u5206\u5916\u90E8 SVG \u56FE\u6807\u56E0\u8DE8\u57DF/\u6765\u6E90\u4E0D\u53EF\u8FBE\u672A\u5185\u8054");
    return externalUses;
  }
  function cloneVisual(document2, width, height, options, root = document2.body, externalUses = /* @__PURE__ */ new Map(), warnings = []) {
    var _a;
    const view = document2.defaultView;
    if (!view || !root) throw new Error("EMPTY_PAGE");
    const resources = /* @__PURE__ */ new Map();
    const tokensByUrl = /* @__PURE__ */ new Map();
    let resourceCount = 0;
    let useNodeBudget = MAX_USE_EXPANDED_NODES;
    let useBudgetWarned = false;
    let localUseWarned = false;
    const rootRect = root.getBoundingClientRect();
    const isLocalRoot = root !== document2.body;
    const tokenFor = (url) => {
      const existing = tokensByUrl.get(url);
      if (existing) return existing;
      if (resourceCount >= MAX_INLINE_RESOURCES) throw new Error("TOO_LARGE");
      const token2 = `data:application/x-pdf-blitzkrieg,${resourceCount++};end`;
      resources.set(token2, url);
      tokensByUrl.set(url, token2);
      return token2;
    };
    const absoluteUrl = (raw) => raw.startsWith("data:") ? raw : new URL(raw, document2.baseURI).href;
    const replaceUrls = (css) => css.includes("url(") ? css.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (match, _quote, raw) => {
      if (!raw || raw.startsWith("#")) return match;
      try {
        return `url("${tokenFor(absoluteUrl(raw))}")`;
      } catch (e) {
        return "none";
      }
    }) : css;
    const applyStyle = (source, target, pseudo, inUse = false) => {
      let computed;
      try {
        computed = view.getComputedStyle(source, pseudo || null);
      } catch (e) {
        return;
      }
      if (computed.display === "none") {
        target.setAttribute("style", "display:none");
        return;
      }
      let css = replaceUrls(cssText(computed));
      if (computed.position === "fixed" || computed.position === "sticky") {
        const rect = source.getBoundingClientRect();
        const left = isLocalRoot ? rect.left - rootRect.left : rect.left;
        const top = isLocalRoot ? rect.top - rootRect.top : rect.top;
        css += `;position:absolute;left:${rounded(left)}px;top:${rounded(top)}px;right:auto;bottom:auto`;
      }
      target.setAttribute("style", css);
      if (inUse && target.namespaceURI === SVG_NS) {
        const hasExplicitFill = source.hasAttribute("fill") && source.getAttribute("fill") !== "currentColor" || /(^|;)\s*fill\s*:/i.test(source.getAttribute("style") || "");
        if (source.getAttribute("fill") === "currentColor" || !hasExplicitFill) {
          target.style.removeProperty("fill");
          target.setAttribute("fill", "currentColor");
        }
        const hasExplicitColor = source.hasAttribute("color") || /(^|;)\s*color\s*:/i.test(source.getAttribute("style") || "");
        if (!hasExplicitColor) target.style.removeProperty("color");
      }
    };
    const initialCtx = { usePath: /* @__PURE__ */ new Set(), inUse: false, useDepth: 0 };
    const cloneNode = (source, ctx = initialCtx) => {
      checkpoint(options);
      if (ctx.inUse && useNodeBudget-- <= 0) {
        if (!useBudgetWarned) {
          warnings.push("SVG \u56FE\u6807\u5F15\u7528\u5C55\u5F00\u8D85\u8FC7\u8282\u70B9\u9884\u7B97\uFF0C\u5DF2\u505C\u6B62\u7EE7\u7EED\u5C55\u5F00");
          useBudgetWarned = true;
        }
        return null;
      }
      if (source.nodeType === view.Node.TEXT_NODE) return document2.createTextNode(source.textContent || "");
      if (source.nodeType !== view.Node.ELEMENT_NODE) return null;
      const element = source;
      const tag = element.tagName.toLowerCase();
      if (["script", "style", "noscript", "link", "meta", "base", "iframe", "object", "embed", "source"].includes(tag)) return null;
      if (element !== root && (element.matches(OWN_UI) || element.hasAttribute("hidden"))) return null;
      if (tag === "use") {
        const wrapper2 = document2.createElementNS(SVG_NS, "g");
        applyStyle(element, wrapper2, void 0, ctx.inUse);
        const wrapperStyle = wrapper2.style;
        let cssTransform = "";
        if (wrapperStyle && typeof wrapperStyle.getPropertyValue === "function") {
          cssTransform = wrapperStyle.getPropertyValue("transform");
          if (cssTransform && cssTransform !== "none") wrapperStyle.removeProperty("transform");
          else cssTransform = "";
        }
        const useComputed = (() => {
          try {
            return view.getComputedStyle(element);
          } catch (e) {
            return null;
          }
        })();
        if (useComputed && wrapperStyle) wrapperStyle.setProperty("color", useComputed.color);
        const existingTransform = wrapper2.getAttribute("transform") || "";
        if (existingTransform || cssTransform) wrapper2.setAttribute("transform", `${existingTransform} ${cssTransform}`.trim());
        const raw = element.getAttribute("href") || element.getAttribute("xlink:href") || "";
        let reference = null;
        if (raw.startsWith("#")) reference = document2.getElementById(raw.slice(1));
        else reference = externalUses.get(element) || null;
        const cycle = Boolean(reference && (reference === element || reference.contains(element) || ctx.usePath.has(reference)));
        if (!reference || cycle || ctx.useDepth >= MAX_USE_DEPTH || useNodeBudget <= 0) {
          if (ctx.useDepth >= MAX_USE_DEPTH || useNodeBudget <= 0) {
            if (!useBudgetWarned) {
              warnings.push("SVG \u56FE\u6807\u5F15\u7528\u5D4C\u5957\u8FC7\u6DF1\u6216\u8FC7\u5927\uFF0C\u5DF2\u505C\u6B62\u7EE7\u7EED\u5C55\u5F00");
              useBudgetWarned = true;
            }
          } else if (raw.startsWith("#") && !localUseWarned) {
            warnings.push(cycle ? "\u90E8\u5206\u5FAA\u73AF\u5F15\u7528 SVG \u56FE\u6807\u5DF2\u8DF3\u8FC7\u5C55\u5F00" : "\u90E8\u5206\u672C\u5730 SVG \u56FE\u6807\u76EE\u6807\u4E0D\u5B58\u5728\uFF0C\u5DF2\u8DF3\u8FC7\u7A7A\u767D\u5F15\u7528");
            localUseWarned = true;
          }
          return wrapper2;
        }
        const inner = document2.createElementNS(SVG_NS, "g");
        wrapper2.append(inner);
        const { vw, vh } = svgViewport(element, width, height);
        const x = resolveSvgLength(element.getAttribute("x"), vw, 0);
        const y = resolveSvgLength(element.getAttribute("y"), vh, 0);
        const nextCtx = { usePath: new Set(ctx.usePath).add(reference), inUse: true, useDepth: ctx.useDepth + 1 };
        if (reference.tagName.toLowerCase() === "symbol") {
          const viewBox = (reference.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number.parseFloat);
          const hasViewBox = viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0;
          const w = resolveSvgLength(element.getAttribute("width"), vw, vw);
          const h = resolveSvgLength(element.getAttribute("height"), vh, vh);
          const scaleX = hasViewBox && w > 0 ? w / viewBox[2] : 1;
          const scaleY = hasViewBox && h > 0 ? h / viewBox[3] : 1;
          const tx = x - (hasViewBox ? scaleX * viewBox[0] : 0);
          const ty = y - (hasViewBox ? scaleY * viewBox[1] : 0);
          inner.setAttribute("transform", `translate(${rounded(tx)} ${rounded(ty)})` + (scaleX !== 1 || scaleY !== 1 ? ` scale(${rounded(scaleX)} ${rounded(scaleY)})` : ""));
          for (const child of Array.from(reference.childNodes)) {
            const cloned = cloneNode(child, nextCtx);
            if (cloned) inner.append(cloned);
          }
        } else {
          if (x || y) inner.setAttribute("transform", `translate(${rounded(x)} ${rounded(y)})`);
          const expanded = cloneNode(reference, nextCtx);
          if (expanded) inner.append(expanded);
        }
        return wrapper2;
      }
      let target;
      if (tag === "canvas") {
        target = document2.createElementNS(XHTML_NS, "img");
        const source2 = element;
        const encodeWithinLimit = (canvas) => {
          let current = canvas;
          for (let attempt = 0; attempt < 5; attempt++) {
            let data = "";
            try {
              data = current.toDataURL("image/png");
            } catch (e) {
              data = "";
            }
            if (data.startsWith("data:image/png;base64,") && data.length * 3 / 4 <= 5 * 1024 * 1024) {
              if (current !== canvas) {
                current.width = 1;
                current.height = 1;
              }
              return data;
            }
            if (current.width <= 1 && current.height <= 1) break;
            const next = document2.createElement("canvas");
            next.width = Math.max(1, Math.round(current.width * 0.6));
            next.height = Math.max(1, Math.round(current.height * 0.6));
            const nextContext = next.getContext("2d");
            if (!nextContext) break;
            try {
              nextContext.drawImage(current, 0, 0, next.width, next.height);
            } catch (e) {
              break;
            }
            if (current !== canvas) {
              current.width = 1;
              current.height = 1;
            }
            current = next;
          }
          if (current !== canvas) {
            current.width = 1;
            current.height = 1;
          }
          return TRANSPARENT_PIXEL;
        };
        try {
          const cw = source2.width || 0;
          const ch = source2.height || 0;
          const scale = cw >= 1 && ch >= 1 ? Math.min(1, 4096 / cw, 8192 / ch, Math.sqrt(MAX_LOCAL_RASTER_PIXELS / (cw * ch))) : 0;
          if (!(scale > 0) || !Number.isFinite(scale)) {
            target.setAttribute("src", TRANSPARENT_PIXEL);
          } else if (scale >= 1) {
            target.setAttribute("src", encodeWithinLimit(source2));
          } else {
            const scaled = document2.createElement("canvas");
            scaled.width = Math.max(1, Math.floor(cw * scale));
            scaled.height = Math.max(1, Math.floor(ch * scale));
            const context = scaled.getContext("2d");
            if (!context) target.setAttribute("src", TRANSPARENT_PIXEL);
            else {
              context.drawImage(source2, 0, 0, scaled.width, scaled.height);
              target.setAttribute("src", encodeWithinLimit(scaled));
              scaled.width = 1;
              scaled.height = 1;
            }
          }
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
      applyStyle(element, target, void 0, ctx.inUse);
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
      if (element.namespaceURI !== SVG_NS) {
        try {
          const beforeStyle = view.getComputedStyle(element, "::before");
          const text = pseudoText(beforeStyle.content);
          if (text !== null && beforeStyle.display !== "none") {
            const span = document2.createElementNS(XHTML_NS, "span");
            span.textContent = text;
            applyStyle(element, span, "::before", ctx.inUse);
            target.append(span);
          }
        } catch (e) {
        }
      }
      for (const child of Array.from(element.childNodes)) {
        const cloned = cloneNode(child, ctx);
        if (cloned) target.append(cloned);
      }
      if (element.namespaceURI !== SVG_NS) {
        try {
          const afterStyle = view.getComputedStyle(element, "::after");
          const afterText = pseudoText(afterStyle.content);
          if (afterText !== null && afterStyle.display !== "none") {
            const after = document2.createElementNS(XHTML_NS, "span");
            after.textContent = afterText;
            applyStyle(element, after, "::after", ctx.inUse);
            target.append(after);
          }
        } catch (e) {
        }
      }
      return target;
    };
    const body = cloneNode(root);
    if (!body) throw new Error("EMPTY_PAGE");
    if (isLocalRoot || options.rootBox) {
      const box = (_a = options.rootBox) != null ? _a : { width: rootRect.width, height: rootRect.height };
      body.setAttribute("style", `${body.getAttribute("style") || ""};${normalizedFallbackRootCss(box.width, box.height)}`);
    }
    if (options.omitRootBackgroundColor) {
      body.setAttribute("style", `${body.getAttribute("style") || ""};background-color:transparent!important`);
    }
    if (options.decorationOnly) while (body.firstChild) body.removeChild(body.firstChild);
    const wrapper = document2.createElementNS(XHTML_NS, "div");
    const bodyBackground = view.getComputedStyle(document2.body).backgroundColor;
    const htmlBackground = view.getComputedStyle(document2.documentElement).backgroundColor;
    const background = bodyBackground && bodyBackground !== "transparent" && bodyBackground !== "rgba(0, 0, 0, 0)" ? bodyBackground : htmlBackground;
    wrapper.setAttribute("style", `box-sizing:border-box;width:${width}px;min-height:${height}px;margin:0;padding:0;background-color:${options.transparentBackground ? "transparent" : background || "#fff"}`);
    wrapper.append(body);
    return { clone: wrapper, resources, warnings };
  }
  async function normalizeImageResource(document2, resource, options = {}) {
    if (resource.mime !== "image/avif") return resource;
    const image = await loadImage(document2, `data:${resource.mime};base64,${resource.data}`, options);
    const sourceWidth = image.naturalWidth;
    const sourceHeight = image.naturalHeight;
    if (!(sourceWidth > 0 && sourceHeight > 0)) throw new Error("INVALID_IMAGE");
    const scale = Math.min(
      1,
      4096 / sourceWidth,
      4096 / sourceHeight,
      Math.sqrt(MAX_LOCAL_RASTER_PIXELS / (sourceWidth * sourceHeight))
    );
    if (!Number.isFinite(scale) || scale <= 0) throw new Error("IMAGE_TOO_LARGE");
    const canvas = document2.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(sourceWidth * scale));
    canvas.height = Math.max(1, Math.floor(sourceHeight * scale));
    try {
      checkpoint(options);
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
  async function browserImageData(document2, url, options) {
    const resource = await imageResource({ ref: "img://visual-source", url, widthHint: 800 }, { allowBrowserFormats: true, signal: options.signal });
    const normalized = await normalizeImageResource(document2, resource, options);
    return `data:${normalized.mime};base64,${normalized.data}`;
  }
  async function inlineResources(clone, options, warnings) {
    const entries = Array.from(clone.resources.entries());
    const cache = /* @__PURE__ */ new Map();
    let cursor = 0;
    let completed = 0;
    let failures = 0;
    let totalCharacters = 0;
    let fatal = false;
    const fetchOne = (url) => {
      const cached = cache.get(url);
      if (cached) return cached;
      const promise = browserImageData(clone.clone.ownerDocument, url, options).catch((error) => {
        if (error instanceof Error && error.message === "CANCELLED") throw error;
        checkpoint(options);
        failures++;
        return TRANSPARENT_PIXEL;
      });
      cache.set(url, promise);
      return promise;
    };
    const replacements = /* @__PURE__ */ new Map();
    const worker = async () => {
      var _a;
      while (!fatal && cursor < entries.length) {
        try {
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
        } catch (error) {
          fatal = true;
          throw error;
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(4, entries.length) }, worker));
    } catch (error) {
      for (const promise of cache.values()) void promise.catch(() => void 0);
      throw error;
    }
    if (failures) warnings.push(`${failures} \u4E2A\u89C6\u89C9\u8D44\u6E90\u5730\u5740\u4E0D\u53EF\u7528\uFF0C\u5DF2\u4FDD\u7559\u5176\u5E03\u5C40\u4F4D\u7F6E`);
    const xml = new XMLSerializer().serializeToString(clone.clone).replace(/data:application\/x-pdf-blitzkrieg,\d+;end/g, (token2) => {
      var _a;
      return (_a = replacements.get(token2)) != null ? _a : TRANSPARENT_PIXEL;
    });
    clone.resources.clear();
    clone.xml = xml;
  }
  function loadImage(document2, url, options) {
    return new Promise((resolve, reject) => {
      var _a, _b;
      const ImageConstructor = (_a = document2.defaultView) == null ? void 0 : _a.Image;
      if (!ImageConstructor) {
        reject(new Error("VISUAL_RENDER_FAILED"));
        return;
      }
      const signal = options == null ? void 0 : options.signal;
      if ((signal == null ? void 0 : signal.aborted) || ((_b = options == null ? void 0 : options.shouldCancel) == null ? void 0 : _b.call(options))) {
        reject(new Error("CANCELLED"));
        return;
      }
      const image = new ImageConstructor();
      let settled = false;
      const timer = setTimeout(() => finish(new Error("VISUAL_RENDER_FAILED")), 2e4);
      const onAbort = () => finish(new Error("CANCELLED"));
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal == null ? void 0 : signal.removeEventListener("abort", onAbort);
        image.onload = null;
        image.onerror = null;
        if (error) reject(error);
        else resolve(image);
      };
      signal == null ? void 0 : signal.addEventListener("abort", onAbort, { once: true });
      image.onload = () => finish();
      image.onerror = () => finish(new Error("VISUAL_RENDER_FAILED"));
      image.src = url;
    });
  }
  function sliceSvgDataUrl(xml, width, totalHeight, top, height, outW, outH) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 ${top} ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${totalHeight}">${xml}</foreignObject></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  function makeOutputCanvas(document2, width, height, scale, transparent) {
    const output = document2.createElement("canvas");
    output.width = Math.max(1, Math.floor(width * scale));
    output.height = Math.max(1, Math.floor(height * scale));
    const context = output.getContext("2d", { alpha: transparent });
    if (!context) throw new Error("VISUAL_RENDER_FAILED");
    if (!transparent) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, output.width, output.height);
    }
    return output;
  }
  async function renderSlice(document2, xml, width, totalHeight, slice, scale, transparent = false) {
    const output = makeOutputCanvas(document2, width, slice.height, scale, transparent);
    const context = output.getContext("2d", { alpha: transparent });
    const url = sliceSvgDataUrl(xml, width, totalHeight, slice.top, slice.height, output.width, output.height);
    const image = await loadImage(document2, url);
    context.drawImage(image, 0, 0, output.width, output.height);
    return output;
  }
  async function renderVisualSlicesChunked(document2, xml, width, totalHeight, slices, scale) {
    const result = [];
    let index = 0;
    while (index < slices.length) {
      const chunkStart = index;
      const chunkTop = slices[index].top;
      let chunkEnd = slices[index].top + slices[index].height;
      index++;
      while (index < slices.length) {
        const nextEnd = slices[index].top + slices[index].height;
        if (nextEnd - chunkTop > MAX_RENDER_CHUNK_HEIGHT || (nextEnd - chunkTop) * width * scale * scale > MAX_LOCAL_RASTER_PIXELS) break;
        chunkEnd = nextEnd;
        index++;
      }
      const chunkHeight = chunkEnd - chunkTop;
      const chunkW = Math.max(1, Math.round(width * scale));
      const chunkH = Math.max(1, Math.round(chunkHeight * scale));
      const url = sliceSvgDataUrl(xml, width, totalHeight, chunkTop, chunkHeight, chunkW, chunkH);
      const image = await loadImage(document2, url);
      try {
        for (let s = chunkStart; s < index; s++) {
          const slice = slices[s];
          const canvas = makeOutputCanvas(document2, width, slice.height, scale, false);
          const context = canvas.getContext("2d", { alpha: false });
          const scaleY = image.naturalHeight / chunkHeight;
          const sy = Math.max(0, (slice.top - chunkTop) * scaleY);
          const sh = Math.min(image.naturalHeight - sy, slice.height * scaleY);
          context.drawImage(image, 0, sy, image.naturalWidth, Math.max(1e-6, sh), 0, 0, canvas.width, canvas.height);
          result.push(canvas);
        }
      } finally {
        image.src = "";
      }
    }
    return result;
  }
  function encodedJpeg(canvas) {
    let data = "";
    for (const quality of [0.92, 0.84, 0.76, 0.66, 0.56]) {
      data = canvas.toDataURL("image/jpeg", quality).split(",", 2)[1] || "";
      if (data && data.length * 3 / 4 <= 5 * 1024 * 1024) return { mime: "image/jpeg", data };
    }
    throw new Error("TOO_LARGE");
  }
  function pngWithinLimit(canvas) {
    const data = canvas.toDataURL("image/png").split(",", 2)[1] || "";
    if (data && data.length * 3 / 4 <= 5 * 1024 * 1024) return { mime: "image/png", data };
    return null;
  }
  function encodedPng(document2, canvas) {
    const direct = pngWithinLimit(canvas);
    if (direct) return direct;
    for (const factor of [0.75, 0.5]) {
      const scaled = document2.createElement("canvas");
      scaled.width = Math.max(1, Math.round(canvas.width * factor));
      scaled.height = Math.max(1, Math.round(canvas.height * factor));
      try {
        const context = scaled.getContext("2d");
        if (!context) break;
        context.drawImage(canvas, 0, 0, scaled.width, scaled.height);
        const result = pngWithinLimit(scaled);
        if (result) return result;
      } finally {
        scaled.width = 1;
        scaled.height = 1;
      }
    }
    throw new Error("ELEMENT_TOO_LARGE");
  }
  async function rasterizeIndependentElement(document2, element, options = {}) {
    var _a;
    const view = document2.defaultView;
    if (!view) throw new Error("EMPTY_PAGE");
    checkpoint(options);
    const rect = element.getBoundingClientRect();
    const box = (_a = options.rootBox) != null ? _a : { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
    const width = box.width;
    const height = box.height;
    if (width < 1 || height < 1) throw new Error("EMPTY_IMAGE");
    const scaleLimit = Math.min(2, 4096 / width, 8192 / height, Math.sqrt(MAX_LOCAL_RASTER_PIXELS / (width * height)));
    const scale = Math.min(Math.max(0.75, Math.min(view.devicePixelRatio || 1, 2)), scaleLimit);
    if (!Number.isFinite(scale) || scale < 0.75) throw new Error("ELEMENT_TOO_LARGE");
    const warnings = [];
    const localOptions = __spreadProps(__spreadValues({}, options), { transparentBackground: true });
    const externalUses = await resolveExternalUses(document2, element, localOptions, warnings);
    const cloned = cloneVisual(document2, width, height, localOptions, element, externalUses, warnings);
    await inlineResources(cloned, localOptions, warnings);
    if (!cloned.xml) throw new Error("VISUAL_RENDER_FAILED");
    const canvas = await renderSlice(document2, cloned.xml, width, height, { top: 0, height }, scale, true);
    try {
      checkpoint(localOptions);
      if (mostlyBlank(document2, canvas, true)) throw new Error("EMPTY_IMAGE");
      const resource = encodedPng(document2, canvas);
      return warnings.length ? __spreadProps(__spreadValues({}, resource), { warnings }) : resource;
    } finally {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
  function mostlyBlank(document2, canvas, transparent = false) {
    const sample = document2.createElement("canvas");
    sample.width = 96;
    sample.height = 96;
    const context = sample.getContext("2d", { alpha: transparent, willReadFrequently: true });
    if (!context) return true;
    if (!transparent) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, sample.width, sample.height);
    } else {
      context.clearRect(0, 0, sample.width, sample.height);
    }
    context.drawImage(canvas, 0, 0, sample.width, sample.height);
    const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
    let nonWhite = 0;
    let opaque = 0;
    let samples = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      samples++;
      if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhite++;
      if (pixels[index + 3] > 16) opaque++;
    }
    const blank = transparent ? opaque < 4 : samples > 0 && nonWhite / samples < 1e-3;
    sample.width = 1;
    sample.height = 1;
    return blank;
  }
  async function captureVisualDocument(document2, options = {}) {
    const width = capturePageWidth(document2);
    return withExpandedPage(document2, (expanded) => captureVisualDocumentExpanded(document2, options, expanded, width));
  }
  async function captureVisualDocumentExpanded(document2, options = {}, expanded = false, width = capturePageWidth(document2)) {
    var _a, _b, _c;
    const view = document2.defaultView;
    if (!view || !document2.body) throw new Error("EMPTY_PAGE");
    const bodyRect = document2.body.getBoundingClientRect();
    const bodyHeight = expanded ? Math.max(document2.documentElement.scrollHeight, bodyRect.bottom + view.scrollY) : Math.max(document2.body.scrollHeight, bodyRect.bottom + view.scrollY);
    const height = Math.ceil(bodyHeight >= 1 ? bodyHeight : document2.documentElement.scrollHeight);
    if (width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (width > 8192 || height > 2e6) throw new Error("TOO_LARGE");
    checkpoint(options);
    const hCap = Number.isFinite(options.hCap) && options.hCap >= 64 ? Math.floor(options.hCap) : 2e4;
    const plan = planVisualSlices(width, height, boundariesOf(document2, width, options.contentRatio, options), options.maxPages, options.contentRatio, hCap);
    if (!plan.slices.length) throw new Error("EMPTY_PAGE");
    const warnings = [];
    const collectedText = collectVisualText(document2, options);
    const visualText = layoutVisualTextRuns(collectedText.runs, plan.slices, width);
    if (collectedText.truncated || visualText.truncated) {
      warnings.push("\u53EF\u89C1\u6587\u5B57\u8FC7\u591A\u6216\u5750\u6807\u4E0D\u53D7\u652F\u6301\uFF0C\u53EF\u9009\u62E9\u6587\u672C\u5C42\u5DF2\u6309\u4E0A\u9650\u622A\u65AD\uFF1B\u89C6\u89C9\u9875\u9762\u4E0D\u53D7\u5F71\u54CD");
    }
    if (collectedText.hasVisibleText && collectedText.runs.length === 0) {
      warnings.push("\u672A\u80FD\u8BFB\u53D6\u53EF\u89C1\u6587\u5B57\u5750\u6807\uFF0C\u5F53\u524D PDF \u53EF\u80FD\u6CA1\u6709\u53EF\u9009\u62E9\u6587\u672C");
    }
    const externalUses = await resolveExternalUses(document2, document2.body, options, warnings);
    const cloned = cloneVisual(document2, width, height, options, document2.body, externalUses, warnings);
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
    const canvases = await renderVisualSlicesChunked(document2, cloned.xml, width, height, plan.slices, scale);
    const pages = [];
    const resources = {};
    let totalCharacters = 0;
    let nonBlank = 0;
    const widthHint = Math.min(8192, Math.max(16, Math.round((_a = options.contentWidth) != null ? _a : 499)));
    try {
      for (let index = 0; index < canvases.length; index++) {
        checkpoint(options);
        const canvas = canvases[index];
        if (!mostlyBlank(document2, canvas)) nonBlank++;
        const resource = encodedJpeg(canvas);
        totalCharacters += resource.data.length;
        if (totalCharacters > MAX_TOTAL_IMAGE_CHARS) throw new Error("TOO_LARGE");
        const ref = `img://visual-${index}`;
        resources[ref] = resource;
        pages.push({ blocks: [{
          type: "image",
          ref,
          widthHint,
          sourceWidth: width,
          sourceHeight: plan.slices[index].height,
          textRuns: visualText.slices[index]
        }] });
        (_b = options.onProgress) == null ? void 0 : _b.call(options, index + 1, plan.slices.length, "pages");
      }
    } finally {
      for (const canvas of canvases) {
        canvas.width = 1;
        canvas.height = 1;
      }
    }
    if (!nonBlank && (document2.body.textContent || "").trim()) throw new Error("VISUAL_RENDER_FAILED");
    const lastSlice = plan.slices[plan.slices.length - 1];
    const capturedHeight = lastSlice ? Math.min(height, lastSlice.top + lastSlice.height) : 0;
    const hCapTruncated = height > hCap && capturedHeight >= Math.min(height, hCap) - 1;
    if (plan.truncated) {
      if (hCapTruncated) warnings.push(`\u9875\u9762\u5DF2\u6309 H_cap \u622A\u65AD\uFF08CONTENT_TRUNCATED\uFF09\uFF1A\u4EC5\u6355\u83B7\u524D ${Math.round(capturedHeight)}px / ${Math.round(height)}px\uFF08H_cap=${hCap}px\uFF09`);
      else warnings.push("\u9875\u9762\u8FC7\u957F\uFF0C\u89C6\u89C9\u5FEB\u7167\u5DF2\u8FBE\u5230\u9875\u6570\u4E0A\u9650");
    }
    const losses = [];
    if (plan.truncated) {
      losses.push({
        code: "CONTENT_TRUNCATED",
        count: 1,
        bbox: null,
        mechanism: "M5",
        severity: "warn",
        reason: hCapTruncated ? `Legacy visual-clone slice plan stopped at H_cap=${hCap}px (captured ${Math.round(capturedHeight)}px of ${Math.round(height)}px)` : "Legacy visual-clone slice plan reached page limit"
      });
    }
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 4,
        meta: __spreadValues({
          title: document2.title.trim().slice(0, 300) || "Untitled",
          sourceUrl: safeSourceUrl(((_c = document2.location) == null ? void 0 : _c.href) || document2.baseURI || ""),
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          layout: "visual",
          captureMode: "visual-clone",
          coverageClass: "U_cur",
          envelope: {
            strategy: options.envelopeStrategy === "viewport-sequence" ? "viewport-sequence" : "document",
            interactionState: options.interactionState === "expand-all" ? "expand-all" : "visible",
            colorSpace: "srgb",
            scrollLazyLoad: true,
            lazyReturnToTop: true,
            animationFreeze: true,
            stickyMode: options.envelopeStrategy === "viewport-sequence" ? "viewport" : "in-flow",
            fixedMode: options.envelopeStrategy === "viewport-sequence" ? "per-viewport" : "once-ledger",
            hCap,
            pCap: options.maxPages && options.maxPages > 0 ? Math.min(200, Math.floor(options.maxPages)) : 200,
            finalHeightPx: capturedHeight,
            coverageRatio: height > 0 ? Math.min(1, capturedHeight / height) : 1,
            stopReason: plan.truncated ? hCapTruncated ? "h-cap" : "p-cap" : "complete",
            frozen: true,
            snapshotId: `clone-${Math.round(width)}-${Math.round(capturedHeight)}-${plan.slices.length}`
          }
        }, options.riskRecord ? { risk: options.riskRecord } : {}),
        pages,
        resources,
        losses,
        attestation: {
          status: losses.length ? "PARTIAL" : "NOT_RUN",
          scope: "contract-geometry",
          referenceRasterizer: "",
          dpi: 0,
          mad: null,
          deltaGt8Ratio: null,
          blankFallbacksAccepted: 0,
          notes: ["SVG/foreignObject visual-clone is NOT a trusted raster surface and is never labelled U_ref."]
        }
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
  var MAX_STRUCTURED_LINKS_PER_PAGE = 1e3;
  var MAX_STRUCTURED_FRAGMENTS = 3e4;
  var MAX_LINK_FRAGMENTS_PER_LINK = 64;
  var MAX_STRUCTURED_DESTINATIONS = 5e3;
  var MAX_STRUCTURED_DESTINATIONS_PER_PAGE = 500;
  var MAX_LINK_URI_CHARS = 8192;
  var MAX_STRUCTURED_TEXT_LINE_CHARS = 2e3;
  var OWN_UI2 = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style,#pdf-blitzkrieg-limitations";
  function truncateUtf162(value, max) {
    if (value.length <= max) return value;
    const sliced = value.slice(0, max);
    return /[\uD800-\uDBFF]$/.test(sliced) ? sliced.slice(0, -1) : sliced;
  }
  var SPLITTABLE_SOFT_SPAN_RATIO = 0.42;
  var DEFAULT_ELASTIC_OVERFLOW_RATIO = 0.4;
  var DEFAULT_CARD_ELASTIC_OVERFLOW_RATIO = 0.45;
  function clampFinite(value, fallback, min, max) {
    const v = value === void 0 || !Number.isFinite(value) ? fallback : value;
    return Math.max(min, Math.min(max, v));
  }
  function buildMergedProtectedSpans(protectedSpans, sourceHeight) {
    const raw = protectedSpans.filter((span) => Number.isFinite(span.top) && Number.isFinite(span.bottom) && span.bottom > span.top).map((span) => ({ top: Math.max(0, span.top), bottom: Math.min(sourceHeight, span.bottom) })).filter((span) => span.bottom > span.top).sort((a, b) => a.top - b.top || a.bottom - b.bottom);
    const merged = [];
    for (const span of raw) {
      const last = merged[merged.length - 1];
      if (last && span.top < last.bottom - 1e-6) last.bottom = Math.max(last.bottom, span.bottom);
      else merged.push(__spreadValues({}, span));
    }
    return merged;
  }
  function lowerBoundNum(values, target) {
    let lo = 0, hi = values.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (values[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  function createTextLineCutTester(merged) {
    const mergedTops = merged.map((s) => s.top);
    return (candidate) => {
      if (!merged.length) return false;
      const index = lowerBoundNum(mergedTops, candidate) - 1;
      if (index < 0) return false;
      const interval = merged[index];
      return candidate > interval.top + 0.5 && candidate < interval.bottom - 0.5;
    };
  }
  function createSoftCutEvaluator(softRaw, softTops, idealHeight) {
    return (candidate) => {
      let idx = lowerBoundNum(softTops, candidate - 0.5) - 1;
      let cuts = false, hasShort = false, count = 0, steps = 0;
      while (idx >= 0 && steps < 64) {
        const span = softRaw[idx];
        if (span.bottom - 0.5 <= candidate) {
          if (span.top + span.bottom < candidate - idealHeight) break;
          idx--;
          steps++;
          continue;
        }
        cuts = true;
        count++;
        if (span.atomic || span.bottom - span.top < idealHeight * SPLITTABLE_SOFT_SPAN_RATIO) hasShort = true;
        idx--;
        steps++;
      }
      return { cuts, hasShort, count };
    };
  }
  function capForSliceCut(top, end, cfg) {
    let capH = cfg.idealHeight * cfg.normalCap;
    const bottomSpanH = cfg.softBottomRounds.get(end);
    if (bottomSpanH !== void 0 && bottomSpanH >= cfg.idealHeight * 0.35 && end > top + cfg.idealHeight - 1) {
      capH = cfg.idealHeight * cfg.maxCap;
    }
    return Math.min(cfg.sourceHeight, top + capH);
  }
  function evaluateSliceCandidate(top, rawEnd, isFinal, allowTextCut, cfg) {
    const end = isFinal ? cfg.sourceHeight : Math.round(rawEnd);
    const h = end - top;
    if (h <= 0.5) return null;
    if (isFinal ? end !== cfg.sourceHeight : end >= cfg.sourceHeight - 0.5) return null;
    if (h > capForSliceCut(top, end, cfg) - top + 0.5) return null;
    if (!isFinal && h < cfg.tinySlice) return null;
    const textCut = cfg.cutsTextLine(end);
    let textPenalty = 0;
    if (textCut) {
      if (!allowTextCut || h > cfg.idealHeight + 0.5) return null;
      textPenalty = 1e5 + cfg.countCutSpans(end) * 1e4;
    }
    const sc = cfg.softCutInfo(end);
    const softPenalty = !isFinal && sc.cuts ? sc.hasShort ? 600 * sc.count : 8 * sc.count : 0;
    const r = h / cfg.idealHeight;
    if (!isFinal && r < 0.45) return null;
    const under = r < 1 ? (1 - r) * 4.6 : 0;
    const over = r > 1 ? (r - 1) * (isFinal ? 2.8 : 2.6) : 0;
    const minFillPen = r < cfg.minFill ? (cfg.minFill - r) * 26 : 0;
    const tinyPen = isFinal && h < cfg.tinySlice && top > 0 ? 0.8 : 0;
    const pagePen = isFinal ? 0.3 : 1;
    const forced = !isFinal && (sc.cuts || textCut || !cfg.sortedSet.has(end));
    return { end, cost: textPenalty + softPenalty + under + over + minFillPen + tinyPen + pagePen, forced };
  }
  function collectPoolCandidates(top, cfg) {
    const pool = /* @__PURE__ */ new Set();
    const maxInterior = cfg.sourceHeight - 0.5;
    const add = (v) => {
      if (Number.isFinite(v) && v > top + 0.5 && v < maxInterior) pool.add(Math.round(v));
    };
    add(top + cfg.idealHeight);
    add(top + cfg.idealHeight * cfg.normalCap);
    add(top + cfg.idealHeight * cfg.minFill);
    const hiY = Math.min(maxInterior, top + cfg.idealHeight * cfg.maxCap);
    const loIdx = lowerBoundNum(cfg.sorted, top + cfg.tinySlice);
    const hiIdx = lowerBoundNum(cfg.sorted, hiY);
    if (hiIdx > loIdx) {
      const idealIdx = lowerBoundNum(cfg.sorted, top + cfg.idealHeight);
      for (let d = -12; d <= 12; d++) {
        const idx = idealIdx + d;
        if (idx >= loIdx && idx < hiIdx) pool.add(cfg.sorted[idx]);
      }
      const spanCount = hiIdx - loIdx;
      for (let s = 0; s < 6; s++) {
        const idx = loIdx + Math.min(spanCount - 1, Math.floor(spanCount * s / 6));
        pool.add(cfg.sorted[idx]);
      }
    }
    const softLo = lowerBoundNum(cfg.softEdges, top + cfg.tinySlice);
    const softHi = lowerBoundNum(cfg.softEdges, hiY);
    const softCount = softHi - softLo;
    if (softCount > 0) {
      if (softCount <= 32) {
        for (let idx = softLo; idx < softHi; idx++) pool.add(cfg.softEdges[idx]);
      } else {
        const softIdeal = lowerBoundNum(cfg.softEdges, top + cfg.idealHeight);
        for (let d = -12; d <= 12; d++) {
          const idx = softIdeal + d;
          if (idx >= softLo && idx < softHi) pool.add(cfg.softEdges[idx]);
        }
        for (let s = 0; s < 4; s++) {
          const idx = softLo + Math.min(softCount - 1, Math.floor(softCount * s / 4));
          pool.add(cfg.softEdges[idx]);
        }
      }
    }
    return Array.from(pool);
  }
  var BRANCH_LIMIT = 10;
  var MAX_FRONTIER = 48;
  function runLayeredElasticPlan(cfg, allowTextCut) {
    const root = { pos: 0, cost: 0, prev: null, forced: false };
    let layer = /* @__PURE__ */ new Map([[0, root]]);
    let bestEnd = null;
    let lastNonEmpty = [root];
    for (let page = 0; page < cfg.limit; page++) {
      cfg.check();
      const current = Array.from(layer.values());
      const nextMap = /* @__PURE__ */ new Map();
      let stateIdx = 0;
      for (const node of current) {
        if (stateIdx++ % 16 === 0) cfg.check();
        const pool = collectPoolCandidates(node.pos, cfg);
        const scored = [];
        for (const raw of pool) {
          const ev = evaluateSliceCandidate(node.pos, raw, false, allowTextCut, cfg);
          if (ev) scored.push(ev);
        }
        scored.sort((a, b) => a.cost - b.cost || Math.abs(a.end - node.pos - cfg.idealHeight) - Math.abs(b.end - node.pos - cfg.idealHeight));
        const branch = scored.slice(0, BRANCH_LIMIT);
        for (const cand of branch) {
          const nextNode = { pos: cand.end, cost: node.cost + cand.cost, prev: node, forced: cand.forced };
          const prev = nextMap.get(cand.end);
          if (!prev || nextNode.cost < prev.cost) nextMap.set(cand.end, nextNode);
        }
        const fin = evaluateCandidateFinal(node.pos, cfg, allowTextCut);
        if (fin && (!bestEnd || node.cost + fin.cost < bestEnd.cost)) {
          bestEnd = { cost: node.cost + fin.cost, node };
        }
      }
      const sortedNext = Array.from(nextMap.values()).sort((a, b) => a.cost - b.cost || a.pos - b.pos);
      const keep = sortedNext.slice(0, MAX_FRONTIER);
      layer = new Map(keep.map((n) => [n.pos, n]));
      if (layer.size === 0) break;
      lastNonEmpty = Array.from(layer.values());
    }
    if (bestEnd) {
      return { chain: collectNodeChain(bestEnd.node), complete: true };
    }
    let bestNode = lastNonEmpty[0] || root;
    for (const n of lastNonEmpty) {
      if (n.pos > bestNode.pos + 0.01 || Math.abs(n.pos - bestNode.pos) <= 0.01 && n.cost < bestNode.cost) bestNode = n;
    }
    return { chain: collectNodeChain(bestNode), complete: false };
  }
  function evaluateCandidateFinal(top, cfg, allowTextCut) {
    return evaluateSliceCandidate(top, cfg.sourceHeight, true, allowTextCut, cfg);
  }
  function collectNodeChain(terminal) {
    const chain = [];
    for (let cur = terminal; cur && cur.prev; cur = cur.prev) chain.push(cur);
    chain.reverse();
    return chain;
  }
  function chainToSlices(chain, complete, sourceHeight) {
    const slices = [];
    const flags = [];
    let top = 0;
    for (const node of chain) {
      const end = Math.min(sourceHeight, node.pos);
      if (end - top > 0.01) {
        slices.push({ top, height: end - top });
        flags.push(node.forced);
        top = end;
      }
    }
    if (complete && sourceHeight - top > 1e-3) {
      slices.push({ top, height: sourceHeight - top });
      flags.push(false);
      top = sourceHeight;
    }
    return { slices, flags };
  }
  function planStructuredSlices(sourceHeight, idealHeight, boundaries, maxPages = MAX_STRUCTURED_PAGES, protectedSpans = [], options = {}) {
    var _a;
    if (!Number.isFinite(sourceHeight) || sourceHeight < 1) return { slices: [], truncated: false, linesCut: 0, forcedCuts: [] };
    if (!Number.isFinite(idealHeight) || idealHeight <= 0) throw new Error("EMPTY_PAGE");
    const limit = Number.isFinite(maxPages) ? Math.max(1, Math.min(MAX_STRUCTURED_PAGES, Math.floor(maxPages))) : MAX_STRUCTURED_PAGES;
    const normalOver = clampFinite(options.elasticOverflowRatio, DEFAULT_ELASTIC_OVERFLOW_RATIO, 0, DEFAULT_CARD_ELASTIC_OVERFLOW_RATIO);
    const cardOver = clampFinite(options.cardElasticOverflowRatio, DEFAULT_CARD_ELASTIC_OVERFLOW_RATIO, normalOver, DEFAULT_CARD_ELASTIC_OVERFLOW_RATIO);
    const minFill = clampFinite(options.minFillRatio, 0.78, 0.3, 0.9);
    const merged = buildMergedProtectedSpans(protectedSpans, sourceHeight);
    const rawSpans = protectedSpans.filter((span) => Number.isFinite(span.top) && Number.isFinite(span.bottom) && span.bottom > span.top).map((span) => ({ top: Math.max(0, span.top), bottom: Math.min(sourceHeight, span.bottom) })).filter((span) => span.bottom > span.top);
    const softRaw = ((_a = options.softSpans) != null ? _a : []).filter((span) => Number.isFinite(span.top) && Number.isFinite(span.bottom) && span.bottom > span.top).map((span) => __spreadValues({ top: Math.max(0, span.top), bottom: Math.min(sourceHeight, span.bottom) }, span.atomic ? { atomic: true } : {})).filter((span) => span.bottom > span.top).sort((a, b) => a.top - b.top || a.bottom - b.bottom);
    const softTops = softRaw.map((s) => s.top);
    const softBottomRounds = /* @__PURE__ */ new Map();
    for (const span of softRaw) softBottomRounds.set(Math.round(span.bottom), span.bottom - span.top);
    const lineBottoms = merged.map((span) => Math.ceil(span.bottom - 1e-6));
    const softEdges = softRaw.flatMap((span) => [Math.round(span.top), Math.round(span.bottom)]);
    const sortedSoftEdges = Array.from(new Set(softEdges.filter((value) => Number.isFinite(value) && value > 0 && value < sourceHeight).map((value) => Math.round(value)))).sort((a, b) => a - b);
    const sorted = Array.from(new Set([...boundaries, ...lineBottoms, ...softEdges].filter((value) => Number.isFinite(value) && value > 0 && value < sourceHeight).map((value) => Math.round(value)))).sort((a, b) => a - b);
    const countCutSpans = (cut) => rawSpans.reduce((count, span) => count + (span.top < cut - 0.01 && span.bottom > cut + 0.01 ? 1 : 0), 0);
    const cutsTextLine = createTextLineCutTester(merged);
    const cfg = {
      sourceHeight,
      idealHeight,
      limit,
      sorted,
      sortedSet: new Set(sorted),
      tinySlice: Math.min(44, idealHeight * 0.08),
      normalCap: 1 + normalOver,
      maxCap: 1 + cardOver,
      minFill,
      softTops,
      softEdges: sortedSoftEdges,
      softBottomRounds,
      check: () => {
        var _a2;
        if ((_a2 = options.shouldCancel) == null ? void 0 : _a2.call(options)) throw new Error("CANCELLED");
      },
      cutsTextLine,
      softCutInfo: createSoftCutEvaluator(softRaw, softTops, idealHeight),
      countCutSpans
    };
    const run1 = runLayeredElasticPlan(cfg, false);
    let chosen = chainToSlices(run1.chain, run1.complete, sourceHeight);
    if (!run1.complete) {
      const run2 = runLayeredElasticPlan(cfg, true);
      const alt = chainToSlices(run2.chain, run2.complete, sourceHeight);
      const end1 = chosen.slices.length ? chosen.slices[chosen.slices.length - 1].top + chosen.slices[chosen.slices.length - 1].height : 0;
      const end2 = alt.slices.length ? alt.slices[alt.slices.length - 1].top + alt.slices[alt.slices.length - 1].height : 0;
      if (end2 > end1 + 0.01) chosen = alt;
    }
    const { slices, flags } = chosen;
    let linesCut = 0;
    const forcedCuts = [];
    for (let i = 0; i < slices.length; i++) {
      const cutY = slices[i].top + slices[i].height;
      linesCut += countCutSpans(cutY);
      if (flags[i] && cutY < sourceHeight - 0.5) forcedCuts.push({ sliceIndex: i, y: cutY });
    }
    const lastEnd = slices.length ? slices[slices.length - 1].top + slices[slices.length - 1].height : 0;
    const truncated = sourceHeight - lastEnd > 0.5;
    return { slices, truncated, linesCut, forcedCuts };
  }
  function rounded2(value) {
    return Math.round(value * 1e3) / 1e3;
  }
  function shadowTextBudgetLedgerEntries(nodeCapOmitted, incompleteLayoutCount, charTruncatedCount) {
    const out = [];
    if (nodeCapOmitted > 0) out.push({
      code: "PAGE_BUDGET_REACHED",
      count: nodeCapOmitted,
      reason: `${nodeCapOmitted} open shadow DOM text nodes omitted after 2000-per-shadow-root node cap`,
      warning: `open shadow \u6587\u672C\u8282\u70B9\u8D85\u51FA\u5355\u6839 2000 \u4E0A\u9650\uFF0C\u5DF2\u7701\u7565 ${nodeCapOmitted} \u6761\u5E76\u8BB0 PAGE_BUDGET_REACHED\uFF08attestation=PARTIAL\uFF09`
    });
    if (incompleteLayoutCount > 0) out.push({
      code: "PAGE_BUDGET_REACHED",
      count: incompleteLayoutCount,
      reason: `${incompleteLayoutCount} open shadow text nodes had incomplete line layout and may lose content`,
      warning: `open shadow \u6587\u672C\u884C\u5E03\u5C40\u4E0D\u5B8C\u6574 ${incompleteLayoutCount} \u5904\uFF0C\u5DF2\u8BB0 PAGE_BUDGET_REACHED\uFF08attestation=PARTIAL\uFF09`
    });
    if (charTruncatedCount > 0) out.push({
      code: "PAGE_BUDGET_REACHED",
      count: charTruncatedCount,
      reason: `${charTruncatedCount} open shadow text lines exceeded 2000 UTF-16 char line cap and were truncated`,
      warning: `open shadow \u6587\u672C\u884C\u8D85\u51FA 2000 \u5B57\u7B26\u4E0A\u9650\u5DF2\u622A\u65AD ${charTruncatedCount} \u884C\uFF08PAGE_BUDGET_REACHED\uFF0Cattestation=PARTIAL\uFF09`
    });
    return out;
  }
  function ownerSliceIndexInSlices(slices, docY) {
    if (!slices.length) return -1;
    let lo = 0, hi = slices.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = lo + hi >> 1;
      if (slices[mid].top <= docY) {
        ans = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (ans < 0) return 0;
    const upper = ans + 1 < slices.length ? slices[ans + 1].top : slices[ans].top + slices[ans].height;
    return docY < upper ? ans : -1;
  }
  function clampStructuredRect(rect, clip) {
    const left = Math.max(rect.x, clip.x);
    const top = Math.max(rect.y, clip.y);
    const right = Math.min(rect.x + rect.width, clip.right);
    const bottom = Math.min(rect.y + rect.height, clip.bottom);
    if (right - left < 0.5 || bottom - top < 0.5) return null;
    const width = rounded2(right - left);
    const height = rounded2(bottom - top);
    const radius = Math.min(rect.radius || 0, Math.min(width, height) / 2);
    return __spreadProps(__spreadValues({}, rect), { x: rounded2(left), y: rounded2(top), width, height, radius });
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
    let budgetExhausted = false;
    if (!slices.length) return { pages, truncated: elements.length > 0 };
    const firstSliceAfterBottom = (bottomExclusive) => {
      let lo = 0, hi = slices.length;
      while (lo < hi) {
        const mid = lo + hi >> 1;
        if (slices[mid].top + slices[mid].height <= bottomExclusive) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    const sliceForCenter = (center) => {
      const index = firstSliceAfterBottom(center);
      return index;
    };
    for (const element of elements) {
      if (budgetExhausted) break;
      if (![element.x, element.y, element.width, element.height].every(Number.isFinite) || element.width <= 0 || element.height <= 0) {
        truncated = true;
        continue;
      }
      const rawLeft = element.x;
      const rawRight = element.x + element.width;
      if (rawRight <= 0.01 || rawLeft >= sourceWidth - 0.01) continue;
      let baseX;
      let baseWidth;
      if (element.type === "image") {
        baseX = rounded2(rawLeft);
        baseWidth = rounded2(element.width);
      } else {
        const left = Math.max(0, rawLeft);
        const right = Math.min(sourceWidth, rawRight);
        if (right - left < 0.01) continue;
        baseX = rounded2(left);
        baseWidth = rounded2(right - left);
        if (baseWidth <= 0 || baseX >= sourceWidth) continue;
      }
      const isText = element.type === "text";
      let textValue = "";
      if (isText) {
        textValue = truncateUtf162(element.type === "text" ? element.text : "", MAX_STRUCTURED_TEXT_LINE_CHARS);
        if (element.type === "text" && element.text.length > MAX_STRUCTURED_TEXT_LINE_CHARS) truncated = true;
        if (!textValue.trim()) {
          truncated = true;
          continue;
        }
      }
      let indices = [];
      if (isText) {
        const center = element.y + element.height / 2;
        const index = sliceForCenter(center);
        const slice = slices[index];
        if (slice && center >= slice.top && center < slice.top + slice.height) indices = [index];
      } else {
        const startIndex = firstSliceAfterBottom(element.y);
        for (let index = startIndex; index < slices.length; index++) {
          const slice = slices[index];
          if (!intersects(element, slice)) continue;
          indices.push(index);
        }
      }
      if (!indices.length) continue;
      const template = isText ? __spreadProps(__spreadValues({}, element), { text: textValue, x: baseX, width: baseWidth, y: 0 }) : __spreadProps(__spreadValues({}, element), { x: baseX, width: baseWidth, y: 0 });
      const templateBytes = encoder.encode(JSON.stringify(template)).length + 1;
      for (const index of indices) {
        if (budgetExhausted) break;
        const slice = slices[index];
        if (!isText && indices.length > 1) {
          const image = element.type === "image" ? element : null;
          const effTop = image && image.clipTop !== void 0 ? Math.max(element.y, image.clipTop) : element.y;
          const effBottom = image && image.clipBottom !== void 0 ? Math.min(element.y + element.height, image.clipBottom) : element.y + element.height;
          const effHeight = effBottom - effTop;
          const visibleH = Math.min(effBottom, slice.top + slice.height) - Math.max(effTop, slice.top);
          if (visibleH <= 0) continue;
          const minimumVisible = element.type === "image" ? Math.max(2, Math.min(16, effHeight * 0.08)) : Math.max(2, Math.min(6, effHeight * 0.25));
          if (visibleH < minimumVisible) continue;
        }
        if (pages[index].length >= MAX_STRUCTURED_ELEMENTS_PER_PAGE) {
          truncated = true;
          continue;
        }
        if (total >= MAX_STRUCTURED_ELEMENTS || characters >= MAX_STRUCTURED_TEXT_CHARS) {
          truncated = true;
          budgetExhausted = true;
          break;
        }
        const placed = __spreadProps(__spreadValues({}, template), { y: rounded2(element.y - slice.top) });
        if (placed.type === "image" && placed.maskTop !== void 0) {
          placed.maskTop = rounded2(placed.maskTop - slice.top);
          placed.maskBottom = rounded2(placed.maskBottom - slice.top);
          placed.fadeStart = rounded2(placed.fadeStart - slice.top);
          placed.fadeEnd = rounded2(placed.fadeEnd - slice.top);
          const clipTop = Math.max(0, placed.y, placed.maskTop);
          const clipBottom = Math.min(slice.height, placed.y + placed.height, placed.maskBottom);
          if (clipBottom - clipTop < 0.5) continue;
        }
        if (placed.type === "image" && placed.clipTop !== void 0) {
          const clipTop = rounded2(placed.clipTop - slice.top);
          const clipBottom = rounded2(placed.clipBottom - slice.top);
          placed.clipTop = clipTop;
          placed.clipBottom = clipBottom;
          const top = Math.max(0, placed.y, clipTop);
          const bottom = Math.min(slice.height, placed.y + placed.height, clipBottom);
          const clipLeft = Math.max(0, placed.x, placed.clipLeft);
          const clipRight = Math.min(sourceWidth, placed.x + placed.width, placed.clipRight);
          if (bottom - top < 0.5 || clipRight - clipLeft < 0.5) continue;
        }
        const textLen = placed.type === "text" ? placed.text.length : 0;
        const bytes = templateBytes - 1 + String(placed.y).length;
        if (placed.type === "text" && characters + textLen > MAX_STRUCTURED_TEXT_CHARS || jsonBytes + bytes > MAX_STRUCTURED_JSON_BYTES) {
          truncated = true;
          budgetExhausted = true;
          break;
        }
        pages[index].push(placed);
        total++;
        jsonBytes += bytes;
        characters += textLen;
      }
    }
    return { pages, truncated };
  }
  function layoutStructuredLinks(captured, capturedDestinations, slices, sourceWidth, options) {
    const links = slices.map(() => []);
    const destinations = slices.map(() => []);
    const check = () => {
      var _a;
      if ((_a = options == null ? void 0 : options.shouldCancel) == null ? void 0 : _a.call(options)) throw new Error("CANCELLED");
    };
    const mergeOverlapping = (items) => {
      const result = [];
      for (const item of items) {
        let cur = __spreadValues({}, item);
        let merged = true;
        while (merged) {
          merged = false;
          for (let i = result.length - 1; i >= 0; i--) {
            const kept = result[i];
            const iw = Math.min(kept.x + kept.width, cur.x + cur.width) - Math.max(kept.x, cur.x);
            const ih = Math.min(kept.y + kept.height, cur.y + cur.height) - Math.max(kept.y, cur.y);
            const curArea = cur.width * cur.height;
            const keptArea = kept.width * kept.height;
            const curCenter = cur.x + cur.width / 2;
            const keptCenter = kept.x + kept.width / 2;
            const centerInside = curCenter >= kept.x && curCenter <= kept.x + kept.width || keptCenter >= cur.x && keptCenter <= cur.x + cur.width;
            const nearDuplicate = iw > 0.5 && ih > 0.5 && (iw * ih >= 0.8 * Math.min(keptArea, curArea) || ih >= 0.75 * Math.min(kept.height, cur.height) && centerInside);
            if (nearDuplicate) {
              const left = Math.min(kept.x, cur.x);
              const top = Math.min(kept.y, cur.y);
              const right = Math.max(kept.x + kept.width, cur.x + cur.width);
              const bottom = Math.max(kept.y + kept.height, cur.y + cur.height);
              cur = { x: rounded2(left), y: rounded2(top), width: rounded2(right - left), height: rounded2(bottom - top) };
              result.splice(i, 1);
              merged = true;
            }
          }
        }
        result.push(cur);
      }
      return result;
    };
    if (!slices.length) return { links, destinations, truncated: captured.length > 0 || capturedDestinations.length > 0 };
    let truncated = false;
    let linkCount = 0;
    let fragmentCount = 0;
    const seenKeys = slices.map(() => /* @__PURE__ */ new Set());
    for (let li = 0; li < captured.length; li++) {
      if ((li & 63) === 0) check();
      const link = captured[li];
      if (linkCount >= MAX_STRUCTURED_LINKS) {
        truncated = true;
        break;
      }
      const fragments = slices.map(() => []);
      for (const fragment of link.fragments) {
        if (![fragment.x, fragment.y, fragment.width, fragment.height].every(Number.isFinite) || fragment.width <= 0 || fragment.height <= 0) continue;
        for (let index = 0; index < slices.length; index++) {
          const slice = slices[index];
          const left = Math.max(0, fragment.x);
          const right = Math.min(sourceWidth, fragment.x + fragment.width);
          const top = Math.max(slice.top, fragment.y);
          const bottom = Math.min(slice.top + slice.height, fragment.y + fragment.height);
          if (right - left < 1 || bottom - top < 1) continue;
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
      fragments.forEach((rawItems, index) => {
        if (!rawItems.length) return;
        const merged = mergeOverlapping(rawItems);
        if (merged.length > MAX_LINK_FRAGMENTS_PER_LINK) truncated = true;
        const items = merged.slice(0, MAX_LINK_FRAGMENTS_PER_LINK);
        if (!items.length) return;
        if (linkCount >= MAX_STRUCTURED_LINKS || links[index].length >= MAX_STRUCTURED_LINKS_PER_PAGE) {
          truncated = true;
          return;
        }
        const key = `${JSON.stringify(link.action)}
${JSON.stringify(items)}`;
        if (seenKeys[index].has(key)) return;
        seenKeys[index].add(key);
        links[index].push({ fragments: items, action: link.action, description: link.description });
        linkCount++;
      });
    }
    let placedDestinations = 0;
    const seenDestinationIds = /* @__PURE__ */ new Set();
    for (let di = 0; di < capturedDestinations.length; di++) {
      if ((di & 63) === 0) check();
      const destination = capturedDestinations[di];
      if (placedDestinations >= MAX_STRUCTURED_DESTINATIONS) {
        truncated = true;
        break;
      }
      if (!destination || typeof destination.id !== "string" || !Number.isFinite(destination.y)) {
        truncated = true;
        continue;
      }
      if (seenDestinationIds.has(destination.id)) continue;
      let index = slices.findIndex((slice) => destination.y >= slice.top && destination.y < slice.top + slice.height);
      if (index < 0) index = destination.y < 0 ? 0 : slices.length - 1;
      if (destinations[index].length >= MAX_STRUCTURED_DESTINATIONS_PER_PAGE) {
        truncated = true;
        continue;
      }
      seenDestinationIds.add(destination.id);
      const y = Math.max(0, Math.min(slices[index].height, destination.y - slices[index].top));
      destinations[index].push({ id: destination.id, y: rounded2(y) });
      placedDestinations++;
    }
    const keptDestinationIds = new Set(destinations.flat().map((destination) => destination.id));
    for (let index = 0; index < links.length; index++) {
      const before = links[index].length;
      links[index] = links[index].filter((link) => link.action.type !== "goto" || keptDestinationIds.has(link.action.destination));
      if (links[index].length !== before) truncated = true;
    }
    return { links, destinations, truncated };
  }
  var URI_ALLOWED_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~:/?#@!$&'()*+,;=[]";
  function toNativeUri(url) {
    if (!["http:", "https:"].includes(url.protocol) || !url.host || url.username || url.password) return null;
    let href = url.href;
    try {
      let out = "";
      for (let i = 0; i < href.length; i++) {
        const code = href.charCodeAt(i);
        const ch = href[i];
        if (ch === "%") {
          if (/^[0-9A-Fa-f]{2}$/.test(href.slice(i + 1, i + 3))) {
            out += href.slice(i, i + 3);
            i += 2;
          } else out += "%25";
          continue;
        }
        if (code < 128 && URI_ALLOWED_CHARS.includes(ch)) {
          out += ch;
          continue;
        }
        const cp = href.codePointAt(i);
        if (cp > 65535) i++;
        if (cp >= 55296 && cp <= 57343) return null;
        out += encodeURIComponent(String.fromCodePoint(cp));
      }
      href = out;
    } catch (e) {
      return null;
    }
    if (!href || href.length > MAX_LINK_URI_CHARS || /[\u0000-\u0020\u007f]/.test(href)) return null;
    return href;
  }
  function cleanLinkDescription(raw) {
    const cleaned = raw.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim();
    let out = "";
    for (const ch of cleaned) {
      if (out.length + ch.length > 500) break;
      out += ch;
    }
    return out;
  }
  function withoutHash(url) {
    const copy = new URL(url.href);
    copy.hash = "";
    return copy.href;
  }
  function collectStructuredLinks(document2, view, sourceWidth, sourceHeight, options = {}) {
    var _a, _b, _c;
    const links = [];
    const destinations = [];
    const destinationTargets = /* @__PURE__ */ new Map();
    let skipped = 0;
    let truncated = false;
    const skippedItems = [];
    const detailCap = Number.isFinite(options.maxSkippedLinkDetails) && options.maxSkippedLinkDetails >= 0 ? Math.floor(options.maxSkippedLinkDetails) : 2e3;
    const noteSkip = (reason, anchorEl) => {
      skipped++;
      if (skippedItems.length >= detailCap) return;
      try {
        const b = anchorEl.getBoundingClientRect();
        const rawLeft = b.left + view.scrollX, rawTop = b.top + view.scrollY;
        const left = Math.max(0, Math.min(Math.max(0, sourceWidth - 1), rawLeft));
        const top = Math.max(0, rawTop);
        const w = Math.min(Math.max(1, sourceWidth - left), Math.max(1, b.width || 1));
        skippedItems.push({ bbox: { x: rounded2(left), y: rounded2(top), width: rounded2(w), height: Math.max(1, rounded2(b.height || 1)) }, reason });
      } catch (e) {
        skippedItems.push({ bbox: { x: 0, y: 0, width: 1, height: 1 }, reason });
      }
    };
    let fragments = 0;
    const documentUrl = new URL(((_a = document2.location) == null ? void 0 : _a.href) || document2.baseURI);
    const anchors = Array.from(document2.querySelectorAll("a[href]"));
    for (const item of anchors) {
      checkpoint2(options);
      const anchor = item;
      if ((_b = options.omitElements) == null ? void 0 : _b.has(anchor)) {
        noteSkip("anchor omitted with overlapping fixed overlay", anchor);
        continue;
      }
      if (options.linkFilter && !options.linkFilter(anchor)) continue;
      if (!visibleTextParent(anchor, view, { ignoreAriaHidden: options.ignoreAriaHidden })) continue;
      const anchorStyle = view.getComputedStyle(anchor);
      if (anchorStyle.pointerEvents === "none" || anchor.getAttribute("aria-disabled") === "true") {
        noteSkip("anchor pointer-events disabled or aria-disabled", anchor);
        continue;
      }
      if (links.length >= MAX_STRUCTURED_LINKS || fragments >= MAX_STRUCTURED_FRAGMENTS) {
        truncated = true;
        break;
      }
      try {
        const raw = ((_c = anchor.getAttribute("href")) == null ? void 0 : _c.trim()) || "";
        if (!raw || Array.from(raw).some((character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127)) {
          noteSkip("empty or control-character href", anchor);
          continue;
        }
        const url = new URL(raw, document2.baseURI);
        let action;
        if (url.hash.length > 1 && withoutHash(url) === withoutHash(documentUrl)) {
          let id;
          try {
            id = decodeURIComponent(url.hash.slice(1));
          } catch (e) {
            noteSkip("malformed fragment percent-encoding", anchor);
            continue;
          }
          const target = document2.getElementById(id) || Array.from(document2.getElementsByName(id))[0];
          if (!target || !visibleTextParent(target, view, { ignoreAriaHidden: options.ignoreAriaHidden })) {
            noteSkip("internal link target missing or not visible", anchor);
            continue;
          }
          let destination = destinationTargets.get(target);
          if (!destination) {
            if (destinations.length >= MAX_STRUCTURED_DESTINATIONS) {
              truncated = true;
              noteSkip("destination budget reached", anchor);
              continue;
            }
            const targetRect = target.getBoundingClientRect();
            if (!Number.isFinite(targetRect.top)) {
              noteSkip("invalid or invisible internal link destination", anchor);
              continue;
            }
            destination = `dest-${destinationTargets.size}`;
            destinationTargets.set(target, destination);
            destinations.push({
              id: destination,
              y: rounded2(Math.max(0, targetRect.top + view.scrollY))
            });
          }
          action = { type: "goto", destination };
        } else {
          const uri = toNativeUri(url);
          if (!uri) {
            noteSkip("unsupported URL scheme, userinfo or unsafe URI", anchor);
            continue;
          }
          action = { type: "uri", uri };
        }
        const clientRects = typeof anchor.getClientRects === "function" ? Array.from(anchor.getClientRects()) : [];
        const rectangles = clientRects.length ? clientRects : [anchor.getBoundingClientRect()];
        const lineFragments = [];
        const addFragment = (fragment) => {
          for (const kept of lineFragments) {
            const contained = fragment.x >= kept.x - 0.5 && fragment.y >= kept.y - 0.5 && fragment.x + fragment.width <= kept.x + kept.width + 0.5 && fragment.y + fragment.height <= kept.y + kept.height + 0.5;
            if (contained) return;
          }
          for (let i = lineFragments.length - 1; i >= 0; i--) {
            const kept = lineFragments[i];
            const keptInside = kept.x >= fragment.x - 0.5 && kept.y >= fragment.y - 0.5 && kept.x + kept.width <= fragment.x + fragment.width + 0.5 && kept.y + kept.height <= fragment.y + fragment.height + 0.5;
            if (keptInside) lineFragments.splice(i, 1);
          }
          lineFragments.push(fragment);
          fragments++;
        };
        for (const rectangle of rectangles) {
          if (![rectangle.left, rectangle.top, rectangle.width, rectangle.height].every(Number.isFinite) || rectangle.width <= 0 || rectangle.height <= 0) continue;
          let left = rectangle.left + view.scrollX;
          let top = rectangle.top + view.scrollY;
          let right = left + rectangle.width;
          let bottom = top + rectangle.height;
          let ancestor = anchor.parentElement;
          while (ancestor) {
            const style = view.getComputedStyle(ancestor);
            const ox = style.overflowX || style.overflow || "";
            const oy = style.overflowY || style.overflow || "";
            const bounds = ancestor.getBoundingClientRect();
            if (bounds.width > 0 && bounds.height > 0) {
              const box = ancestor;
              const layoutW = typeof box.offsetWidth === "number" && box.offsetWidth > 0 ? box.offsetWidth : 0;
              const layoutH = typeof box.offsetHeight === "number" && box.offsetHeight > 0 ? box.offsetHeight : 0;
              const zoomX = layoutW > 0 ? bounds.width / layoutW : 1;
              const zoomY = layoutH > 0 ? bounds.height / layoutH : 1;
              const borderLeft = (Number.parseFloat(style.borderLeftWidth) || 0) * zoomX;
              const borderRight = (Number.parseFloat(style.borderRightWidth) || 0) * zoomX;
              const borderTop = (Number.parseFloat(style.borderTopWidth) || 0) * zoomY;
              const borderBottom = (Number.parseFloat(style.borderBottomWidth) || 0) * zoomY;
              if (ox && ox !== "visible" && !isHorizontalClipShell(view, ancestor)) {
                left = Math.max(left, bounds.left + borderLeft + view.scrollX);
                right = Math.min(right, bounds.right - borderRight + view.scrollX);
              }
              if (oy && oy !== "visible") {
                top = Math.max(top, bounds.top + borderTop + view.scrollY);
                bottom = Math.min(bottom, bounds.bottom - borderBottom + view.scrollY);
              }
            }
            if (ancestor === document2.body) break;
            ancestor = ancestor.parentElement;
          }
          left = Math.max(0, left);
          top = Math.max(0, top);
          right = Math.min(sourceWidth, right);
          bottom = Math.min(sourceHeight, bottom);
          const width = right - left;
          const height = bottom - top;
          if (width < 2 || height < 4) continue;
          if (lineFragments.length >= MAX_LINK_FRAGMENTS_PER_LINK || fragments >= MAX_STRUCTURED_FRAGMENTS) {
            truncated = true;
            break;
          }
          addFragment({ x: rounded2(left), y: rounded2(top), width: rounded2(width), height: rounded2(height) });
        }
        if (!lineFragments.length) {
          noteSkip("no clickable line rectangle inside visible canvas", anchor);
          continue;
        }
        links.push({
          fragments: lineFragments,
          action,
          description: cleanLinkDescription(anchor.getAttribute("aria-label") || anchor.textContent || "")
        });
      } catch (e) {
        noteSkip("link skipped by validation or parse guard", anchor);
      }
    }
    return { links, destinations, skipped, overflowSkippedCount: Math.max(0, skipped - skippedItems.length), truncated, skippedItems };
  }
  function collectLayoutFormFields(document2, options = {}) {
    var _a, _b;
    const view = document2.defaultView;
    const items = [];
    const unsupported = [];
    const textFieldElements = [];
    const itemElements = [];
    let quotaOmittedControls = 0;
    if (!view) return { items, unsupported, textFieldElements, itemElements, quotaOmittedControls };
    const cleanVal = (raw) => String(raw || "").replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").slice(0, 2e3);
    const pushItem = (entry, textEl) => {
      if (items.length >= 2e3) {
        quotaOmittedControls++;
        return;
      }
      items.push(entry);
      itemElements.push(textEl || null);
      if (textEl) textFieldElements.push(textEl);
    };
    const radioGroups = /* @__PURE__ */ new Map();
    const controls = Array.from(document2.querySelectorAll("input,textarea,select"));
    const canvasWidth = Math.max(64, Math.ceil(Math.max(((_a = document2.documentElement) == null ? void 0 : _a.scrollWidth) || 0, ((_b = document2.body) == null ? void 0 : _b.scrollWidth) || 0, view.innerWidth || 390)));
    let index = 0;
    for (const el of controls) {
      checkpoint2(options);
      index++;
      if (el.closest(OWN_UI2) || el.disabled) continue;
      if (el.tagName === "INPUT" && (el.type || "text").toLowerCase() === "hidden") continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: Boolean(options.ignoreAriaHidden) })) continue;
      const r = el.getBoundingClientRect();
      if (!(r.width >= 6 && r.height >= 6)) continue;
      const visBox = visibleElementClipBox(document2, el);
      if (!visBox) {
        const safeX = rounded2(Math.max(0, Math.min(Math.max(0, canvasWidth - 1), r.left + view.scrollX)));
        unsupported.push({
          bbox: { x: safeX, y: Math.max(0, rounded2(r.top + view.scrollY)), width: 1, height: Math.max(1, rounded2(r.height)) },
          reason: "Form control fully clipped by ancestor overflow area; omitted"
        });
        continue;
      }
      const rawLeft = visBox.left + view.scrollX;
      const rawRight = visBox.right + view.scrollX;
      const ix0 = Math.max(0, rawLeft);
      const ix1 = Math.min(canvasWidth, rawRight);
      const docY = visBox.top + view.scrollY;
      const heightCss = Math.max(0, visBox.bottom - visBox.top);
      if (ix1 - ix0 < 0.5) {
        const safeX = rounded2(Math.max(0, Math.min(Math.max(0, canvasWidth - 1), rawLeft)));
        unsupported.push({
          bbox: { x: safeX, y: Math.max(0, rounded2(docY)), width: 1, height: Math.max(1, rounded2(heightCss)) },
          reason: "Form control outside horizontal page bounds; omitted"
        });
        continue;
      }
      const boxX = rounded2(ix0);
      const bbox = {
        x: boxX,
        y: Math.max(0, rounded2(docY)),
        width: Math.min(Math.max(0.5, canvasWidth - boxX), Math.max(0.5, rounded2(ix1 - ix0))),
        height: Math.max(1, Math.round(heightCss))
      };
      const rawName = (el.getAttribute("name") || el.getAttribute("id") || "").replace(/[^A-Za-z0-9_.:-]/g, "_");
      const name = /^[A-Za-z0-9_.:-]{1,128}$/.test(rawName) ? rawName : `field_${index}`;
      const label = cleanSingleLine(el.getAttribute("aria-label") || el.title || "", 200, "");
      const cs = view.getComputedStyle(el);
      const parsedFs = parseFloat(cs.fontSize || "");
      const fsOpt = Number.isFinite(parsedFs) && parsedFs >= 1 && parsedFs <= 512 ? { fontSize: Math.round(parsedFs * 10) / 10 } : {};
      const parsedColor = androidColor(cs.color || "#111111") || "#111111";
      const colorOpt = /^#[0-9a-fA-F]{6}$/.test(parsedColor) ? { color: parsedColor } : {};
      const alignRaw = (cs.textAlign || "").toLowerCase();
      const alignVal = alignRaw === "center" ? "center" : alignRaw === "right" || alignRaw === "end" ? "right" : "left";
      const base = __spreadProps(__spreadValues(__spreadValues(__spreadValues({ name, rect: bbox }, label ? { label } : {}), fsOpt), colorOpt), { align: alignVal });
      if (el.tagName === "SELECT") {
        const sel = el;
        if (sel.multiple) {
          unsupported.push({ bbox, reason: "Multi-select dropdown can hold multiple selected values; visual appearance retained, not exported as single-value dropdown field" });
          continue;
        }
        const opts = [];
        for (const o of Array.from(sel.options || [])) {
          const val = cleanVal(o.value || o.textContent || "").trim().slice(0, 500);
          if (val && !opts.includes(val) && opts.length < 200) opts.push(val);
        }
        const current = cleanVal(sel.value || "");
        if (opts.length > 0 && current && opts.includes(current)) {
          pushItem({ field: __spreadProps(__spreadValues({}, base), { fieldType: "dropdown", value: current, options: opts }), docY, heightCss });
        } else {
          unsupported.push({ bbox, reason: "Dropdown current value is not among safely exportable options; appearance kept, no partial form field emitted" });
        }
      } else if (el.tagName === "TEXTAREA") {
        pushItem({ field: __spreadProps(__spreadValues({}, base), { fieldType: "text", value: cleanVal(el.value || "") }), docY, heightCss }, el);
      } else {
        const input = el;
        const type = (input.type || "text").toLowerCase();
        if (type === "checkbox") {
          pushItem({ field: __spreadProps(__spreadValues({}, base), { fieldType: "checkbox", value: input.checked ? "true" : "false" }), docY, heightCss });
        } else if (type === "radio") {
          const key = input.name || name;
          const existing = radioGroups.get(key);
          if (existing) existing.count++;
          else radioGroups.set(key, { bbox, count: 1 });
        } else if (["text", "search", "email", "url", "tel", "number"].includes(type)) {
          pushItem({ field: __spreadProps(__spreadValues({}, base), { fieldType: "text", value: cleanVal(input.value || "") }), docY, heightCss }, el);
        } else {
          const why = type === "password" ? "Password input value intentionally not exported (privacy)" : type === "file" ? "File picker cannot be reproduced inside PDF" : type === "button" || type === "submit" || type === "reset" ? "Button actions rely on page JS and are not PDF form values" : `input[type=${type}] is outside the supported AcroForm subset`;
          unsupported.push({ bbox, reason: `${why}; visual appearance retained` });
        }
      }
    }
    for (const [key, group] of radioGroups) {
      unsupported.push({
        bbox: group.bbox,
        reason: `Radio group ${cleanSingleLine(key, 60)} (${group.count} options) requires multi-widget shared /V and mutual-exclusion appearance sync; v0.4.0 implements text/checkbox/dropdown AcroForm subset and retains radio visual appearance with explicit UNSUPPORTED_INTERACTION`
      });
    }
    return { items, unsupported, textFieldElements, itemElements, quotaOmittedControls };
  }
  var sharedColorContext;
  var modernColorCache = /* @__PURE__ */ new Map();
  function modernCssColorFallback(input) {
    var _a;
    if (modernColorCache.has(input)) return (_a = modernColorCache.get(input)) != null ? _a : null;
    let result = null;
    try {
      const doc = globalThis.document;
      if (doc) {
        if (sharedColorContext === void 0) {
          const canvas = doc.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          sharedColorContext = canvas.getContext("2d", { willReadFrequently: true });
        }
        const ctx = sharedColorContext;
        if (ctx) {
          ctx.fillStyle = "#010203";
          ctx.fillStyle = input;
          if (ctx.fillStyle === "#010203" && input.replace(/\s+/g, "").toLowerCase() !== "#010203") {
            modernColorCache.set(input, null);
            return null;
          }
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillRect(0, 0, 1, 1);
          const pixels = ctx.getImageData(0, 0, 1, 1).data;
          const alpha = pixels[3];
          if (alpha !== 0) {
            const hex = (n) => n.toString(16).padStart(2, "0");
            const rgb = `${hex(pixels[0])}${hex(pixels[1])}${hex(pixels[2])}`;
            result = (alpha === 255 ? `#${rgb}` : `#${hex(alpha)}${rgb}`).toUpperCase();
          }
        }
      }
    } catch (e) {
      result = null;
    }
    if (modernColorCache.size >= 2048) modernColorCache.clear();
    modernColorCache.set(input, result);
    return result;
  }
  function clipCoordinateFraction(token2, axisSize) {
    const value = token2.trim().toLowerCase();
    if (!value) return null;
    if (value === "0") return 0;
    const percent = /^([+-]?[\d.]+)%$/.exec(value);
    if (percent) return Number.parseFloat(percent[1]) / 100;
    const pixels = /^([+-]?[\d.]+)px$/.exec(value);
    if (pixels) return axisSize > 0 ? Number.parseFloat(pixels[1]) / axisSize : null;
    return null;
  }
  function clipPathIsFullRect(clipPath, width, height) {
    const cp = (clipPath || "").trim().toLowerCase();
    if (!cp || cp === "none") return false;
    if (cp.startsWith("inset(") && cp.endsWith(")")) {
      const inner = cp.slice(6, -1).split(/\s+round\s+/i)[0].trim();
      if (!inner) return true;
      const tokens = inner.split(/\s+/);
      return tokens.length >= 1 && tokens.length <= 4 && tokens.every((token2) => /^[+-]?0(?:\.0+)?(?:px|%|em|rem|vw|vh)?$/.test(token2));
    }
    if (cp.startsWith("polygon(") && cp.endsWith(")")) {
      let inner = cp.slice(8, -1).trim();
      if (/^(nonzero|evenodd)\s*,/.test(inner)) inner = inner.replace(/^(nonzero|evenodd)\s*,/, "").trim();
      const points = splitTopLevelCss(inner, ",");
      if (points.length < 4) return false;
      const corners = /* @__PURE__ */ new Set();
      for (const point of points) {
        const tokens = splitCssSpaceTokens(point.trim());
        if (tokens.length < 2) return false;
        const x = clipCoordinateFraction(tokens[0], width);
        const y = clipCoordinateFraction(tokens[1], height);
        if (x === null || y === null) return false;
        const nx = Math.abs(x) < 0.01 ? "0" : Math.abs(x - 1) < 0.01 ? "1" : null;
        const ny = Math.abs(y) < 0.01 ? "0" : Math.abs(y - 1) < 0.01 ? "1" : null;
        if (nx === null || ny === null) return false;
        corners.add(`${nx}${ny}`);
      }
      return corners.size === 4 && corners.has("00") && corners.has("10") && corners.has("01") && corners.has("11");
    }
    return false;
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
    if (!rgb) return modernCssColorFallback(value.trim());
    const parts = rgb[1].split(/[\s,\/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (part) => {
      const number = Number.parseFloat(part);
      if (!Number.isFinite(number)) return null;
      return Math.round(Math.max(0, Math.min(255, part.endsWith("%") ? number * 255 / 100 : number)));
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
  function decorationTokens(style) {
    const tokens = /* @__PURE__ */ new Set();
    for (const source of [`${style.textDecorationLine || ""}`, `${style.textDecoration || ""}`]) {
      for (const token2 of source.toLowerCase().split(/\s+/)) {
        if (token2 === "underline" || token2 === "line-through") tokens.add(token2);
      }
    }
    return Array.from(tokens);
  }
  function resolvedTextDecoration(element, view) {
    const tokens = /* @__PURE__ */ new Set();
    let color = null;
    let node = element;
    for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
      let style;
      try {
        style = view.getComputedStyle(node);
      } catch (e) {
        break;
      }
      const found = decorationTokens(style);
      if (found.length) {
        for (const token2 of found) tokens.add(token2);
        if (!color) {
          const candidate = `${style.textDecorationColor || ""}`.trim();
          if (candidate && candidate !== "currentcolor") color = candidate;
        }
      }
      const display = `${style.display || ""}`;
      const atomic = /inline-block|inline-flex|inline-grid|inline-table|table|flex|grid|flow-root/i.test(display);
      const outOfFlow = style.float && style.float !== "none" || style.position === "absolute" || style.position === "fixed";
      if (atomic || outOfFlow) break;
    }
    return { line: Array.from(tokens).join(" "), color };
  }
  function splitTopLevelCss(value, separator) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === separator && depth === 0) {
        parts.push(value.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(value.slice(start).trim());
    return parts.filter(Boolean);
  }
  function normalTail(z) {
    const x = Math.abs(z) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    const cdf = 0.5 * (1 + erf);
    return z >= 0 ? 1 - cdf : cdf;
  }
  var SHADOW_RGB = (colorText) => {
    const rgbMatch = /^rgba?\(\s*([^)]*)\)$/i.exec(colorText.trim());
    if (rgbMatch) {
      const parts = rgbMatch[1].split(/[\s,\/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const channels = parts.slice(0, 3).map((part) => Math.max(0, Math.min(255, Math.round(Number.parseFloat(part)))));
      return channels.every(Number.isFinite) ? channels : null;
    }
    const hex = androidColor(colorText);
    if (hex && /^#[0-9a-f]{6}$/i.test(hex)) {
      return [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
    }
    if (hex && /^#[0-9a-f]{8}$/i.test(hex)) {
      return [Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16), Number.parseInt(hex.slice(7, 9), 16)];
    }
    return null;
  };
  function boxShadowRects(style, rect, radius, view) {
    const raw = (style.boxShadow || "").trim();
    if (!raw || raw === "none") return [];
    const output = [];
    let count = 0;
    for (const shadow of splitTopLevelCss(raw, ",")) {
      if (count >= 4) break;
      if (/\binset\b/i.test(shadow)) continue;
      const colorMatch = /(rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8})/i.exec(shadow);
      if (!colorMatch) continue;
      const colorText = colorMatch[1];
      const alpha = shadowColorAlpha(colorText);
      if (!alpha || alpha <= 0) continue;
      const rgb = SHADOW_RGB(colorText);
      if (!rgb) continue;
      const numbers = (shadow.replace(colorText, " ").match(/-?(?:\d+\.?\d*|\.\d+)(?:px)?/g) || []).map((value) => Number.parseFloat(value)).filter(Number.isFinite);
      if (numbers.length < 2) continue;
      const offsetX = numbers[0] || 0;
      const offsetY = numbers[1] || 0;
      const blur = Math.max(0, Math.min(40, numbers[2] || 0));
      const spread = Math.max(-20, Math.min(24, numbers[3] || 0));
      if (Math.abs(offsetX) > 240 || Math.abs(offsetY) > 240) continue;
      count++;
      const baseX = rect.left + view.scrollX + offsetX;
      const baseY = rect.top + view.scrollY + offsetY;
      const sharp = blur < 0.5;
      if (sharp) {
        const fill = androidColor(`rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`);
        if (!fill) continue;
        output.push({
          type: "rect",
          x: rounded2(baseX - spread),
          y: rounded2(baseY - spread),
          width: rounded2(rect.width + 2 * spread),
          height: rounded2(rect.height + 2 * spread),
          fill,
          radius: Math.max(0, radius + spread)
        });
        continue;
      }
      const sigma = blur / 2;
      const extent = Math.max(0, spread) + blur * 0.9;
      const bands = Math.max(2, Math.min(8, Math.ceil(extent / 3)));
      const band = extent / bands;
      for (let k = 0; k < bands; k++) {
        const distance = (k + 0.5) * band;
        const tail = normalTail((distance - spread) / sigma);
        const alphaByte = Math.round(alpha * tail * 255);
        if (alphaByte < 1) continue;
        const stroke = androidColor(`rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alphaByte / 255})`);
        if (!stroke) continue;
        output.push({
          type: "rect",
          x: rounded2(baseX - distance),
          y: rounded2(baseY - distance),
          width: rounded2(rect.width + 2 * distance),
          height: rounded2(rect.height + 2 * distance),
          stroke,
          strokeWidth: rounded2(band),
          radius: Math.max(0, radius + distance)
        });
      }
    }
    return output;
  }
  function decoration(element, style, rect, view, includeFill = true) {
    const x = rect.left + view.scrollX;
    const y = rect.top + view.scrollY;
    const base = { x: rounded2(x), y: rounded2(y), width: rounded2(rect.width), height: rounded2(rect.height) };
    const fill = includeFill ? androidColor(style.backgroundColor) : null;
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
  function parseCssColorRgba(raw) {
    const value = raw.trim();
    if (!value) return null;
    if (/^transparent$/i.test(value)) return { r: 0, g: 0, b: 0, a: 0 };
    const hex = /^#([0-9a-f]{3,8})$/i.exec(value);
    if (hex) {
      const h = hex[1];
      if (h.length === 3 || h.length === 4) {
        return {
          r: Number.parseInt(h[0] + h[0], 16),
          g: Number.parseInt(h[1] + h[1], 16),
          b: Number.parseInt(h[2] + h[2], 16),
          a: h.length === 4 ? Number.parseInt(h[3] + h[3], 16) / 255 : 1
        };
      }
      if (h.length === 6 || h.length === 8) {
        return {
          r: Number.parseInt(h.slice(0, 2), 16),
          g: Number.parseInt(h.slice(2, 4), 16),
          b: Number.parseInt(h.slice(4, 6), 16),
          a: h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1
        };
      }
      return null;
    }
    const rgb = /^rgba?\(\s*([^)]*)\)$/i.exec(value);
    if (rgb) {
      const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const channel = (part) => {
        const number = Number.parseFloat(part);
        if (!Number.isFinite(number)) return null;
        return Math.max(0, Math.min(255, part.endsWith("%") ? number * 255 / 100 : number));
      };
      const channels = parts.slice(0, 3).map(channel);
      if (channels.some((channel2) => channel2 === null)) return null;
      let a = 1;
      if (parts.length >= 4) {
        const parsed = Number.parseFloat(parts[3]);
        if (!Number.isFinite(parsed)) return null;
        a = Math.max(0, Math.min(1, parts[3].endsWith("%") ? parsed / 100 : parsed));
      }
      return { r: channels[0], g: channels[1], b: channels[2], a };
    }
    const android = androidColor(value);
    if (!android) return null;
    if (android.length === 7) {
      return {
        r: Number.parseInt(android.slice(1, 3), 16),
        g: Number.parseInt(android.slice(3, 5), 16),
        b: Number.parseInt(android.slice(5, 7), 16),
        a: 1
      };
    }
    if (android.length === 9) {
      return {
        r: Number.parseInt(android.slice(3, 5), 16),
        g: Number.parseInt(android.slice(5, 7), 16),
        b: Number.parseInt(android.slice(7, 9), 16),
        a: Number.parseInt(android.slice(1, 3), 16) / 255
      };
    }
    return null;
  }
  function gradientColorHex(color) {
    const channel = (value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
    const alphaByte = Math.round(Math.max(0, Math.min(1, color.a)) * 255);
    if (alphaByte <= 0) return "#00000000";
    if (alphaByte >= 255) return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`.toUpperCase();
    return `#${channel(alphaByte)}${channel(color.r)}${channel(color.g)}${channel(color.b)}`.toUpperCase();
  }
  function splitCssSpaceTokens(value) {
    const tokens = [];
    let depth = 0;
    let start = -1;
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      if (depth === 0 && /\s/.test(ch)) {
        if (start >= 0) {
          tokens.push(value.slice(start, i));
          start = -1;
        }
      } else if (start < 0) start = i;
    }
    if (start >= 0) tokens.push(value.slice(start));
    return tokens;
  }
  function gradientStopPosition(token2, lineLength) {
    const t = token2.trim();
    if (!t) return null;
    if (t === "0") return 0;
    let match = /^calc\(\s*([+-]?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)$/i.exec(t);
    if (match) return lineLength * Number.parseFloat(match[1]) / 100 + (match[2] === "-" ? -1 : 1) * Number.parseFloat(match[3]);
    match = /^([+-]?[\d.]+)%$/.exec(t);
    if (match) return lineLength * Number.parseFloat(match[1]) / 100;
    match = /^([+-]?[\d.]+)px$/i.exec(t);
    if (match) return Number.parseFloat(match[1]);
    return null;
  }
  function parseLinearGradientDirection(token2, boxWidth, boxHeight) {
    const t = token2.trim().toLowerCase();
    if (t.startsWith("to ")) {
      const sides = t.slice(3).split(/\s+/).filter(Boolean);
      if (sides.length === 0 || sides.length > 2) return null;
      const set = new Set(sides);
      if (set.size !== sides.length) return null;
      if (sides.some((side) => !["top", "bottom", "left", "right"].includes(side))) return null;
      if (sides.length === 1) {
        if (set.has("top")) return 0;
        if (set.has("right")) return 90;
        if (set.has("bottom")) return 180;
        return 270;
      }
      const vertical = set.has("top") ? "top" : set.has("bottom") ? "bottom" : null;
      const horizontal = set.has("left") ? "left" : set.has("right") ? "right" : null;
      if (!vertical || !horizontal) return null;
      const width = Math.max(1e-6, boxWidth), height = Math.max(1e-6, boxHeight);
      const corner = Math.atan2(width, height) * 180 / Math.PI;
      if (vertical === "top" && horizontal === "right") return corner;
      if (vertical === "bottom" && horizontal === "right") return 180 - corner;
      if (vertical === "bottom" && horizontal === "left") return 180 + corner;
      return 360 - corner;
    }
    const angle = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|rad|grad|turn)$/.exec(t);
    if (!angle) return null;
    const number = Number.parseFloat(angle[1]);
    let deg = number;
    if (angle[2] === "rad") deg = number * 180 / Math.PI;
    else if (angle[2] === "grad") deg = number * 0.9;
    else if (angle[2] === "turn") deg = number * 360;
    return (deg % 360 + 360) % 360;
  }
  function parseGradientStopPart(part, lineLength) {
    const tokens = splitCssSpaceTokens(part.trim());
    if (!tokens.length) return null;
    const color = parseCssColorRgba(tokens[0]);
    if (!color) return null;
    const positions = [];
    for (const token2 of tokens.slice(1)) {
      const pos = gradientStopPosition(token2, lineLength);
      if (pos === null || !Number.isFinite(pos)) return null;
      positions.push(pos);
    }
    if (positions.length > 2) return null;
    if (!positions.length) return [{ pos: null, color }];
    return positions.map((pos) => ({ pos, color }));
  }
  function parseLinearGradientLayer(rawLayer, boxWidth, boxHeight) {
    var _a, _b, _c;
    const layer = rawLayer.trim();
    if (!/^linear-gradient\(/i.test(layer)) return null;
    if (/\sin\s+[a-z0-9-]+/i.test(layer)) return null;
    let depth = 0;
    let closeAt = -1;
    for (let i = 0; i < layer.length; i++) {
      if (layer[i] === "(") depth++;
      else if (layer[i] === ")") {
        depth--;
        if (depth === 0) {
          closeAt = i;
          break;
        }
      }
      if (depth < 0) return null;
    }
    if (closeAt !== layer.length - 1) return null;
    const inner = layer.slice(layer.indexOf("(") + 1, closeAt);
    const args = splitTopLevelCss(inner, ",");
    if (args.length < 2) return null;
    let angleDeg = 180;
    let stopArgs = args;
    const first = args[0].trim();
    if (/^to\s+/i.test(first) || /^[+-]?(?:\d+\.?\d*|\.\d+)(deg|rad|grad|turn)$/i.test(first)) {
      const parsed = parseLinearGradientDirection(first, boxWidth, boxHeight);
      if (parsed === null) return null;
      angleDeg = parsed;
      stopArgs = args.slice(1);
    }
    if (!stopArgs.length) return null;
    const rad = angleDeg * Math.PI / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const lineLength = Math.max(1e-6, Math.abs(boxWidth * dx) + Math.abs(boxHeight * dy));
    const rawStops = [];
    for (const arg of stopArgs) {
      const parsed = parseGradientStopPart(arg, lineLength);
      if (!parsed) return null;
      rawStops.push(...parsed);
    }
    if (!rawStops.length) return null;
    if (rawStops.length === 1) {
      const color = rawStops[0].color;
      return { angleDeg, lineLength, stops: [{ pos: 0, color }, { pos: lineLength, color }] };
    }
    if (rawStops[0].pos === null) rawStops[0].pos = 0;
    if (rawStops[rawStops.length - 1].pos === null) rawStops[rawStops.length - 1].pos = lineLength;
    for (let i = 1; i < rawStops.length; i++) {
      if (rawStops[i].pos !== null) continue;
      let j = i;
      while (j < rawStops.length && rawStops[j].pos === null) j++;
      const left = rawStops[i - 1].pos;
      const right = (_b = (_a = rawStops[j]) == null ? void 0 : _a.pos) != null ? _b : lineLength;
      const count = j - i + 1;
      for (let k = i; k < j; k++) rawStops[k].pos = left + (right - left) * (k - i + 1) / count;
      i = j - 1;
    }
    const stops = [];
    let previous = Number.NEGATIVE_INFINITY;
    for (const stop of rawStops) {
      const pos = Math.max(previous, (_c = stop.pos) != null ? _c : 0);
      stops.push({ pos, color: stop.color });
      previous = pos;
    }
    return { angleDeg, lineLength, stops };
  }
  function sampleLinearGradient(spec, position) {
    const stops = spec.stops;
    if (!stops.length) return { r: 0, g: 0, b: 0, a: 0 };
    if (position <= stops[0].pos) return stops[0].color;
    const last = stops[stops.length - 1];
    if (position >= last.pos) return last.color;
    for (let i = 1; i < stops.length; i++) {
      const right = stops[i];
      if (position > right.pos) continue;
      const left = stops[i - 1];
      if (right.pos <= left.pos + 1e-9) return right.color;
      const t = (position - left.pos) / (right.pos - left.pos);
      const aL = left.color.a, aR = right.color.a;
      const a = aL + (aR - aL) * t;
      if (a <= 1e-9) return { r: 0, g: 0, b: 0, a: 0 };
      const mix = (cl, cr) => (cl * aL * (1 - t) + cr * aR * t) / a;
      return {
        r: mix(left.color.r, right.color.r),
        g: mix(left.color.g, right.color.g),
        b: mix(left.color.b, right.color.b),
        a
      };
    }
    return last.color;
  }
  function splitStyleLayers(value) {
    const raw = `${value || ""}`.trim();
    if (!raw) return [];
    return splitTopLevelCss(raw, ",").map((part) => part.trim().toLowerCase());
  }
  function styleLayerValue(values, index, fallback) {
    if (!values.length) return fallback;
    return values[index % values.length] || fallback;
  }
  function gradientStopsAreSolid(spec) {
    if (spec.stops.length < 2) return true;
    const first = spec.stops[0].color;
    return spec.stops.every((stop) => Math.abs(stop.color.r - first.r) < 0.01 && Math.abs(stop.color.g - first.g) < 0.01 && Math.abs(stop.color.b - first.b) < 0.01 && Math.abs(stop.color.a - first.a) < 0.01);
  }
  function linearGradientRects(backgroundImage, rect, style, view, clip) {
    var _a;
    const raw = (backgroundImage || "").trim();
    if (!raw || raw === "none") return null;
    const layers = splitTopLevelCss(raw, ",");
    if (!layers.length || layers.length > 8) return null;
    if (layers.some((layer) => !/^linear-gradient\(/i.test(layer.trim()))) return null;
    const width = rect.width, height = rect.height;
    if (!(width > 0 && height > 0)) return null;
    const styleAny = style;
    const clips = splitStyleLayers(style.backgroundClip);
    const sizes = splitStyleLayers(style.backgroundSize);
    const positions = splitStyleLayers(style.backgroundPosition);
    const blends = splitStyleLayers(styleAny.backgroundBlendMode);
    const borderTop = Math.max(0, Number.parseFloat(style.borderTopWidth) || 0);
    const borderRight = Math.max(0, Number.parseFloat(style.borderRightWidth) || 0);
    const borderBottom = Math.max(0, Number.parseFloat(style.borderBottomWidth) || 0);
    const borderLeft = Math.max(0, Number.parseFloat(style.borderLeftWidth) || 0);
    const paddingTop = Math.max(0, Number.parseFloat(style.paddingTop) || 0);
    const paddingRight = Math.max(0, Number.parseFloat(style.paddingRight) || 0);
    const paddingBottom = Math.max(0, Number.parseFloat(style.paddingBottom) || 0);
    const paddingLeft = Math.max(0, Number.parseFloat(style.paddingLeft) || 0);
    const x0 = rect.left + view.scrollX;
    const y0 = rect.top + view.scrollY;
    const outerRadius = Math.min(Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0), Math.min(width, height) / 2);
    const output = [];
    for (let layerIndex = layers.length - 1; layerIndex >= 0; layerIndex--) {
      const clipKind = styleLayerValue(clips, layerIndex, "border-box");
      const sizeValue = styleLayerValue(sizes, layerIndex, "auto");
      const positionValue = styleLayerValue(positions, layerIndex, "0% 0%");
      const blendValue = styleLayerValue(blends, layerIndex, "normal");
      if (!["border-box", "padding-box", "content-box"].includes(clipKind)) return null;
      if (sizeValue && !["auto", "auto auto", "100% 100%"].includes(sizeValue)) return null;
      if (positionValue && !["0% 0%", "0px 0px", "0% 0px", "0px 0%"].includes(positionValue)) return null;
      if (blendValue && blendValue !== "normal") return null;
      let insetLeft = 0, insetTop = 0, insetRight = 0, insetBottom = 0;
      if (clipKind !== "border-box") {
        insetLeft += borderLeft;
        insetTop += borderTop;
        insetRight += borderRight;
        insetBottom += borderBottom;
      }
      if (clipKind === "content-box") {
        insetLeft += paddingLeft;
        insetTop += paddingTop;
        insetRight += paddingRight;
        insetBottom += paddingBottom;
      }
      const bx0 = x0 + insetLeft;
      const by0 = y0 + insetTop;
      const bw = width - insetLeft - insetRight;
      const bh = height - insetTop - insetBottom;
      if (!(bw > 0 && bh > 0)) continue;
      const spec = parseLinearGradientLayer(layers[layerIndex], bw, bh);
      if (!spec) return null;
      const radius = Math.min(Math.max(0, outerRadius - Math.max(insetLeft, insetTop, insetRight, insetBottom)), Math.min(bw, bh) / 2);
      if (gradientStopsAreSolid(spec)) {
        const color = (_a = spec.stops[0]) == null ? void 0 : _a.color;
        if (!color || color.a <= 1e-6) continue;
        const solid = {
          type: "rect",
          x: rounded2(bx0),
          y: rounded2(by0),
          width: rounded2(bw),
          height: rounded2(bh),
          fill: gradientColorHex(color),
          radius
        };
        const clipped = clampStructuredRect(solid, clip);
        if (clipped) output.push(clipped);
        continue;
      }
      const rad = spec.angleDeg * Math.PI / 180;
      const dx = Math.sin(rad), dy = -Math.cos(rad);
      const cx = bx0 + bw / 2, cy = by0 + bh / 2;
      const sample = (px, py) => gradientColorHex(
        sampleLinearGradient(spec, spec.lineLength / 2 + (px - cx) * dx + (py - cy) * dy)
      );
      const cornerInset = (distance) => {
        if (radius <= 0 || distance >= radius) return 0;
        const d = Math.max(0, radius - Math.max(0, distance));
        return radius - Math.sqrt(Math.max(0, radius * radius - d * d));
      };
      const pushBand = (x1, y1, x2, y2) => {
        if (x2 - x1 < 0.05 || y2 - y1 < 0.05) return;
        const band = {
          type: "rect",
          x: rounded2(x1),
          y: rounded2(y1),
          width: rounded2(x2 - x1),
          height: rounded2(y2 - y1),
          fill: sample((x1 + x2) / 2, (y1 + y2) / 2),
          radius: 0
        };
        const clipped = clampStructuredRect(band, clip);
        if (clipped) output.push(clipped);
      };
      const axis = Math.abs(dx) <= 1e-6 ? "vertical" : Math.abs(dy) <= 1e-6 ? "horizontal" : "diagonal";
      if (axis === "vertical") {
        const bands = Math.max(2, Math.min(64, Math.ceil(bh / 4)));
        const step = bh / bands;
        for (let i = 0; i < bands; i++) {
          const ry0 = i * step, ry1 = (i + 1) * step;
          const inset = radius > 0 ? Math.max(cornerInset(ry0), cornerInset(bh - ry1)) : 0;
          pushBand(bx0 + inset, by0 + ry0, bx0 + bw - inset, by0 + ry1);
        }
        continue;
      }
      if (axis === "horizontal") {
        const bands = Math.max(2, Math.min(64, Math.ceil(bw / 4)));
        const step = bw / bands;
        for (let i = 0; i < bands; i++) {
          const rx0 = i * step, rx1 = (i + 1) * step;
          const inset = radius > 0 ? Math.max(cornerInset(rx0), cornerInset(bw - rx1)) : 0;
          pushBand(bx0 + rx0, by0 + inset, bx0 + rx1, by0 + bh - inset);
        }
        continue;
      }
      const cellSize = Math.max(6, Math.sqrt(bw * bh / 120));
      let cols = Math.max(1, Math.min(24, Math.ceil(bw / cellSize)));
      let rows = Math.max(1, Math.min(24, Math.ceil(bh / cellSize)));
      while (cols * rows > 144) {
        if (cols >= rows && cols > 1) cols--;
        else if (rows > 1) rows--;
        else break;
      }
      const cw = bw / cols, ch = bh / rows;
      for (let r = 0; r < rows; r++) {
        const ry0 = r * ch, ry1 = (r + 1) * ch;
        for (let c = 0; c < cols; c++) {
          const rx0 = c * cw, rx1 = (c + 1) * cw;
          let lx0 = rx0, lx1 = rx1, ly0 = ry0, ly1 = ry1;
          if (radius > 0) {
            if (rx0 < radius) lx0 = Math.max(lx0, Math.max(cornerInset(ry0), cornerInset(bh - ry1)));
            if (rx1 > bw - radius) lx1 = Math.min(lx1, bw - Math.max(cornerInset(ry0), cornerInset(bh - ry1)));
            if (ry0 < radius) ly0 = Math.max(ly0, Math.max(cornerInset(rx0), cornerInset(bw - rx1)));
            if (ry1 > bh - radius) ly1 = Math.min(ly1, bh - Math.max(cornerInset(rx0), cornerInset(bw - rx1)));
          }
          pushBand(bx0 + lx0, by0 + ly0, bx0 + lx1, by0 + ly1);
        }
      }
    }
    return output;
  }
  function imageFit(style) {
    return style.objectFit === "cover" || style.objectFit === "contain" ? style.objectFit : "fill";
  }
  function isInFixedTree(element, view) {
    let current = element;
    while (current) {
      if (view.getComputedStyle(current).position === "fixed") return true;
      if (current === element.ownerDocument.body) break;
      current = current.parentElement;
    }
    return false;
  }
  function collectCardKeepSpans(document2, view, sourceWidth, sourceHeight, idealHeight, options = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
    const spans = [];
    const add = (el, rect, atomic = false) => {
      const top = Math.max(0, Math.min(sourceHeight, rect.top + view.scrollY));
      const bottom = Math.max(0, Math.min(sourceHeight, rect.bottom + view.scrollY));
      if (bottom - top >= 44) spans.push(__spreadValues({ top: rounded2(top), bottom: rounded2(bottom) }, atomic ? { atomic: true } : {}));
    };
    const thumbnailHosts = /* @__PURE__ */ new Set();
    const candidates = Array.from(document2.body.querySelectorAll("a[href], article, li")).slice(0, 4e3);
    for (const el of candidates) {
      checkpoint2(options);
      if (((_a = options.omitElements) == null ? void 0 : _a.has(el)) || el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: options.ignoreAriaHidden }) || isInFixedTree(el, view)) continue;
      const rect = el.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.height >= 44 && rect.height <= idealHeight * 0.85)) continue;
      if (el.querySelector("article") || el.tagName === "LI" && el.querySelector("ul, ol")) continue;
      if (el.querySelectorAll("img").length > 12) continue;
      const imgs = Array.from(el.querySelectorAll("img, video")).slice(0, 16);
      const hasThumbnail = imgs.some((img) => {
        const ir = img.getBoundingClientRect();
        return ir.width >= 32 && ir.height >= 32 && ir.width * ir.height >= 4096;
      });
      if (!hasThumbnail) continue;
      if ((el.textContent || "").replace(/\s+/g, "").length < 2) continue;
      add(el, rect);
      thumbnailHosts.add(el);
    }
    const chromeCards = [];
    const all = Array.from(document2.body.querySelectorAll("*"));
    const limit = Math.min(all.length, 12e3);
    for (let index = 0; index < limit; index++) {
      if (index % 100 === 0) checkpoint2(options);
      const el = all[index];
      if (thumbnailHosts.has(el) || ((_b = options.omitElements) == null ? void 0 : _b.has(el)) || el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      if (/^(IMG|VIDEO|SVG|CANVAS|IFRAME|OBJECT|EMBED|INPUT|TEXTAREA|SELECT|BUTTON|P|SPAN|A|LI|UL|OL|H[1-6]|BR|HR|TABLE|TR|TD|TH)$/.test(el.tagName)) continue;
      const rect = el.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.width <= sourceWidth + 1 && rect.height >= 44 && rect.height <= idealHeight * 0.85)) continue;
      if (isInFixedTree(el, view)) continue;
      const style = view.getComputedStyle(el);
      if (!style || style.display === "inline" || style.display === "contents" || style.display === "none") continue;
      if (style.position === "fixed" || style.position === "sticky") continue;
      const fill = androidColor(style.backgroundColor);
      const borderWidth = ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"].reduce((sum, key) => sum + Math.max(0, Number.parseFloat(style[key]) || 0), 0);
      const shadow = Boolean(style.boxShadow && style.boxShadow !== "none");
      const radius = Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0);
      const chrome = (fill ? 1 : 0) + (borderWidth > 0 ? 1 : 0) + (shadow ? 1 : 0) + (radius >= 4 ? 1 : 0);
      if (chrome < 2) continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: options.ignoreAriaHidden })) continue;
      if ((el.textContent || "").replace(/\s+/g, "").length < 2) continue;
      chromeCards.push({ el, rect });
    }
    for (const outer of chromeCards) {
      if (chromeCards.some((inner) => inner !== outer && outer.el.contains(inner.el))) continue;
      add(outer.el, outer.rect);
    }
    const items = Array.from(document2.body.querySelectorAll("li, dd, dt")).slice(0, 2e3);
    for (const el of items) {
      checkpoint2(options);
      if (((_c = options.omitElements) == null ? void 0 : _c.has(el)) || el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      if (el.querySelector("ul, ol")) continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: options.ignoreAriaHidden }) || isInFixedTree(el, view)) continue;
      const rect = el.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.height >= 24 && rect.height <= idealHeight * 0.3)) continue;
      if ((el.textContent || "").replace(/\s+/g, "").length < 2) continue;
      add(el, rect);
    }
    const firstTextLineBottom = (el) => {
      const textWalker = document2.createTreeWalker(
        el,
        4
        /* text */
      );
      let node = textWalker.nextNode();
      for (let guard = 0; node && guard < 80; guard++, node = textWalker.nextNode()) {
        const textNode = node;
        if (!(textNode.textContent || "").trim()) continue;
        try {
          const range = document2.createRange();
          range.selectNodeContents(textNode);
          const box = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)[0];
          if (box) return box.bottom + view.scrollY;
        } catch (e) {
        }
        return null;
      }
      return null;
    };
    const headingNodes = Array.from(document2.body.querySelectorAll("h1, h2, h3, h4, h5, h6")).slice(0, 500);
    for (const heading of headingNodes) {
      checkpoint2(options);
      if (((_d = options.omitElements) == null ? void 0 : _d.has(heading)) || heading.matches(OWN_UI2) || heading.closest(OWN_UI2)) continue;
      if (isInFixedTree(heading, view)) continue;
      const headingRect = heading.getBoundingClientRect();
      if (!(headingRect.width >= 40 && headingRect.height >= 12)) continue;
      let headingStyle = null;
      try {
        headingStyle = view.getComputedStyle(heading);
      } catch (e) {
        headingStyle = null;
      }
      if (headingStyle && (headingStyle.display === "none" || headingStyle.visibility === "hidden")) continue;
      const headingTop = headingRect.top + view.scrollY;
      const headingBottom = headingRect.bottom + view.scrollY;
      let unit = heading;
      let top = headingTop;
      let bottom = headingBottom;
      let node = heading.parentElement;
      for (let depth = 0; node && node !== document2.body && depth < 5; depth++, node = node.parentElement) {
        const rect = node.getBoundingClientRect();
        const nodeTop = rect.top + view.scrollY;
        const nodeBottom = rect.bottom + view.scrollY;
        const nodeHeight = nodeBottom - nodeTop;
        if (!(rect.width >= 40 && rect.width <= sourceWidth + 1)) break;
        if (nodeTop < headingTop - 140 || nodeHeight > Math.min(idealHeight * 0.6, 560)) break;
        if (nodeBottom < headingBottom - 1) break;
        if ((node.textContent || "").replace(/\s+/g, " ").trim().length > 600) break;
        const nodeStyle = view.getComputedStyle(node);
        if (nodeStyle.display === "inline" || nodeStyle.display === "contents") break;
        unit = node;
        top = nodeTop;
        bottom = nodeBottom;
      }
      const unitHeight = bottom - top;
      if (unit === heading || bottom - headingBottom < 12 || unitHeight < 44) {
        const prev = heading.previousElementSibling;
        if (prev) {
          const prevRect = prev.getBoundingClientRect();
          const gap = headingRect.top - prevRect.bottom;
          const label = (prev.textContent || "").replace(/\s+/g, "");
          if (prevRect.height >= 8 && prevRect.height <= 48 && label.length >= 1 && label.length <= 24 && gap >= -4 && gap <= 28) {
            top = Math.min(top, prevRect.top + view.scrollY);
          }
        }
        const anchorBottom = bottom - view.scrollY;
        let next = unit.nextElementSibling;
        for (let guard = 0; next && guard < 6 && !(next.textContent || "").trim(); guard++) next = next.nextElementSibling;
        if (next) {
          const nextRect = next.getBoundingClientRect();
          const gap = nextRect.top - anchorBottom;
          const firstLine = firstTextLineBottom(next);
          if (nextRect.height > 0 && gap >= -4 && gap <= 40 && firstLine !== null) {
            bottom = Math.max(bottom, Math.min(firstLine, nextRect.bottom + view.scrollY));
          }
        }
      }
      if (bottom - top >= 44) {
        spans.push({ top: rounded2(Math.max(0, top)), bottom: rounded2(Math.min(sourceHeight, bottom)) });
      }
    }
    const lists = Array.from(document2.body.querySelectorAll("ul, ol")).slice(0, 600);
    for (const list of lists) {
      checkpoint2(options);
      if (((_e = options.omitElements) == null ? void 0 : _e.has(list)) || list.matches(OWN_UI2) || list.closest(OWN_UI2)) continue;
      if (isInFixedTree(list, view)) continue;
      const listItems = Array.from(list.children).filter((child) => /^(LI|DD|DT)$/.test(child.tagName.toUpperCase()) && (child.textContent || "").trim().length > 0);
      if (listItems.length < 3) continue;
      if (listItems.some((item) => item.querySelector("ul, ol"))) continue;
      const rect = list.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.1 && rect.width <= sourceWidth * 0.45)) continue;
      if (!(rect.height >= 44 && rect.height <= idealHeight * 0.85)) continue;
      const listStyle = view.getComputedStyle(list);
      if (listStyle.display === "none" || listStyle.visibility === "hidden") continue;
      if ((list.textContent || "").replace(/\s+/g, "").length > 400) continue;
      let target = list;
      const parent = list.parentElement;
      if (parent && parent !== document2.body && parent !== document2.documentElement && parent.children.length <= 3) {
        const parentRect = parent.getBoundingClientRect();
        const heading = Array.from(parent.children).find((child) => child !== list && /^H[1-6]$/.test(child.tagName));
        if (heading && parentRect.width >= sourceWidth * 0.1 && parentRect.width <= sourceWidth * 0.45 && parentRect.height >= 44 && parentRect.height <= idealHeight * 0.85 && (parent.textContent || "").replace(/\s+/g, "").length <= 400) target = parent;
      }
      add(target, target.getBoundingClientRect());
    }
    const firstVisibleChild = (child, parent) => {
      for (const sib of Array.from(parent.children)) {
        if (sib === child) return true;
        if (/^(SCRIPT|STYLE|TEMPLATE|LINK|META)$/i.test(sib.tagName)) continue;
        const style = view.getComputedStyle(sib);
        if (!style || style.display === "none" || style.visibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) continue;
        const box = sib.getBoundingClientRect();
        if (box.width < 1 || box.height < 1) continue;
        return false;
      }
      return false;
    };
    const expandRowBox = (el, rect) => {
      let boxTop = rect.top;
      let boxBottom = rect.bottom;
      const visuals = Array.from(el.querySelectorAll("img, svg, canvas, video, picture, [class*='marker'], [class*='icon'], [class*='flair']")).slice(0, 24);
      for (const node of visuals) {
        const box = node.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) continue;
        if (box.bottom < rect.top || box.top > rect.bottom) continue;
        if (box.top < rect.top - 40) continue;
        boxTop = Math.min(boxTop, box.top);
        boxBottom = Math.max(boxBottom, box.bottom);
      }
      let current = el;
      for (let depth = 0; depth < 4 && current && current.parentElement; depth++) {
        const anc = current.parentElement;
        if (!anc || anc === document2.body || anc === document2.documentElement) break;
        if (!firstVisibleChild(current, anc)) break;
        const ancRect = anc.getBoundingClientRect();
        if (ancRect.width < sourceWidth * 0.18 || ancRect.height < 44 || ancRect.height > sourceHeight) break;
        const style = view.getComputedStyle(anc);
        const hasFill = Boolean(androidColor(style.backgroundColor));
        const radius = Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0);
        const shadow = Boolean(style.boxShadow && style.boxShadow !== "none");
        if (hasFill || radius >= 4 || shadow) {
          boxTop = Math.min(boxTop, ancRect.top);
          boxBottom = Math.max(boxBottom, ancRect.bottom);
          break;
        }
        current = anc;
      }
      if (boxTop < rect.top) boxTop -= 2;
      if (boxBottom > rect.bottom) boxBottom += 2;
      return { top: boxTop, bottom: boxBottom };
    };
    const rows = Array.from(document2.body.querySelectorAll("div, section")).slice(0, 4e3);
    for (const el of rows) {
      checkpoint2(options);
      if (((_f = options.omitElements) == null ? void 0 : _f.has(el)) || el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      if (el.querySelector("article")) continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: options.ignoreAriaHidden }) || isInFixedTree(el, view)) continue;
      const parent = el.parentElement;
      if (!parent) continue;
      const cls = typeof el.className === "string" ? el.className.trim() : "";
      if (!cls) continue;
      let sameSiblings = 0;
      for (const sib of Array.from(parent.children)) {
        if (sib === el || sib.tagName !== el.tagName) continue;
        if (typeof sib.className === "string" && sib.className.trim() === cls) sameSiblings++;
      }
      if (sameSiblings < 1) continue;
      const rect = el.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.width <= sourceWidth + 1 && rect.height >= 24 && rect.height <= idealHeight * 0.35)) continue;
      const textLength = (el.textContent || "").replace(/\s+/g, "").length;
      if (textLength < 2 || textLength > 600) continue;
      const media = Array.from(el.querySelectorAll("img, svg, canvas, video, picture")).slice(0, 8).some((node) => {
        const box = node.getBoundingClientRect();
        return box.width >= 12 && box.height >= 12;
      });
      const iconMark = Boolean(el.querySelector("[data-icon], [class*='icon'], [class*='marker'], [class*='flair']"));
      if (!media && !iconMark) continue;
      const expanded = expandRowBox(el, rect);
      add(el, { top: expanded.top, bottom: expanded.bottom });
    }
    const footers = Array.from(document2.body.querySelectorAll("footer, [role='contentinfo']")).slice(0, 6);
    for (const footer of footers) {
      checkpoint2(options);
      if (((_g = options.omitElements) == null ? void 0 : _g.has(footer)) || footer.matches(OWN_UI2) || footer.closest(OWN_UI2)) continue;
      if (!visibleTextParent(footer, view, { ignoreAriaHidden: options.ignoreAriaHidden }) || isInFixedTree(footer, view)) continue;
      const rect = footer.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.height >= 44 && rect.height <= idealHeight * 0.5)) continue;
      add(footer, rect);
    }
    const linkBlocks = Array.from(document2.body.querySelectorAll("footer, [role='contentinfo'], div, nav, section, ul")).slice(0, 4e3);
    const linkFooterTargets = /* @__PURE__ */ new Set();
    for (const block of linkBlocks) {
      checkpoint2(options);
      if (linkFooterTargets.has(block)) continue;
      if (((_h = options.omitElements) == null ? void 0 : _h.has(block)) || block.matches(OWN_UI2) || block.closest(OWN_UI2)) continue;
      if (isInFixedTree(block, view) || !visibleTextParent(block, view, { ignoreAriaHidden: options.ignoreAriaHidden })) continue;
      const rect = block.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.width <= sourceWidth + 1 && rect.height >= 44 && rect.height <= idealHeight * 0.5)) continue;
      if (block.querySelector("img, svg, canvas, video, picture, h1, h2, h3, h4, h5, h6, p")) continue;
      const anchors = Array.from(block.querySelectorAll("a")).slice(0, 48);
      if (anchors.length < 4 || anchors.length > 40) continue;
      const totalText = (block.textContent || "").replace(/\s+/g, "").length;
      if (totalText < 8 || totalText > 240) continue;
      const linkText = anchors.reduce((sum, anchor) => sum + (anchor.textContent || "").replace(/\s+/g, "").length, 0);
      if (linkText < totalText * 0.75) continue;
      linkFooterTargets.add(block);
      add(block, rect);
    }
    const compactLinkLists = Array.from(document2.body.querySelectorAll("section, div, nav, aside")).slice(0, 4e3);
    for (const container of compactLinkLists) {
      checkpoint2(options);
      if (((_i = options.omitElements) == null ? void 0 : _i.has(container)) || container.matches(OWN_UI2) || container.closest(OWN_UI2)) continue;
      if (isInFixedTree(container, view) || !visibleTextParent(container, view, { ignoreAriaHidden: options.ignoreAriaHidden })) continue;
      const containerRect = container.getBoundingClientRect();
      if (!(containerRect.width >= sourceWidth * 0.18 && containerRect.height >= 44 && containerRect.height <= idealHeight * 0.45)) continue;
      if ((container.textContent || "").replace(/\s+/g, "").length > 500) continue;
      const visibleKids = Array.from(container.children).filter((child) => {
        if (/^(SCRIPT|STYLE|TEMPLATE|LINK|META)$/i.test(child.tagName)) return false;
        const style = view.getComputedStyle(child);
        if (!style || style.display === "none" || style.visibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0) return false;
        const box = child.getBoundingClientRect();
        return box.width > 1 && box.height > 1;
      });
      if (visibleKids.length < 2 || visibleKids.length > 12) continue;
      const anchors = visibleKids.filter((child) => child.tagName === "A");
      if (anchors.length < 2 || anchors.length < visibleKids.length * 0.6) continue;
      const last = visibleKids[visibleKids.length - 1];
      if (last.tagName !== "A") continue;
      const lastText = (last.textContent || "").replace(/\s+/g, "");
      if (lastText.length < 1 || lastText.length > 24) continue;
      let top = Number.POSITIVE_INFINITY;
      let bottom = Number.NEGATIVE_INFINITY;
      for (let i = visibleKids.length - 1, taken = 0; i >= 0 && taken < 4; i--, taken++) {
        const box = visibleKids[i].getBoundingClientRect();
        top = Math.min(top, box.top);
        bottom = Math.max(bottom, box.bottom);
        if (bottom - top >= 44) break;
      }
      if (bottom - top < 44) bottom = Math.max(bottom, containerRect.bottom);
      if (bottom - top >= 44) {
        spans.push({
          top: rounded2(Math.max(0, Math.min(sourceHeight, top + view.scrollY))),
          bottom: rounded2(Math.max(0, Math.min(sourceHeight, bottom + view.scrollY)))
        });
      }
    }
    const isLargeSquare = (box) => {
      if (box.width < sourceWidth * 0.25 || box.width > sourceWidth + 1.5) return false;
      if (box.height < idealHeight * 0.3 || box.height > idealHeight * 0.85) return false;
      return Math.abs(box.width - box.height) <= Math.max(box.width, box.height) * 0.12;
    };
    const boardNodes = Array.from(document2.body.querySelectorAll("img, svg, canvas, cg-board, [class*='board'], [class*='Board']")).slice(0, 3e3);
    const atomicTargets = /* @__PURE__ */ new Set();
    for (const node of boardNodes) {
      if (atomicTargets.size >= 12) break;
      checkpoint2(options);
      if (((_j = options.omitElements) == null ? void 0 : _j.has(node)) || node.matches(OWN_UI2) || node.closest(OWN_UI2)) continue;
      if (isInFixedTree(node, view)) continue;
      const box = node.getBoundingClientRect();
      if (!isLargeSquare(box)) continue;
      let target = node;
      let targetRect = box;
      let current = node;
      for (let depth = 0; depth < 4 && current && current.parentElement; depth++) {
        const anc = current.parentElement;
        if (!anc || anc === document2.body || anc === document2.documentElement) break;
        if (anc.matches(OWN_UI2) || anc.closest(OWN_UI2)) break;
        const ancRect = anc.getBoundingClientRect();
        if (ancRect.width < sourceWidth * 0.18 || ancRect.width > sourceWidth + 1.5) break;
        if (ancRect.height < targetRect.height || ancRect.height > idealHeight * 0.92) break;
        const bigMedia = Array.from(anc.querySelectorAll("img, svg, canvas, cg-board")).filter((candidate) => isLargeSquare(candidate.getBoundingClientRect())).length;
        if (bigMedia > 2) break;
        if ((anc.textContent || "").replace(/\s+/g, "").length > 260) break;
        target = anc;
        targetRect = ancRect;
        current = anc;
      }
      if (atomicTargets.has(target)) continue;
      atomicTargets.add(target);
      const top = rounded2(Math.max(0, Math.min(sourceHeight, targetRect.top + view.scrollY)));
      const bottom = rounded2(Math.max(0, Math.min(sourceHeight, targetRect.bottom + view.scrollY)));
      if (bottom - top >= 44) spans.push({ top, bottom, atomic: true });
    }
    const moduleNodes = Array.from(document2.body.querySelectorAll("section, div, article, aside, main")).slice(0, 4e3);
    const moduleSeen = /* @__PURE__ */ new Set();
    for (const el of moduleNodes) {
      checkpoint2(options);
      if (el.matches(OWN_UI2) || el.closest(OWN_UI2) || ((_k = options.omitElements) == null ? void 0 : _k.has(el))) continue;
      if (el.matches("nav, header, footer, form")) continue;
      if (isInFixedTree(el, view)) continue;
      const rect = el.getBoundingClientRect();
      if (!(rect.width >= sourceWidth * 0.18 && rect.width <= sourceWidth + 1 && rect.height >= 44 && rect.height <= idealHeight * 0.85)) continue;
      const style = view.getComputedStyle(el);
      if (!style || style.display === "inline" || style.display === "contents" || style.display === "none") continue;
      if (style.position === "fixed" || style.position === "sticky") continue;
      const fill = androidColor(style.backgroundColor);
      const borderWidth = ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"].reduce((sum, key2) => sum + Math.max(0, Number.parseFloat(style[key2]) || 0), 0);
      const shadow = Boolean(style.boxShadow && style.boxShadow !== "none");
      const radius = Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0);
      const hasBgImage = Boolean(style.backgroundImage && style.backgroundImage !== "none");
      if (fill || borderWidth > 0 || shadow || radius > 0 || hasBgImage) continue;
      if (!visibleTextParent(el, view, { ignoreAriaHidden: options.ignoreAriaHidden })) continue;
      const totalText = (el.textContent || "").replace(/\s+/g, "");
      if (totalText.length < 4 || totalText.length > 1500) continue;
      const visibleChildren = Array.from(el.children).map((child) => ({ child, box: child.getBoundingClientRect(), style: view.getComputedStyle(child) })).filter((item) => item.style && item.style.display !== "none" && item.style.visibility !== "hidden" && Number.parseFloat(item.style.opacity || "1") !== 0 && item.box.width > 1 && item.box.height > 1);
      if (visibleChildren.length < 2) continue;
      const blockText = (node) => (node.textContent || "").replace(/\s+/g, "");
      let matched = false;
      for (let i = 0; i < Math.min(2, visibleChildren.length - 1) && !matched; i++) {
        const title = visibleChildren[i];
        const titleText = blockText(title.child);
        if (titleText.length < 1 || titleText.length > 40) continue;
        if (title.box.height < 12 || title.box.height > 80) continue;
        if (title.box.top < rect.top - 2 || title.box.top > rect.top + Math.max(48, rect.height * 0.35)) continue;
        if (title.child.querySelector("img, svg, video, canvas, a, button, input, textarea, select")) continue;
        for (let j = i + 1; j < visibleChildren.length; j++) {
          const body = visibleChildren[j];
          if (body.box.top < title.box.bottom - 8) continue;
          const bodyText = blockText(body.child);
          const hasMediaOrLink = Boolean(body.child.matches("a, img, video, canvas, ul, ol") || body.child.querySelector("a, img, video, canvas, ul, ol"));
          if (bodyText.length < 8 && !hasMediaOrLink) continue;
          matched = true;
          break;
        }
      }
      if (!matched) continue;
      const top = Math.max(0, Math.min(sourceHeight, rect.top + view.scrollY));
      const bottom = Math.max(0, Math.min(sourceHeight, rect.bottom + view.scrollY));
      const key = `${rounded2(top)}:${rounded2(bottom)}`;
      if (moduleSeen.has(key)) continue;
      moduleSeen.add(key);
      add(el, rect, true);
    }
    const mediaNodes = Array.from(document2.body.querySelectorAll("img, video, canvas")).slice(0, 1500);
    for (const node of mediaNodes) {
      checkpoint2(options);
      if (((_l = options.omitElements) == null ? void 0 : _l.has(node)) || node.matches(OWN_UI2) || node.closest(OWN_UI2)) continue;
      if (isInFixedTree(node, view)) continue;
      const style = view.getComputedStyle(node);
      if (style && (style.display === "none" || style.visibility === "hidden" || Number.parseFloat(style.opacity || "1") === 0)) continue;
      const rect = node.getBoundingClientRect();
      if (!(rect.width >= 24 && rect.height >= 24 && rect.height <= idealHeight * 0.85)) continue;
      const top = Math.max(0, Math.min(sourceHeight, rect.top + view.scrollY));
      const bottom = Math.max(0, Math.min(sourceHeight, rect.bottom + view.scrollY));
      if (bottom - top < 24) continue;
      if (spans.some((span) => span.top <= top + 0.5 && span.bottom >= bottom - 0.5)) continue;
      spans.push({ top: rounded2(top), bottom: rounded2(bottom), atomic: true });
    }
    return spans;
  }
  function findOverlappingFixedOverlays(document2, view, maxCandidates = 40) {
    const found = [];
    if (!document2.body) return found;
    const vh = view.innerHeight || 768;
    const vw = view.innerWidth || 1024;
    const fixedRoots = [];
    const all = Array.from(document2.body.querySelectorAll("*"));
    for (let i = 0; i < all.length && fixedRoots.length < 400; i++) {
      const el = all[i];
      if (el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      if (view.getComputedStyle(el).position !== "fixed") continue;
      let parent = el.parentElement;
      let nested = false;
      while (parent && parent !== document2.body) {
        if (view.getComputedStyle(parent).position === "fixed") {
          nested = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!nested) fixedRoots.push(el);
    }
    const overlapsFlowContent = (el, rect) => {
      if (typeof document2.elementsFromPoint === "function") {
        for (const fraction of [0.2, 0.5, 0.8]) {
          const x = rect.left + rect.width * fraction;
          const y = rect.top + rect.height / 2;
          if (x < 0 || x > vw || y < 0 || y > vh) continue;
          const stack = document2.elementsFromPoint(x, y);
          for (const hit of stack) {
            if (hit === el || el.contains(hit)) continue;
            if (hit.closest && hit.closest(OWN_UI2)) continue;
            if (isInFixedTree(hit, view)) continue;
            return Boolean((hit.textContent || "").trim().length > 0 || hit.tagName === "IMG" || hit.tagName === "VIDEO" || hit.querySelector("img, video"));
          }
        }
      }
      const imgs = Array.from(document2.querySelectorAll("img")).slice(0, 400);
      const area = Math.max(1, rect.width * rect.height);
      for (const img of imgs) {
        if (el.contains(img) || isInFixedTree(img, view)) continue;
        const ir = img.getBoundingClientRect();
        const iw = Math.min(rect.right, ir.right) - Math.max(rect.left, ir.left);
        const ih = Math.min(rect.bottom, ir.bottom) - Math.max(rect.top, ir.top);
        if (iw > 0 && ih > 0 && iw * ih >= 0.15 * area) return true;
      }
      return false;
    };
    for (const el of fixedRoots.slice(0, Math.max(0, maxCandidates))) {
      const rect = el.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0 && rect.top >= vh * 0.4 && rect.top < vh)) continue;
      if (el.matches("nav,header,footer,[role='navigation'],[role='search'],[role='toolbar'],form") || el.querySelector("nav,[role='navigation'],form,input,textarea,select")) continue;
      const compactBar = rect.height <= Math.min(96, vh * 0.16) && rect.top >= vh * 0.5 && rect.width <= vw * 0.95;
      const hasControls = el.matches("button,[role='button']") || Boolean(el.querySelector("button,[role='button']"));
      const actionPanel = hasControls && rect.height <= vh * 0.6 && rect.width >= vw * 0.25 && rect.width <= vw;
      if (!compactBar && !actionPanel) continue;
      if (overlapsFlowContent(el, rect)) found.push(el);
    }
    return found;
  }
  function findDuplicateFixedOverlays(document2, view) {
    const found = [];
    if (!document2.body) return found;
    const vh = view.innerHeight || 768;
    const vw = view.innerWidth || 1024;
    const all = Array.from(document2.body.querySelectorAll("*"));
    if (!all.length) return found;
    const normalizedText2 = /* @__PURE__ */ new Map();
    const LIMIT = 240;
    for (let i = all.length - 1; i >= 0; i--) {
      const el = all[i];
      let text = "";
      let tooLong = false;
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType === 3) {
          text += (node.nodeValue || "").replace(/\s+/g, "");
        } else if (node.nodeType === 1) {
          const child = normalizedText2.get(node) || "";
          if (child.startsWith("\0")) {
            tooLong = true;
            break;
          }
          text += child;
        }
        if (text.length > LIMIT) {
          tooLong = true;
          break;
        }
      }
      normalizedText2.set(el, tooLong ? "\0" + text.slice(0, LIMIT) : text);
    }
    const fixedRoots = [];
    for (const el of all) {
      if (el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
      const style = view.getComputedStyle(el);
      if (style.position !== "fixed" || style.display === "none" || style.visibility === "hidden") continue;
      let parent = el.parentElement;
      let nested = false;
      while (parent && parent !== document2.body) {
        if (view.getComputedStyle(parent).position === "fixed") {
          nested = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!nested) fixedRoots.push(el);
    }
    for (const root of fixedRoots) {
      const rect = root.getBoundingClientRect();
      if (!(rect.width >= vw * 0.25 && rect.height > 0 && rect.height <= 180 && rect.top <= vh * 0.35)) continue;
      const target = normalizedText2.get(root) || "";
      if (target.startsWith("\0") || target.length < 4 || target.length > 160) continue;
      let duplicate = false;
      for (const candidate of all) {
        if (candidate === root || root.contains(candidate) || candidate.contains(root) || (normalizedText2.get(candidate) || "") !== target) continue;
        if (isInFixedTree(candidate, view) || candidate.matches(OWN_UI2) || candidate.closest(OWN_UI2)) continue;
        if (!visibleTextParent(candidate, view, { ignoreAriaHidden: false })) continue;
        duplicate = true;
        break;
      }
      if (duplicate) found.push(root);
    }
    return found;
  }
  function colorAlpha(color) {
    const m = /^rgba?\(([^)]+)\)$/.exec(color.trim());
    if (!m) {
      if (/^transparent$/i.test(color.trim())) return 0;
      return null;
    }
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length >= 4) {
      const a = parts[3].endsWith("%") ? Number.parseFloat(parts[3]) / 100 : Number.parseFloat(parts[3]);
      return Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : null;
    }
    return 1;
  }
  function shadowColorAlpha(color) {
    const direct = colorAlpha(color);
    if (direct !== null) return direct;
    const hex = androidColor(color);
    if (!hex) return null;
    return hex.length === 9 ? Number.parseInt(hex.slice(1, 3), 16) / 255 : 1;
  }
  function stopPosition(token2, boxHeight) {
    if (!token2) return null;
    const t = token2.trim();
    let m = /^calc\(\s*100%\s*([+-])\s*([\d.]+)px\s*\)$/.exec(t);
    if (m) return boxHeight + (m[1] === "-" ? -1 : 1) * Number.parseFloat(m[2]);
    m = /^([\d.]+)%$/.exec(t);
    if (m) return boxHeight * Number.parseFloat(m[1]) / 100;
    m = /^([\d.]+)px$/.exec(t);
    if (m) return Number.parseFloat(m[1]);
    if (Math.abs(Number.parseFloat(t)) < 1e-9 && Number.parseFloat(t) === 0) return 0;
    return null;
  }
  function verticalFadeMask(element, view) {
    for (let node = element; node && node !== view.document.body; node = node.parentElement) {
      const style = view.getComputedStyle(node);
      const raw = style.maskImage && style.maskImage !== "none" ? style.maskImage : style.webkitMaskImage;
      if (!raw || raw === "none") continue;
      if (!raw.startsWith("linear-gradient(")) return null;
      let parenDepth = 0, closeAt = -1;
      for (let i = raw.indexOf("("); i < raw.length; i++) {
        if (raw[i] === "(") parenDepth++;
        else if (raw[i] === ")") {
          parenDepth--;
          if (parenDepth === 0) {
            closeAt = i;
            break;
          }
        }
      }
      if (closeAt < 0 || raw.slice(closeAt + 1).trim() !== "") return null;
      const inner = raw.slice(raw.indexOf("(") + 1, closeAt);
      const parts = [];
      let depth = 0, start = 0;
      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (ch === "," && depth === 0) {
          parts.push(inner.slice(start, i).trim());
          start = i + 1;
        }
      }
      parts.push(inner.slice(start).trim());
      let body = parts;
      const first = parts[0];
      if (/^to\s|^-?[\d.]+deg$/.test(first)) {
        let horizontal = /to\s+(left|right)/.test(first);
        let upward = /to\s+top/.test(first);
        const angle = /^(-?[\d.]+)deg$/.exec(first);
        if (angle) {
          const deg = (Number(angle[1]) % 360 + 360) % 360;
          if (deg === 0) upward = true;
          else if (deg === 180) upward = false;
          else if (deg === 90 || deg === 270) horizontal = true;
          else return null;
        }
        if (horizontal && !/to\s+(bottom|top)/.test(first)) return null;
        if (upward) return null;
        body = parts.slice(1);
      }
      const rect = node.getBoundingClientRect();
      const boxHeight = rect.height;
      if (!(boxHeight > 0)) continue;
      const stops = [];
      body.forEach((part, index) => {
        const colorMatch = /^(rgba?\([^)]*\)|transparent)\s*(.*)$/i.exec(part);
        if (!colorMatch) return;
        const alpha = colorAlpha(colorMatch[1]);
        if (alpha === null) return;
        const rest = colorMatch[2].trim();
        let pos = rest ? stopPosition(rest, boxHeight) : null;
        if (pos === null && !rest) pos = index === 0 ? 0 : index === body.length - 1 ? boxHeight : null;
        if (pos === null) return;
        stops.push({ pos, alpha });
      });
      if (stops.length < 2) return null;
      for (let i = 0; i < stops.length; i++) {
        if (!Number.isFinite(stops[i].pos)) return null;
      }
      const ascending = stops.every((stop, i) => i === 0 || stop.pos >= stops[i - 1].pos);
      const monotonic = stops.every((stop, i) => i === 0 || stop.alpha <= stops[i - 1].alpha + 1e-6);
      if (!ascending || !monotonic || stops[0].alpha < 1 - 1e-6 || stops[stops.length - 1].alpha > 1e-6) return null;
      let fadeStart = boxHeight, fadeEnd = boxHeight;
      for (let i = 1; i < stops.length; i++) {
        if (stops[i].alpha < 1 - 1e-6) {
          fadeStart = stops[i - 1].pos;
          break;
        }
      }
      for (const stop of stops) {
        if (stop.alpha <= 1e-6) {
          fadeEnd = stop.pos;
          break;
        }
      }
      if (!(fadeEnd > fadeStart)) fadeEnd = boxHeight;
      const top = rect.top + view.scrollY;
      return { top: rounded2(top), bottom: rounded2(top + boxHeight), fadeStart: rounded2(top + fadeStart), fadeEnd: rounded2(top + fadeEnd) };
    }
    return null;
  }
  var ICON_FONT_PRELOAD_BUDGET_MS = 2500;
  function primaryFontFamily(families) {
    const first = (families || "").split(",")[0] || "";
    return first.trim().replace(/^["']|["']$/g, "").trim();
  }
  function fontFamilyKey(family) {
    return primaryFontFamily(family).toLowerCase();
  }
  function cssFontUrls(src) {
    const urls = [];
    const pattern = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)"']+))\s*\)/g;
    let match;
    while (match = pattern.exec(src)) {
      const value = (match[1] || match[2] || match[3] || "").trim();
      if (value && !value.startsWith("data:")) urls.push(value);
    }
    return urls;
  }
  function collectCssFontFaces(document2) {
    const out = [];
    const visit = (list, depth, base) => {
      if (!list || depth > 4) return;
      for (let i = 0; i < list.length; i++) {
        const rule = list[i];
        if (rule.selectorText === void 0 && rule.cssRules) {
          visit(rule.cssRules, depth + 1, base);
          continue;
        }
        const style = rule.style;
        if (!style || rule.selectorText !== void 0 || typeof style.getPropertyValue !== "function") continue;
        const family = style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
        const src = style.getPropertyValue("src");
        if (!family || !src) continue;
        out.push({
          family,
          src,
          weight: style.getPropertyValue("font-weight") || "400",
          style: style.getPropertyValue("font-style") || "normal",
          // Relative `src: url(resources/fonts/...)` resolves against the stylesheet, not the page.
          base
        });
      }
    };
    let sheets;
    try {
      sheets = document2.styleSheets;
    } catch (e) {
      sheets = void 0;
    }
    if (!sheets) return out;
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      let base = document2.baseURI;
      try {
        if (sheet.href) base = sheet.href;
      } catch (e) {
      }
      try {
        visit(sheet.cssRules, 0, base);
      } catch (e) {
      }
    }
    return out;
  }
  function collectPseudoIconFamilies(document2, budgetMs = 1200) {
    const view = document2.defaultView;
    if (!view || !document2.body) return [];
    const started = Date.now();
    const families = /* @__PURE__ */ new Map();
    let elements;
    try {
      elements = Array.from(document2.querySelectorAll("*"));
    } catch (e) {
      return [];
    }
    const limit = Math.min(elements.length, 4e4);
    for (let i = 0; i < limit; i++) {
      if ((i & 127) === 0 && Date.now() - started > budgetMs) break;
      const element = elements[i];
      for (const pseudo of ["::before", "::after"]) {
        let style = null;
        try {
          style = view.getComputedStyle(element, pseudo);
        } catch (e) {
          style = null;
        }
        if (!style) continue;
        const content = (style.content || "").trim();
        const quoted = /^"(.*)"$/.exec(content) || /^'(.*)'$/.exec(content);
        if (!quoted) continue;
        const glyphs = Array.from(quoted[1]);
        if (glyphs.length !== 1) continue;
        const cp = glyphs[0].codePointAt(0) || 0;
        const privateUse = cp >= 57344 && cp <= 63743 || cp >= 983040 && cp <= 1114111;
        if (!privateUse) continue;
        const family = primaryFontFamily(style.fontFamily || "");
        if (!family) continue;
        const key = family.toLowerCase();
        if (!families.has(key)) families.set(key, family);
      }
    }
    return Array.from(families.values());
  }
  function withTimeout(promise, ms) {
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(void 0);
        }
      }, Math.max(1, ms));
      const finish = (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      };
      promise.then((value) => finish(value), () => finish(void 0));
    });
  }
  function pickFontFaceConstructor(document2) {
    const view = document2.defaultView;
    if (view && typeof view.FontFace === "function") return view.FontFace;
    if (typeof FontFace !== "undefined") return FontFace;
    return null;
  }
  function defaultFontFetch(url) {
    return new Promise((resolve, reject) => {
      const gm = globalThis.GM_xmlhttpRequest;
      let settled = false;
      const settle = (ok, value) => {
        if (settled) return;
        settled = true;
        if (ok) resolve(value);
        else reject(value instanceof Error ? value : new Error("FONT_FETCH_FAILED"));
      };
      if (typeof gm === "function") {
        try {
          gm({
            method: "GET",
            url,
            responseType: "arraybuffer",
            timeout: 8e3,
            onload: (response) => {
              const status = Number((response == null ? void 0 : response.status) || 0);
              if (status >= 200 && status < 300 && (response == null ? void 0 : response.response)) settle(true, response.response);
              else settle(false, new Error(`FONT_FETCH_${status}`));
            },
            onerror: () => settle(false, new Error("FONT_FETCH_ERROR")),
            ontimeout: () => settle(false, new Error("FONT_FETCH_TIMEOUT"))
          });
        } catch (error) {
          settle(false, error);
        }
        return;
      }
      if (typeof fetch === "function") {
        fetch(url, { credentials: "omit" }).then(async (response) => {
          if (!response.ok) throw new Error(`FONT_FETCH_${response.status}`);
          return response.arrayBuffer();
        }).then((arrayBuffer) => settle(true, arrayBuffer), (error) => settle(false, error));
        return;
      }
      settle(false, new Error("FONT_FETCH_UNAVAILABLE"));
    });
  }
  async function preloadIconFonts(document2, options = {}) {
    var _a, _b;
    const budget = Math.max(0, (_a = options.budgetMs) != null ? _a : ICON_FONT_PRELOAD_BUDGET_MS);
    const cancelled = () => {
      try {
        return Boolean(options.shouldCancel && options.shouldCancel());
      } catch (e) {
        return true;
      }
    };
    const families = (_b = options.families) != null ? _b : collectPseudoIconFamilies(document2);
    const result = { families, readyFamilies: [], fetched: 0, fetchedFamilies: [], failedFamilies: [] };
    if (!families.length || budget <= 0 || cancelled()) return result;
    const deadline = Date.now() + budget;
    const fontsSet = document2.fonts;
    const faceList = [];
    if (fontsSet) {
      try {
        if (typeof fontsSet.forEach === "function") fontsSet.forEach((face) => {
          if (face) faceList.push(face);
        });
        else {
          const iterable = fontsSet;
          if (typeof iterable[Symbol.iterator] === "function") {
            for (const face of iterable) if (face) faceList.push(face);
          }
        }
      } catch (e) {
      }
    }
    const wanted = /* @__PURE__ */ new Map();
    for (const family of families) wanted.set(family.toLowerCase(), family);
    const facesByFamily = /* @__PURE__ */ new Map();
    for (const face of faceList) {
      const key = fontFamilyKey(String(face.family || ""));
      if (!key || !wanted.has(key)) continue;
      const list = facesByFamily.get(key) || [];
      list.push(face);
      facesByFamily.set(key, list);
    }
    await Promise.all(Array.from(facesByFamily.values()).flat().map(async (face) => {
      if (face.status === "loaded" || typeof face.load !== "function" || cancelled()) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) return;
      let loading;
      try {
        loading = Promise.resolve(face.load());
      } catch (e) {
        return;
      }
      await withTimeout(loading, remaining);
    }));
    const cssFaces = collectCssFontFaces(document2);
    const fetchFont = options.fetchFont || defaultFontFetch;
    for (const [key, family] of wanted) {
      const faces = facesByFamily.get(key) || [];
      if (faces.some((face) => face.status === "loaded")) {
        result.readyFamilies.push(family);
        continue;
      }
      const rules = cssFaces.filter((rule) => fontFamilyKey(rule.family) === key);
      if (!faces.length && !rules.length) {
        result.readyFamilies.push(family);
        continue;
      }
      let installed = false;
      for (const rule of rules) {
        for (const url of cssFontUrls(rule.src)) {
          const left = deadline - Date.now();
          if (left <= 0 || cancelled()) break;
          try {
            const absolute = new URL(url, rule.base || document2.baseURI || "https://example.invalid/").href;
            const buffer = await withTimeout(fetchFont(absolute), left);
            if (!buffer || cancelled()) continue;
            const Ctor = pickFontFaceConstructor(document2);
            if (!Ctor) break;
            const face = new Ctor(family, buffer, { style: rule.style || "normal", weight: rule.weight || "400" });
            const loaded = await withTimeout(Promise.resolve(face.load()).then(() => face), Math.max(150, deadline - Date.now()));
            if (!loaded || loaded.status && loaded.status !== "loaded") continue;
            if (fontsSet && typeof fontsSet.add === "function") fontsSet.add(loaded);
            installed = true;
            result.fetched++;
            result.fetchedFamilies.push(family);
            break;
          } catch (e) {
          }
        }
        if (installed) break;
      }
      if (installed || (facesByFamily.get(key) || []).some((face) => face.status === "loaded")) {
        result.readyFamilies.push(family);
      } else {
        result.failedFamilies.push(family);
      }
    }
    return result;
  }
  function restoreParkedStickyHeaders(document2, view) {
    const restores = [];
    if (!view || !document2.body) return () => {
    };
    try {
      const candidates = Array.from(document2.querySelectorAll("header, nav, [role='banner'], [role='navigation']")).slice(0, 24);
      for (const el of candidates) {
        if (el.matches(OWN_UI2) || el.closest(OWN_UI2)) continue;
        let style;
        try {
          style = view.getComputedStyle(el);
        } catch (e) {
          continue;
        }
        if (!style) continue;
        const rect = el.getBoundingClientRect();
        if (!(rect.height >= 16 && rect.height <= 280)) continue;
        if (rect.bottom > 4) continue;
        const transform = style.transform || "none";
        if (transform === "none") continue;
        const htmlEl = el;
        if (!htmlEl.style || typeof htmlEl.style.setProperty !== "function") continue;
        const previousTransform = htmlEl.style.getPropertyValue("transform");
        const previousTransformPriority = htmlEl.style.getPropertyPriority("transform");
        const previousTransition = htmlEl.style.getPropertyValue("transition");
        const previousTransitionPriority = htmlEl.style.getPropertyPriority("transition");
        htmlEl.style.setProperty("transition", "none", "important");
        htmlEl.style.setProperty("transform", "none", "important");
        let previousPosition = null;
        let previousPositionPriority = "";
        if (style.position === "sticky") {
          previousPosition = htmlEl.style.getPropertyValue("position");
          previousPositionPriority = htmlEl.style.getPropertyPriority("position");
          htmlEl.style.setProperty("position", "relative", "important");
        }
        restores.push(() => {
          try {
            if (previousTransform) htmlEl.style.setProperty("transform", previousTransform, previousTransformPriority);
            else htmlEl.style.removeProperty("transform");
            if (previousTransition) htmlEl.style.setProperty("transition", previousTransition, previousTransitionPriority);
            else htmlEl.style.removeProperty("transition");
            if (previousPosition !== null) {
              if (previousPosition) htmlEl.style.setProperty("position", previousPosition, previousPositionPriority);
              else htmlEl.style.removeProperty("position");
            }
          } catch (e) {
          }
        });
      }
    } catch (e) {
    }
    return () => {
      for (const restore of restores.splice(0)) {
        try {
          restore();
        } catch (e) {
        }
      }
    };
  }
  async function captureStructuredDocument(document2, options = {}) {
    const fetchFont = options.fetchFont;
    const fontPreload = await preloadIconFonts(document2, __spreadValues(__spreadValues({}, options.shouldCancel ? { shouldCancel: options.shouldCancel } : {}), fetchFont ? { fetchFont } : {})).catch(() => null);
    const restoreHeaders = restoreParkedStickyHeaders(document2, document2.defaultView);
    const openedDetails = [];
    if (options.interactionState === "expand-all") {
      for (const item of Array.from(document2.querySelectorAll("details:not([open])")).slice(0, 500)) {
        const d = item;
        const prevOpen = d.open;
        d.open = true;
        openedDetails.push({ el: d, open: prevOpen });
      }
    }
    try {
      return await withExpandedPage(document2, async (expanded) => {
        const width = capturePageWidth(document2);
        return captureStructuredDocumentExpanded(document2, options, expanded, width, fontPreload);
      });
    } finally {
      for (const item of openedDetails) {
        try {
          item.el.open = item.open;
        } catch (e) {
        }
      }
      restoreHeaders();
    }
  }
  async function captureStructuredDocumentExpanded(document2, options = {}, expanded = false, width = capturePageWidth(document2), fontPreload = null) {
    var _a, _b, _c, _d;
    const view = document2.defaultView;
    if (!view || !document2.body) throw new Error("EMPTY_PAGE");
    checkpoint2(options);
    revealAnimatedContent(document2);
    const bodyRect = document2.body.getBoundingClientRect();
    const height = Math.ceil(expanded ? Math.max(document2.documentElement.scrollHeight, bodyRect.bottom + view.scrollY) : Math.max(document2.body.scrollHeight, bodyRect.bottom + view.scrollY));
    if (width < 16 || height < 1) throw new Error("EMPTY_PAGE");
    if (width > 8192 || height > 2e6) throw new Error("TOO_LARGE");
    const idealHeight = width * (options.contentRatio || 746 / 499);
    const boundaryHints = boundariesOf(document2, width, options.contentRatio);
    const warnings = [];
    const losses = [];
    const pushLoss = (entry) => {
      losses.push(entry);
    };
    const sourceBbox = (el) => {
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(Math.max(0, width - 1), r.left + view.scrollX));
      const y = Math.max(0, r.top + view.scrollY);
      const w = Math.max(1, Math.min(width - x, Math.max(1, r.width)));
      return { x: rounded2(x), y: rounded2(y), width: rounded2(w), height: Math.max(1, rounded2(r.height || 1)) };
    };
    const ariaTrap = detectAriaHiddenContentTrap(document2, view);
    const ignoreAriaHidden = Boolean(ariaTrap.active || options.ignoreAriaHidden);
    if (ariaTrap.active) {
      warnings.push(`\u68C0\u6D4B\u5230\u9875\u9762\u88AB aria-hidden \u6807\u8BB0\uFF08${ariaTrap.root || "\u9875\u9762\u5BB9\u5668"}\uFF09\uFF0C\u5DF2\u5FFD\u7565\u8BE5\u65E0\u969C\u788D\u9690\u85CF\u6807\u8BB0\u5E76\u6309\u53EF\u89C1\u6587\u672C\u7EE7\u7EED\u63D0\u53D6`);
    }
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
    const domPreorder = /* @__PURE__ */ new WeakMap();
    let preorderReady = false;
    const preorderOf = (node) => {
      var _a2;
      if (!preorderReady) {
        preorderReady = true;
        let index = 0;
        for (const element of Array.from(document2.querySelectorAll("*"))) domPreorder.set(element, index++);
      }
      return (_a2 = domPreorder.get(node)) != null ? _a2 : Number.MAX_SAFE_INTEGER;
    };
    const isStackingContext = (style) => {
      const opacity = Number.parseFloat(style.opacity);
      return Number.isFinite(opacity) && opacity < 1 || Boolean(style.transform && style.transform !== "none" || style.filter && style.filter !== "none" || style.perspective && style.perspective !== "none") || style.isolation === "isolate" || Boolean(style.mixBlendMode && style.mixBlendMode !== "normal") || Boolean(style.contain && /\b(paint|layout|strict|content)\b/.test(style.contain));
    };
    const anchorCache = /* @__PURE__ */ new WeakMap();
    const anchorParentOf = (node) => {
      if (node.parentElement) return node.parentElement;
      let rootNode = null;
      try {
        rootNode = node.getRootNode();
      } catch (e) {
        rootNode = null;
      }
      if (rootNode && rootNode.nodeType === 11) {
        const host = rootNode.host;
        if (host && host !== node) return host;
      }
      return null;
    };
    const collectAnchors = (node, depth) => {
      const cached = anchorCache.get(node);
      if (cached) return cached;
      const parent = depth < 64 ? anchorParentOf(node) : null;
      const chain = parent ? collectAnchors(parent, depth + 1).slice() : [];
      if (node.nodeType === 1) {
        const element = node;
        const style = view.getComputedStyle(element);
        const positioned = Boolean(style.position && style.position !== "static");
        const stacked = isStackingContext(style);
        if (positioned || stacked) {
          const parsed = Number.parseInt(style.zIndex, 10);
          const hasZ = positioned && Number.isFinite(parsed);
          const z = hasZ ? parsed : 0;
          const tier = hasZ && parsed < 0 ? 0 : !hasZ || parsed === 0 ? 2 : 3;
          chain.push({ tier, z, preorder: preorderOf(element) });
        }
      }
      anchorCache.set(node, chain);
      return chain;
    };
    const anchorsFor = (node) => collectAnchors(node, 0);
    function effectiveOpacity(element) {
      let product = 1;
      let node = element;
      for (let depth = 0; node && depth < 64; depth++) {
        let raw = Number.NaN;
        try {
          raw = Number.parseFloat(view.getComputedStyle(node).opacity);
        } catch (e) {
          raw = Number.NaN;
        }
        if (Number.isFinite(raw)) product *= Math.max(0, Math.min(1, raw));
        if (product <= 5e-4) return 0;
        if (node.parentElement) {
          node = node.parentElement;
          continue;
        }
        let rootNode = null;
        try {
          rootNode = node.getRootNode();
        } catch (e) {
          rootNode = null;
        }
        const shadowHost = rootNode && rootNode.nodeType === 11 ? rootNode.host : null;
        node = shadowHost && shadowHost !== node ? shadowHost : null;
      }
      return product;
    }
    const record = (element, source) => {
      let out = element;
      const sourceEl = source ? source.nodeType === 1 ? source : source.parentElement : null;
      const pseudoComposed = element.type === "image" && element.ref.startsWith("img://pseudo-icon-");
      if (sourceEl && !pseudoComposed) {
        const op = effectiveOpacity(sourceEl);
        if (op < 0.999) out = __spreadProps(__spreadValues({}, element), { opacity: Math.round(op * 1e4) / 1e4 });
      }
      records.push({ order: order++, anchors: source ? anchorsFor(source) : [], element: out });
      return out;
    };
    const sourceUrl = ((_a = document2.location) == null ? void 0 : _a.href) || document2.baseURI || "";
    const htmlStyle = view.getComputedStyle(document2.documentElement);
    const bodyStyle = view.getComputedStyle(document2.body);
    const htmlFill = androidColor(htmlStyle.backgroundColor);
    const bodyFill = androidColor(bodyStyle.backgroundColor);
    const htmlHasBackground = Boolean(htmlFill) || Boolean(htmlStyle.backgroundImage && htmlStyle.backgroundImage !== "none");
    if (htmlFill) record({ type: "rect", x: 0, y: 0, width, height, fill: htmlFill, radius: 0 }, document2.documentElement);
    if (bodyFill && bodyFill !== htmlFill) {
      if (!htmlHasBackground) {
        record({ type: "rect", x: 0, y: 0, width, height, fill: bodyFill, radius: 0 }, document2.body);
      } else {
        const bodyRect2 = document2.body.getBoundingClientRect();
        const bodyLeft = Math.max(0, bodyRect2.left + view.scrollX);
        const bodyTop = Math.max(0, bodyRect2.top + view.scrollY);
        const bodyRight = Math.min(width, bodyRect2.right + view.scrollX);
        const bodyBottom = Math.min(height, bodyRect2.bottom + view.scrollY);
        if (bodyRight - bodyLeft >= 0.5 && bodyBottom - bodyTop >= 0.5) {
          record({
            type: "rect",
            x: rounded2(bodyLeft),
            y: rounded2(bodyTop),
            width: rounded2(bodyRight - bodyLeft),
            height: rounded2(bodyBottom - bodyTop),
            fill: bodyFill,
            radius: 0
          }, document2.body);
        }
      }
    }
    const elementVisibleBox = (element) => {
      const visible = visibleElementClipBox(document2, element);
      if (!visible) return null;
      const x = Math.max(0, visible.left + view.scrollX);
      const y = Math.max(0, visible.top + view.scrollY);
      const right = Math.min(width, visible.right + view.scrollX);
      const bottom = Math.min(height, visible.bottom + view.scrollY);
      if (right - x < 0.5 || bottom - y < 0.5) return null;
      return { x, y, right, bottom };
    };
    const elementDecorationBox = (element) => {
      const visible = visibleAncestorClipBox(document2, element);
      if (!visible) return null;
      const x = Math.max(0, visible.left + view.scrollX);
      const y = Math.max(0, visible.top + view.scrollY);
      const right = Math.min(width, visible.right + view.scrollX);
      const bottom = Math.min(height, visible.bottom + view.scrollY);
      if (right - x < 0.5 || bottom - y < 0.5) return null;
      return { x, y, right, bottom };
    };
    const clipFieldsFor = (rect, visible) => {
      const fx = rect.left + view.scrollX, fy = rect.top + view.scrollY;
      const fr = fx + rect.width, fb = fy + rect.height;
      if (Math.abs(visible.x - fx) <= 0.5 && Math.abs(visible.y - fy) <= 0.5 && Math.abs(visible.right - fr) <= 0.5 && Math.abs(visible.bottom - fb) <= 0.5) return {};
      return { clipLeft: rounded2(visible.x), clipTop: rounded2(visible.y), clipRight: rounded2(visible.right), clipBottom: rounded2(visible.bottom) };
    };
    const addImage = (element, url, role, style) => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const visible = elementVisibleBox(element);
      if (!visible) return;
      let ref = refsByUrl.get(url);
      if (!ref) {
        ref = `img://structured-${images.length}`;
        refsByUrl.set(url, ref);
        const natural = element instanceof view.HTMLImageElement ? element.naturalWidth : rect.width;
        images.push({ ref, url, widthHint: Math.min(8192, Math.max(16, Math.round(natural || rect.width || 800))) });
      }
      const fade = role === "image" ? verticalFadeMask(element, view) : null;
      record(__spreadValues(__spreadValues({
        type: "image",
        ref,
        x: rounded2(rect.left + view.scrollX),
        y: rounded2(rect.top + view.scrollY),
        width: rounded2(rect.width),
        height: rounded2(rect.height),
        role,
        fit: imageFit(style),
        radius: Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0)
      }, clipFieldsFor(rect, visible)), fade ? { maskTop: fade.top, maskBottom: fade.bottom, fadeStart: fade.fadeStart, fadeEnd: fade.fadeEnd } : {}), element);
    };
    const hasPseudoBackgroundLayer = (element) => {
      for (const pseudo of ["::before", "::after"]) {
        const ps = view.getComputedStyle(element, pseudo);
        if (!ps) continue;
        const position = ps.position || "";
        if (position !== "absolute" && position !== "fixed") continue;
        const content = (ps.content || "").trim();
        if (!content || content === "none" || content === "normal") continue;
        if (ps.display === "none" || ps.visibility === "hidden") continue;
        if (/^url\((["']?)(.+?)\1\)$/i.test((ps.backgroundImage || "").trim())) return true;
        if (androidColor(ps.backgroundColor || "")) return true;
      }
      return false;
    };
    const addPseudoBackground = (element, rect, visible) => {
      for (const pseudo of ["::before", "::after"]) {
        const ps = view.getComputedStyle(element, pseudo);
        if (!ps) continue;
        const position = ps.position || "";
        if (position !== "absolute" && position !== "fixed") continue;
        const content = (ps.content || "").trim();
        if (!content || content === "none" || content === "normal") continue;
        if (ps.display === "none" || ps.visibility === "hidden") continue;
        const bg = (ps.backgroundImage || "").trim();
        const match = /^url\((["']?)(.+?)\1\)$/i.exec(bg);
        const px = (raw) => {
          if (!raw || raw === "auto") return Number.NaN;
          const value = Number.parseFloat(raw);
          return Number.isFinite(value) ? value : Number.NaN;
        };
        const width2 = px(ps.width), height2 = px(ps.height);
        if (!(width2 >= 2 && height2 >= 2) || width2 > 4096 || height2 > 4096) continue;
        const leftRaw = px(ps.left), rightRaw = px(ps.right), topRaw = px(ps.top), bottomRaw = px(ps.bottom);
        const marginValue = (raw) => {
          const value = px(raw);
          return Number.isFinite(value) ? value : 0;
        };
        const marginLeftRaw = marginValue(ps.marginLeft), marginRightRaw = marginValue(ps.marginRight);
        const marginTopRaw = marginValue(ps.marginTop), marginBottomRaw = marginValue(ps.marginBottom);
        let x = rect.left;
        if (Number.isFinite(leftRaw)) x = rect.left + leftRaw + marginLeftRaw;
        else if (Number.isFinite(rightRaw)) x = rect.right - rightRaw - marginRightRaw - width2;
        let y = rect.top;
        if (Number.isFinite(topRaw)) y = rect.top + topRaw + marginTopRaw;
        else if (Number.isFinite(bottomRaw)) y = rect.bottom - bottomRaw - marginBottomRaw - height2;
        if (!match) {
          const pseudoFill = androidColor(ps.backgroundColor || "");
          if (!pseudoFill) continue;
          const box2 = { left: x, right: x + width2, top: y, bottom: y + height2, width: width2, height: height2, x, y };
          record({
            type: "rect",
            x: rounded2(x + view.scrollX),
            y: rounded2(y + view.scrollY),
            width: rounded2(width2),
            height: rounded2(height2),
            fill: pseudoFill,
            radius: Math.max(0, Number.parseFloat(ps.borderTopLeftRadius) || 0)
          }, element);
          continue;
        }
        let url;
        try {
          url = new URL(match[2], sourceUrl).href;
        } catch (e) {
          continue;
        }
        let ref = refsByUrl.get(url);
        if (!ref) {
          ref = `img://structured-${images.length}`;
          refsByUrl.set(url, ref);
          images.push({ ref, url, widthHint: Math.min(8192, Math.max(16, Math.round(width2 * 2))) });
        }
        const size = (ps.backgroundSize || "").toLowerCase();
        const fit = /cover/.test(size) ? "cover" : /contain/.test(size) ? "contain" : "fill";
        const box = { left: x, right: x + width2, top: y, bottom: y + height2, width: width2, height: height2, x, y };
        record(__spreadValues({
          type: "image",
          ref,
          x: rounded2(x + view.scrollX),
          y: rounded2(y + view.scrollY),
          width: rounded2(width2),
          height: rounded2(height2),
          role: "image",
          fit,
          radius: Math.max(0, Number.parseFloat(ps.borderTopLeftRadius) || 0)
        }, clipFieldsFor(box, visible)), element);
      }
    };
    const addFallback = (element, role, decorationOnly, complex, extra = {}) => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const visible = elementVisibleBox(element);
      if (!visible) return;
      if (fallbackTasks.length >= MAX_LOCAL_FALLBACKS) {
        fallbackOverflow++;
        return;
      }
      const style = view.getComputedStyle(element);
      const ref = `img://${role}-${fallbackTasks.length}`;
      fallbackTasks.push({ element, ref, decorationOnly, complex, options: extra.options });
      if (extra.fullCanvas) {
        record({ type: "image", ref, x: 0, y: 0, width, height, role, fit: "fill", radius: 0 }, element);
      } else {
        record(__spreadValues({
          type: "image",
          ref,
          x: rounded2(rect.left + view.scrollX),
          y: rounded2(rect.top + view.scrollY),
          width: rounded2(rect.width),
          height: rounded2(rect.height),
          role,
          fit: "fill",
          radius: Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0)
        }, clipFieldsFor(rect, visible)), element);
      }
    };
    if (bodyStyle.backgroundImage && bodyStyle.backgroundImage !== "none") {
      if (!htmlHasBackground) {
        addFallback(document2.body, "fallback", true, true, {
          options: { rootBox: { width, height }, omitRootBackgroundColor: true },
          fullCanvas: true
        });
      } else {
        const bodyBox = document2.body.getBoundingClientRect();
        addFallback(document2.body, "fallback", true, true, {
          options: {
            rootBox: { width: Math.ceil(bodyBox.width), height: Math.ceil(bodyBox.height) },
            omitRootBackgroundColor: true
          }
        });
      }
    }
    if (htmlStyle.backgroundImage && htmlStyle.backgroundImage !== "none") {
      addFallback(document2.documentElement, "fallback", true, true, {
        options: { rootBox: { width, height }, omitRootBackgroundColor: true },
        fullCanvas: true
      });
    }
    const measureCanvas = document2.createElement("canvas");
    const measureContext = typeof measureCanvas.getContext === "function" ? measureCanvas.getContext("2d") : null;
    const estimateControlTextWidth = (text, fontSize, fontFamily, bold, italic) => {
      if (measureContext) {
        try {
          measureContext.font = `${italic ? "italic " : ""}${bold ? "700 " : "400 "}${fontSize}px ${fontFamily || "sans-serif"}`;
          const measured = measureContext.measureText(text).width;
          if (Number.isFinite(measured) && measured > 0) return measured;
        } catch (e) {
        }
      }
      let units = 0;
      for (const character of text) units += (character.codePointAt(0) || 0) > 11903 ? 1 : 0.56;
      return units * fontSize;
    };
    let pseudoIcons = 0;
    let pseudoIconFailures = 0;
    const missingFontFamilies = /* @__PURE__ */ new Set();
    const recoveredFontFamilies = new Set(((fontPreload == null ? void 0 : fontPreload.fetchedFamilies) || []).map((family) => fontFamilyKey(family)));
    let pseudoIconCharacters = 0;
    let pseudoIconDropped = 0;
    const MAX_PSEUDO_ICONS = 256;
    const MAX_PSEUDO_ICON_SIDE = 512;
    const MAX_PSEUDO_ICON_PIXELS = MAX_PSEUDO_ICON_SIDE * MAX_PSEUDO_ICON_SIDE;
    const MAX_PSEUDO_ICON_BYTES = 5 * 1024 * 1024;
    const composedOpacity = (element) => {
      let product = 1;
      let node = element;
      for (let depth = 0; node && depth < 64; depth++, node = node.parentElement) {
        let raw = Number.NaN;
        try {
          raw = Number.parseFloat(view.getComputedStyle(node).opacity);
        } catch (e) {
          raw = Number.NaN;
        }
        if (Number.isFinite(raw)) product *= Math.max(0, Math.min(1, raw));
        if (product <= 5e-4) return 0;
      }
      return product;
    };
    const cssRgba = (color, alpha) => {
      const trimmed = (color || "").trim();
      if (!trimmed || /^transparent$/i.test(trimmed)) return null;
      const rgbMatch = /^rgba?\(([^)]+)\)$/.exec(trimmed);
      if (rgbMatch) {
        const parts = rgbMatch[1].split(/[\s,/]+/).filter(Boolean);
        const r = Number.parseFloat(parts[0] || ""), g = Number.parseFloat(parts[1] || ""), b = Number.parseFloat(parts[2] || "");
        if (![r, g, b].every(Number.isFinite)) return null;
        const ownRaw = parts.length >= 4 ? parts[3].trim().endsWith("%") ? Number.parseFloat(parts[3]) / 100 : Number.parseFloat(parts[3]) : 1;
        const own = Number.isFinite(ownRaw) ? Math.max(0, Math.min(1, ownRaw)) : 1;
        const a = Math.max(0, Math.min(1, own * alpha));
        if (a <= 2e-3) return null;
        return `rgba(${r}, ${g}, ${b}, ${Math.round(a * 1e3) / 1e3})`;
      }
      const hexMatch = /^#([0-9a-f]{3,8})$/i.exec(trimmed);
      if (hexMatch) {
        let digits = hexMatch[1];
        if (digits.length === 3 || digits.length === 4) digits = digits.split("").map((c) => c + c).join("");
        if (digits.length === 6 || digits.length === 8) {
          const r = Number.parseInt(digits.slice(0, 2), 16);
          const g = Number.parseInt(digits.slice(2, 4), 16);
          const b = Number.parseInt(digits.slice(4, 6), 16);
          const own = digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1;
          const a = Math.max(0, Math.min(1, own * alpha));
          if (a <= 2e-3) return null;
          return `rgba(${r}, ${g}, ${b}, ${Math.round(a * 1e3) / 1e3})`;
        }
      }
      if (measureContext) {
        try {
          measureContext.fillStyle = "#000000";
          measureContext.fillStyle = trimmed;
          const normalized = String(measureContext.fillStyle);
          if (normalized && normalized !== trimmed && !/^#/.test(normalized)) return cssRgba(normalized, alpha);
        } catch (e) {
        }
      }
      return null;
    };
    const elementZoom = (element) => {
      let zoom = 1;
      for (let node = element; node; node = node.parentElement) {
        const raw = view.getComputedStyle(node).zoom;
        const value = raw ? Number.parseFloat(raw) : 1;
        if (Number.isFinite(value) && value > 0 && value < 1) zoom *= value;
      }
      return zoom;
    };
    const pseudoFont = (element, ps, maxSide) => {
      const rawSize = Number.parseFloat(ps.fontSize) || Math.max(2, maxSide * 0.6);
      const fontPx = Math.round(Math.max(1, Math.min(rawSize * elementZoom(element), Math.max(2, maxSide) * 1.25)) * 100) / 100;
      const families = ps.fontFamily || "sans-serif";
      return { fontPx, fontSpec: `${ps.fontStyle || "normal"} ${ps.fontWeight || "400"} ${fontPx}px ${families}` };
    };
    const pseudoBox = (element, style, ps, pseudo, rect, glyph) => {
      const px = (raw) => {
        if (!raw) return 0;
        const value = Number.parseFloat(raw);
        return Number.isFinite(value) ? value : 0;
      };
      const gw = px(ps.width), gh = px(ps.height);
      const usedBox = gw >= 2 && gh >= 2 && gw <= MAX_PSEUDO_ICON_SIDE && gh <= MAX_PSEUDO_ICON_SIDE && gw * gh <= MAX_PSEUDO_ICON_PIXELS;
      const hostDisplay = style.display || "";
      const pseudoDisplay = ps.display || "";
      if (!usedBox) {
        const flexBox = /flex|grid/.test(hostDisplay) || /flex|grid/.test(pseudoDisplay);
        if (flexBox || ps.position === "absolute" || ps.position === "fixed") {
          return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
        }
        const maxSide = Math.max(2, Math.min(MAX_PSEUDO_ICON_SIDE, Math.max(rect.width, rect.height)));
        const { fontPx, fontSpec } = pseudoFont(element, ps, maxSide);
        let advance = 0;
        if (measureContext && typeof measureContext.measureText === "function") {
          try {
            measureContext.font = fontSpec;
            advance = Number(measureContext.measureText(glyph).width) || 0;
          } catch (e) {
            advance = 0;
          }
        }
        if (!Number.isFinite(advance) || advance < 2) advance = Math.max(2, fontPx * 0.75);
        advance = Math.min(MAX_PSEUDO_ICON_SIDE, advance);
        const borderLeft = Math.max(0, px(style.borderLeftWidth)), borderRight = Math.max(0, px(style.borderRightWidth));
        const contentLeft = rect.left + borderLeft + Math.max(0, px(style.paddingLeft));
        const contentRight = rect.right - borderRight - Math.max(0, px(style.paddingRight));
        const hostText = (element.textContent || "").trim();
        const hostLineHeight = Number.parseFloat(style.lineHeight);
        const generousLine = Number.isFinite(hostLineHeight) && hostLineHeight >= rect.height - 1;
        const singleLine = hostText.length === 0 || generousLine || rect.height <= fontPx * 2.6;
        const baseHeight = singleLine ? rect.height : fontPx * 1.25;
        const height2 = Math.min(MAX_PSEUDO_ICON_SIDE, Math.max(2, Math.max(baseHeight, fontPx * 1.05)));
        const lineHeight = singleLine ? Math.max(rect.height, height2) : Math.min(rect.height, fontPx * 1.4);
        const y = rect.top + (lineHeight - height2) / 2;
        const x = pseudo === "::after" ? contentRight - advance : contentLeft;
        return { x, y, width: advance, height: height2 };
      }
      if (ps.position === "absolute") {
        const left = ps.left && ps.left !== "auto" ? rect.left + px(ps.left) : rect.left + (rect.width - gw) / 2;
        const top = ps.top && ps.top !== "auto" ? rect.top + px(ps.top) : rect.top + (rect.height - gh) / 2;
        return { x: left, y: top, width: gw, height: gh };
      }
      const display = style.display || "";
      if (/flex/.test(display)) {
        const direction = style.flexDirection || "row";
        const reverse = /-reverse$/.test(direction);
        const column = /^column/.test(direction);
        const before = pseudo === "::before";
        const leftSide = reverse ? !before : before;
        const gap = Math.max(0, px(column ? style.rowGap : style.columnGap || style.gap) || px(style.gap));
        const borderLeft = Math.max(0, px(style.borderLeftWidth)), borderRight = Math.max(0, px(style.borderRightWidth));
        const borderTop = Math.max(0, px(style.borderTopWidth)), borderBottom = Math.max(0, px(style.borderBottomWidth));
        const contentLeft = rect.left + borderLeft + Math.max(0, px(style.paddingLeft));
        const contentRight = rect.right - borderRight - Math.max(0, px(style.paddingRight));
        const contentTop = rect.top + borderTop + Math.max(0, px(style.paddingTop));
        const contentBottom = rect.bottom - borderBottom - Math.max(0, px(style.paddingBottom));
        let kidLeft = Number.POSITIVE_INFINITY, kidRight = Number.NEGATIVE_INFINITY;
        let kidTop = Number.POSITIVE_INFINITY, kidBottom = Number.NEGATIVE_INFINITY;
        const considerKid = (childRect) => {
          if (childRect.width < 2 || childRect.height < 2) return;
          if (childRect.right <= rect.left + 0.5 || childRect.left >= rect.right - 0.5) return;
          kidLeft = Math.min(kidLeft, childRect.left);
          kidRight = Math.max(kidRight, childRect.right);
          kidTop = Math.min(kidTop, childRect.top);
          kidBottom = Math.max(kidBottom, childRect.bottom);
        };
        for (const child of Array.from(element.children)) considerKid(child.getBoundingClientRect());
        for (const node of Array.from(element.childNodes)) {
          if (node.nodeType !== 3 || !(node.textContent || "").trim()) continue;
          try {
            const textRange = document2.createRange();
            textRange.selectNodeContents(node);
            considerKid(textRange.getBoundingClientRect());
          } catch (e) {
          }
        }
        const hasKids = kidRight > kidLeft;
        const justify = style.justifyContent || "normal";
        let x;
        if (hasKids) {
          x = leftSide ? kidLeft - gap - gw : kidRight + gap;
          if (leftSide && x < contentLeft - 0.5) x = contentLeft;
          if (!leftSide && x + gw > contentRight + 0.5) x = contentRight - gw;
        } else if (/center/.test(justify)) {
          x = contentLeft + (contentRight - contentLeft - gw) / 2;
        } else if (/flex-end|end|right/.test(justify)) {
          x = (reverse ? contentLeft : contentRight) - gw;
        } else {
          x = reverse ? contentRight - gw : contentLeft;
        }
        const align = style.alignItems || "";
        const kidCenter = hasKids ? (kidTop + kidBottom) / 2 : (contentTop + contentBottom) / 2;
        let y = kidCenter - gh / 2;
        if (/flex-start|start/.test(align)) y = hasKids ? kidTop : contentTop;
        else if (/flex-end|end/.test(align)) y = (hasKids ? kidBottom : contentBottom) - gh;
        if (ps.position === "relative") {
          const relative = (raw) => {
            if (!raw || raw === "auto") return Number.NaN;
            const value = Number.parseFloat(raw);
            return Number.isFinite(value) ? value : Number.NaN;
          };
          const relLeft = relative(ps.left), relRight = relative(ps.right);
          const relTop = relative(ps.top), relBottom = relative(ps.bottom);
          if (Number.isFinite(relLeft)) x += relLeft;
          else if (Number.isFinite(relRight)) x -= relRight;
          if (Number.isFinite(relTop)) y += relTop;
          else if (Number.isFinite(relBottom)) y -= relBottom;
        }
        return { x, y, width: gw, height: gh };
      }
      if (/grid/.test(display)) return { x: rect.left, y: rect.top, width: gw, height: gh };
      return { x: (rect.left + rect.right) / 2 - gw / 2, y: (rect.top + rect.bottom) / 2 - gh / 2, width: gw, height: gh };
    };
    const glyphPaintsPixels = (fontSpec, glyph, width2, height2, color) => {
      var _a2;
      try {
        const probe = document2.createElement("canvas");
        probe.width = Math.max(1, Math.ceil(width2));
        probe.height = Math.max(1, Math.ceil(height2));
        const ctx = typeof probe.getContext === "function" ? probe.getContext("2d") : null;
        if (!ctx || typeof ctx.fillText !== "function" || typeof ctx.getImageData !== "function") return true;
        const fontPx = Number.parseFloat(((_a2 = /(\d+(?:\.\d+)?)px/.exec(fontSpec)) == null ? void 0 : _a2[1]) || "") || height2;
        ctx.font = fontSpec;
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(glyph, width2 / 2, height2 / 2 + fontPx * 0.02);
        const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 8) return true;
        }
        return false;
      } catch (e) {
        return true;
      }
    };
    const drawPseudoIcons = (element, rect, visible) => {
      if (pseudoIcons >= MAX_PSEUDO_ICONS) {
        pseudoIconDropped++;
        return;
      }
      const tag = element.tagName.toUpperCase();
      if (["IMG", "VIDEO", "SVG", "CANVAS", "IFRAME", "OBJECT", "EMBED"].includes(tag)) return;
      const hostStyle = view.getComputedStyle(element);
      const hostOpacity = composedOpacity(element);
      for (const pseudo of ["::before", "::after"]) {
        if (pseudoIcons >= MAX_PSEUDO_ICONS) {
          pseudoIconDropped++;
          return;
        }
        const ps = view.getComputedStyle(element, pseudo);
        if (!ps) continue;
        const content = (ps.content || "").trim();
        const quoted = /^"(.*)"$/.exec(content) || /^'(.*)'$/.exec(content);
        if (!quoted) continue;
        const glyphs = Array.from(quoted[1]);
        if (glyphs.length !== 1) continue;
        const cp = glyphs[0].codePointAt(0) || 0;
        const isPrivateUse = cp >= 57344 && cp <= 63743 || cp >= 983040 && cp <= 1114111;
        if (!isPrivateUse) continue;
        if (ps.visibility === "hidden" || ps.display === "none") continue;
        if (ps.color && colorAlpha(ps.color) === 0) continue;
        const psOpacityRaw = Number.parseFloat(ps.opacity);
        const glyphAlpha = hostOpacity * (Number.isFinite(psOpacityRaw) ? Math.max(0, Math.min(1, psOpacityRaw)) : 1);
        if (glyphAlpha <= 2e-3) continue;
        const box = pseudoBox(element, hostStyle, ps, pseudo, rect, glyphs[0]);
        const width2 = box.width;
        const height2 = box.height;
        if (!(width2 >= 2 && height2 >= 2)) continue;
        if (width2 > MAX_PSEUDO_ICON_SIDE || height2 > MAX_PSEUDO_ICON_SIDE || width2 * height2 > MAX_PSEUDO_ICON_PIXELS) {
          pseudoIconFailures++;
          continue;
        }
        const canvas = document2.createElement("canvas");
        const scale = 2;
        canvas.width = Math.max(1, Math.ceil(width2 * scale));
        canvas.height = Math.max(1, Math.ceil(height2 * scale));
        const context = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
        if (!context || typeof context.fillText !== "function") continue;
        const rawSize = Number.parseFloat(ps.fontSize) || Math.min(width2, height2);
        const fontPx = Math.round(Math.max(1, Math.min(rawSize * elementZoom(element), Math.max(width2, height2) * 1.25)) * 100) / 100;
        const families = ps.fontFamily || "sans-serif";
        const fontSpec = `${ps.fontStyle || "normal"} ${ps.fontWeight || "400"} ${fontPx}px ${families}`;
        const fonts = document2.fonts;
        if (fonts && typeof fonts.check === "function") {
          let loaded = true;
          try {
            loaded = fonts.check(`${fontPx}px ${families}`, glyphs[0]);
          } catch (e) {
            loaded = true;
          }
          if (!loaded) {
            const key = primaryFontFamily(families).toLowerCase();
            if (!recoveredFontFamilies.has(key)) missingFontFamilies.add(primaryFontFamily(families) || families);
            if (!glyphPaintsPixels(fontSpec, glyphs[0], width2, height2, ps.color || "#000000")) {
              pseudoIconFailures++;
              continue;
            }
          }
        }
        try {
          if (typeof context.scale === "function") context.scale(scale, scale);
          if (typeof context.clearRect === "function") context.clearRect(0, 0, width2, height2);
          if (typeof context.beginPath === "function") {
            const radiusRaw = Number.parseFloat(ps.borderTopLeftRadius) || 0;
            const radius = Math.max(0, Math.min(Math.min(width2, height2) / 2, radiusRaw));
            const boxPath = () => {
              context.beginPath();
              if (radius > 0.5 && typeof context.roundRect === "function") {
                context.roundRect(0, 0, width2, height2, radius);
              } else if (radius > 0.5 && typeof context.arcTo === "function") {
                context.moveTo(radius, 0);
                context.arcTo(width2, 0, width2, height2, radius);
                context.arcTo(width2, height2, 0, height2, radius);
                context.arcTo(0, height2, 0, 0, radius);
                context.arcTo(0, 0, width2, 0, radius);
                context.closePath();
              } else if (typeof context.rect === "function") {
                context.rect(0, 0, width2, height2);
              }
            };
            const background = cssRgba(ps.backgroundColor, glyphAlpha);
            if (background && typeof context.fill === "function") {
              boxPath();
              context.fillStyle = background;
              context.fill();
            }
            const borderWidth = Math.max(
              Number.parseFloat(ps.borderTopWidth || "0") || 0,
              Number.parseFloat(ps.borderRightWidth || "0") || 0,
              Number.parseFloat(ps.borderBottomWidth || "0") || 0,
              Number.parseFloat(ps.borderLeftWidth || "0") || 0
            );
            const borderColor = cssRgba(ps.borderTopColor, glyphAlpha);
            if (borderWidth > 0.25 && borderColor && typeof context.stroke === "function") {
              boxPath();
              context.lineWidth = borderWidth;
              context.strokeStyle = borderColor;
              context.stroke();
            }
          }
          context.font = fontSpec;
          const glyphColor = cssRgba(ps.color || "#000000", glyphAlpha);
          context.fillStyle = glyphAlpha >= 0.999 ? ps.color || "#000000" : glyphColor || ps.color || "#000000";
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText(glyphs[0], width2 / 2, height2 / 2 + fontPx * 0.02);
        } catch (e) {
          pseudoIconFailures++;
          continue;
        }
        let dataUrl = "";
        try {
          dataUrl = typeof canvas.toDataURL === "function" ? canvas.toDataURL("image/png") : "";
        } catch (e) {
          dataUrl = "";
        }
        if (!dataUrl.startsWith("data:image/png;base64,")) {
          pseudoIconFailures++;
          continue;
        }
        const iconData = dataUrl.slice(dataUrl.indexOf(",") + 1);
        if (!iconData || iconData.length * 3 / 4 > MAX_PSEUDO_ICON_BYTES || pseudoIconCharacters + iconData.length > MAX_TOTAL_IMAGE_CHARS2) {
          pseudoIconFailures++;
          continue;
        }
        pseudoIconCharacters += iconData.length;
        const ref = `img://pseudo-icon-${pseudoIcons++}`;
        resources[ref] = { mime: "image/png", data: iconData };
        record(__spreadValues({
          type: "image",
          ref,
          x: rounded2(box.x + view.scrollX),
          y: rounded2(box.y + view.scrollY),
          width: rounded2(width2),
          height: rounded2(height2),
          role: "icon",
          fit: "fill",
          radius: Math.max(0, Number.parseFloat(ps.borderTopLeftRadius) || 0)
        }, clipFieldsFor(rect, visible)), element);
      }
    };
    const controlStaticTextOwners = [];
    const controlStaticTextIndex = /* @__PURE__ */ new Map();
    const ctlOwnerIdx = (el) => {
      let idx = controlStaticTextIndex.get(el);
      if (idx === void 0) {
        idx = controlStaticTextOwners.length;
        controlStaticTextIndex.set(el, idx);
        controlStaticTextOwners.push(el);
      }
      return idx;
    };
    const addControlText = (element, tag, style, rect, textVisible, clipBox) => {
      var _a2;
      if (!textVisible || rect.width < 2 || rect.height < 2 || clipBox === null) return;
      let raw = "";
      let placeholder3 = false;
      if (tag === "INPUT") {
        const input = element;
        const type = (input.type || "text").toLowerCase();
        if (!["text", "search", "email", "url", "tel", "number", "button", "submit", "reset"].includes(type)) return;
        raw = input.value || "";
        if (!raw && input.placeholder && !["button", "submit", "reset"].includes(type)) {
          raw = input.placeholder;
          placeholder3 = true;
        }
      } else if (tag === "TEXTAREA") {
        const area = element;
        raw = area.value || area.placeholder || "";
        placeholder3 = !area.value && Boolean(raw);
      } else if (tag === "SELECT") {
        const select = element;
        raw = ((_a2 = select.options[select.selectedIndex]) == null ? void 0 : _a2.textContent) || "";
      } else return;
      raw = raw.replace(/\u00a0/g, " ");
      const lines = (tag === "TEXTAREA" ? raw.split(/\r?\n/) : [raw.replace(/\s+/g, " ")]).map((line) => line.trim()).filter(Boolean);
      if (!lines.length) return;
      const px = (value) => {
        const n = Number.parseFloat(value);
        return Number.isFinite(n) ? n : 0;
      };
      const origLeft = rect.left + px(style.borderLeftWidth) + px(style.paddingLeft);
      const origRight = rect.right - px(style.borderRightWidth) - px(style.paddingRight);
      const origTop = rect.top + px(style.borderTopWidth) + px(style.paddingTop);
      const origBottom = rect.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
      const left = clipBox ? Math.max(origLeft, clipBox.left) : origLeft;
      const right = clipBox ? Math.min(origRight, clipBox.right) : origRight;
      const top = clipBox ? Math.max(origTop, clipBox.top) : origTop;
      const bottom = clipBox ? Math.min(origBottom, clipBox.bottom) : origBottom;
      if (right - left < 2 || bottom - top < 2) return;
      let fontSize = Number.parseFloat(style.fontSize);
      if (!Number.isFinite(fontSize) || fontSize < 1 || fontSize > 512) return;
      let fontWeight = style.fontWeight;
      let fontStyleValue = style.fontStyle;
      const baseAlpha = style.color ? colorAlpha(style.color) : 1;
      let color = baseAlpha === 0 ? null : androidColor(style.color) || "#111111";
      let placeholderOpacity = 1;
      if (placeholder3) {
        let ps = null;
        try {
          ps = view.getComputedStyle(element, "::placeholder");
        } catch (e) {
          ps = null;
        }
        const psColor = (ps == null ? void 0 : ps.color) || "";
        if (psColor) {
          const alpha = colorAlpha(psColor);
          if (alpha === 0) return;
          const parsedColor = androidColor(psColor);
          if (parsedColor) color = parsedColor;
        }
        const psSize = ps ? Number.parseFloat(ps.fontSize) : Number.NaN;
        if (Number.isFinite(psSize) && psSize >= 1 && psSize <= 512) fontSize = psSize;
        if (ps == null ? void 0 : ps.fontWeight) fontWeight = ps.fontWeight;
        if (ps == null ? void 0 : ps.fontStyle) fontStyleValue = ps.fontStyle;
        if (ps == null ? void 0 : ps.opacity) {
          placeholderOpacity = Number.parseFloat(ps.opacity);
          if (Number.isFinite(placeholderOpacity) && placeholderOpacity <= 0) return;
        }
        if (!color) color = "#757575";
        if (Number.isFinite(placeholderOpacity) && placeholderOpacity < 1) {
          const baseAlpha2 = color.length === 9 ? Number.parseInt(color.slice(1, 3), 16) / 255 : 1;
          const alpha = Math.round(Math.max(0, Math.min(1, baseAlpha2 * placeholderOpacity)) * 255);
          if (alpha <= 0) return;
          color = `#${alpha.toString(16).padStart(2, "0")}${color.slice(-6)}`.toUpperCase();
        }
      } else if (!color) return;
      const weight = Number.parseInt(fontWeight, 10);
      const bold = /bold/i.test(fontWeight) || Number.isFinite(weight) && weight >= 600;
      const italic = /italic|oblique/i.test(fontStyleValue || "");
      const lineHeightCss = Number.parseFloat(style.lineHeight);
      const lineHeight = Number.isFinite(lineHeightCss) && lineHeightCss > 0 ? lineHeightCss : fontSize * 1.25;
      const contentWidth = right - left;
      const origContentHeight = origBottom - origTop;
      const startY = tag === "TEXTAREA" ? origTop : origTop + Math.max(0, (origContentHeight - lineHeight) / 2);
      let align = style.textAlign || "left";
      if (align === "start") align = style.direction === "rtl" ? "right" : "left";
      for (let index = 0; index < lines.length && index < 20; index++) {
        const lineTop = startY + index * lineHeight;
        const lineBot = lineTop + lineHeight;
        if (lineTop >= bottom) break;
        const visLineTop = Math.max(lineTop, top);
        const visLineBot = Math.min(lineBot, bottom);
        if (visLineBot - visLineTop < 2) continue;
        const lineText = truncateUtf162(lines[index], MAX_STRUCTURED_TEXT_LINE_CHARS);
        if (!lineText.trim()) continue;
        const measured = estimateControlTextWidth(lineText, fontSize, style.fontFamily, bold, italic);
        const width2 = Math.min(contentWidth, Math.max(fontSize, measured + fontSize * 0.12));
        const indent = index === 0 ? Math.max(0, px(style.textIndent)) : 0;
        let x = left + indent;
        if (align === "center") x = left + (contentWidth - width2) / 2 + indent;
        else if (align === "right" || align === "end") x = right - width2;
        if (x + width2 > right + 0.5) x = Math.max(left, right - width2);
        record({
          type: "text",
          text: lineText,
          x: rounded2(x + view.scrollX),
          y: rounded2(visLineTop + view.scrollY),
          width: rounded2(Math.min(width2, right - x)),
          height: rounded2(visLineBot - visLineTop),
          fontSize,
          bold,
          italic,
          color,
          clipX: true,
          __ctlIdx: ctlOwnerIdx(element)
        }, element);
      }
    };
    const addShadowMedia = (host) => {
      const root = host.shadowRoot;
      if (!root || typeof root.querySelectorAll !== "function") return false;
      let added = false;
      let sawMedia = false;
      const candidates = Array.from(root.querySelectorAll("video, img, svg, canvas")).slice(0, 16);
      for (const node of candidates) {
        const mediaTag = node.tagName.toUpperCase();
        const mediaRect = node.getBoundingClientRect();
        if (!(mediaRect.width >= 8 && mediaRect.height >= 8)) continue;
        const mediaStyle = view.getComputedStyle(node);
        if (mediaStyle.display === "none" || mediaStyle.visibility === "hidden") continue;
        sawMedia = true;
        if (mediaTag === "VIDEO") {
          const video = node;
          const poster = (video.poster || "").trim();
          if (poster) {
            try {
              addImage(node, new URL(poster, sourceUrl).href, "image", mediaStyle);
              added = true;
            } catch (e) {
            }
          } else if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
            try {
              const frame = document2.createElement("canvas");
              frame.width = Math.min(1024, video.videoWidth);
              frame.height = Math.max(1, Math.round(frame.width * video.videoHeight / video.videoWidth));
              const context = typeof frame.getContext === "function" ? frame.getContext("2d") : null;
              if (context) {
                context.drawImage(video, 0, 0, frame.width, frame.height);
                const dataUrl = typeof frame.toDataURL === "function" ? frame.toDataURL("image/png") : "";
                if (dataUrl.startsWith("data:image/png;base64,")) {
                  addImage(node, dataUrl, "image", mediaStyle);
                  added = true;
                }
              }
            } catch (e) {
            }
          }
        } else if (mediaTag === "IMG") {
          const imageUrl = imageSource(node);
          if (imageUrl) {
            try {
              addImage(node, new URL(imageUrl, sourceUrl).href, "image", mediaStyle);
              added = true;
            } catch (e) {
            }
          }
        } else if (mediaTag === "SVG") addFallback(node, "icon", false, false);
        else if (mediaTag === "CANVAS") addFallback(node, "fallback", false, true);
      }
      return added || sawMedia;
    };
    const omittedFixedOverlays = findOverlappingFixedOverlays(document2, view);
    const duplicateFixedOverlays = findDuplicateFixedOverlays(document2, view);
    const omittedNodes = /* @__PURE__ */ new WeakSet();
    let omittedNodeBudget = 5e3;
    for (const root of [...omittedFixedOverlays, ...duplicateFixedOverlays]) {
      omittedNodes.add(root);
      for (const sub of root.querySelectorAll("*")) {
        if (omittedNodeBudget-- <= 0) break;
        omittedNodes.add(sub);
      }
    }
    const blockContainerCache = /* @__PURE__ */ new WeakMap();
    const blockContainerOf = (element) => {
      const cached = blockContainerCache.get(element);
      if (cached) return cached;
      let result = element;
      let node = element;
      for (let depth = 0; node && depth < 10; depth++) {
        let display = "";
        try {
          display = view.getComputedStyle(node).display || "";
        } catch (e) {
          display = "";
        }
        if (display && display !== "inline" && display !== "contents" && !/^inline-/.test(display)) {
          result = node;
          break;
        }
        node = node.parentElement;
      }
      blockContainerCache.set(element, result);
      return result;
    };
    const containerLines = /* @__PURE__ */ new Map();
    let pendingJoin = null;
    const shadowTextCollected = /* @__PURE__ */ new WeakSet();
    const verticalLossHosts = /* @__PURE__ */ new WeakSet();
    const transformLossHosts = /* @__PURE__ */ new WeakSet();
    const trackLossHosts = /* @__PURE__ */ new WeakSet();
    let shadowTextNodeCapOmitted = 0;
    let shadowIncompleteLayoutCount = 0;
    let shadowCharTruncatedCount = 0;
    const collectOpenShadowText = (shadowRoot, host, depth = 0) => {
      if (depth > 32 || shadowTextCollected.has(shadowRoot)) return;
      shadowTextCollected.add(shadowRoot);
      const innerWalker = document2.createTreeWalker(
        shadowRoot,
        1 | 4
        /* element and text */
      );
      let current2 = innerWalker.nextNode();
      let localCount = 0;
      while (current2) {
        checkpoint2(options);
        const nextNode = innerWalker.nextNode();
        if (current2.nodeType === view.Node.ELEMENT_NODE) {
          const el = current2;
          const nested = el.shadowRoot;
          if (nested) collectOpenShadowText(nested, el, depth + 1);
          current2 = nextNode;
          continue;
        }
        const tn = current2;
        current2 = nextNode;
        if (localCount >= 2e3) {
          if ((tn.textContent || "").trim()) shadowTextNodeCapOmitted++;
          continue;
        }
        localCount++;
        const p = tn.parentElement || host;
        if (!(tn.textContent || "").trim()) continue;
        if (p.closest("script,style,noscript,svg,canvas") || !visibleTextParent(p, view, { ignoreAriaHidden })) continue;
        const st = view.getComputedStyle(p);
        const fs = Number.parseFloat(st.fontSize);
        if (!Number.isFinite(fs) || fs < 1 || fs > 512) continue;
        const lsParsed = !st.letterSpacing || st.letterSpacing === "normal" ? 0 : Number.parseFloat(st.letterSpacing);
        const lsValue = Number.isFinite(lsParsed) ? rounded2(Math.max(-100, Math.min(100, lsParsed))) : 0;
        const tt = (st.textTransform || "").trim();
        const laid = textNodeLines(document2, tn, __spreadProps(__spreadValues({}, options), { contextElement: p }));
        if (!laid.complete) shadowIncompleteLayoutCount++;
        for (const ln of laid.lines) {
          const lr = ln.rect;
          if (lr.width <= 0 || lr.height <= 0) continue;
          if (Number.isFinite(lsParsed) && Math.abs(lsParsed) > 100 && !trackLossHosts.has(p)) {
            trackLossHosts.add(p);
            pushLoss({ code: "UNSUPPORTED_TEXT", count: 1, bbox: { x: rounded2(lr.left + view.scrollX), y: rounded2(lr.top + view.scrollY), width: Math.max(1, rounded2(lr.width)), height: Math.max(1, rounded2(lr.height)) }, mechanism: "M8", severity: "warn", category: "F6", reason: `letter-spacing ${lsParsed}px clamped to ${lsValue}px contract bound` });
          }
          const transformedFull = applyCssTextTransform(ln.text, ["uppercase", "lowercase", "capitalize"].includes(tt) ? tt : "");
          const txt = truncateUtf162(transformedFull, MAX_STRUCTURED_TEXT_LINE_CHARS);
          if (txt.length !== transformedFull.length || ln.text.length > MAX_STRUCTURED_TEXT_LINE_CHARS) shadowCharTruncatedCount++;
          if (!txt.trim()) continue;
          const out = __spreadValues(__spreadValues({
            type: "text",
            text: txt,
            x: rounded2(lr.left + view.scrollX),
            y: rounded2(lr.top + view.scrollY),
            width: rounded2(lr.width),
            height: rounded2(lr.height),
            fontSize: fs,
            bold: /bold/.test(st.fontWeight) || Number.parseInt(st.fontWeight, 10) >= 600,
            italic: /italic|oblique/.test(st.fontStyle),
            color: androidColor(st.color) || "#111111",
            clipX: ln.clipX === true
          }, lsValue !== 0 ? { letterSpacing: lsValue } : {}), tt && ["uppercase", "lowercase", "capitalize"].includes(tt) ? { textTransform: tt } : {});
          record(out, p);
        }
      }
    };
    if (options.interactionState !== "expand-all") {
      const closedDetails = Array.from(document2.querySelectorAll("details:not([open])")).slice(0, 500);
      if (closedDetails.length) {
        pushLoss({ code: "INTERACTION_LIMIT_DOC", count: closedDetails.length, bbox: null, mechanism: "M2", severity: "info", reason: `Natural visible-state envelope keeps ${closedDetails.length} <details> collapsed (no hover/focus or click simulation); select expand-all to open static details` });
        warnings.push(`${closedDetails.length} \u4E2A\u6298\u53E0 <details> \u6309\u5F53\u524D\u81EA\u7136\u53EF\u89C1\u6001\u4FDD\u7559\u5173\u95ED\u72B6\u6001\uFF08\u672A\u81EA\u52A8\u5C55\u5F00\uFF1B\u53EF\u5728\u5305\u7EDC\u83DC\u5355\u9009\u62E9\u5C55\u5F00\u5168\u90E8\uFF09`);
      }
    } else {
      pushLoss({ code: "INTERACTION_LIMIT_DOC", count: 1, bbox: null, mechanism: "M2", severity: "info", reason: "expand-all envelope statically opened <details> only; JS-driven tabs/accordions/hover states are not simulated" });
    }
    let wideGamutDetected = false;
    try {
      wideGamutDetected = Array.from(document2.querySelectorAll("[style]")).slice(0, 2e3).some((el) => /display-p3|rec2020/i.test(el.getAttribute("style") || ""));
      if (!wideGamutDetected) {
        for (const sheet of Array.from(document2.styleSheets || []).slice(0, 20)) {
          try {
            const text = sheet.cssRules ? Array.from(sheet.cssRules).slice(0, 300).map((r) => r.cssText).join("\n") : "";
            if (/display-p3|rec2020/i.test(text)) {
              wideGamutDetected = true;
              break;
            }
          } catch (e) {
          }
        }
      }
    } catch (e) {
    }
    if (wideGamutDetected) {
      pushLoss({ code: "WIDE_GAMUT_L2", count: 1, bbox: null, mechanism: "M9", severity: "warn", category: "F5", reason: "Page uses display-p3/rec2020 wide-gamut colours; captured under default sRGB reference with gamut mapping/clipping (L2). Wide-gamut ICC capture remains gated on device+viewer verification." });
    }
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
        if (!parent || omittedNodes.has(parent) || !(text.textContent || "").trim() || parent.closest("svg,canvas,script,style,noscript,iframe,object,embed")) {
          current = walker.nextNode();
          continue;
        }
        const textVisible2 = visibleTextParent(parent, view, { ignoreAriaHidden }) || !ignoreAriaHidden && visibleAriaHiddenTickerText(parent, view);
        if (!textVisible2) {
          current = walker.nextNode();
          continue;
        }
        const style2 = view.getComputedStyle(parent);
        if (style2.writingMode && style2.writingMode !== "horizontal-tb" && !verticalLossHosts.has(parent)) {
          verticalLossHosts.add(parent);
          pushLoss({ code: "UNSUPPORTED_TEXT", count: 1, bbox: sourceBbox(parent), mechanism: "M11", severity: "warn", category: "F6", reason: `vertical writing-mode=${style2.writingMode} kept as selectable text with horizontal approximated glyph direction (not pixel-identical)` });
        }
        const fontSize = Number.parseFloat(style2.fontSize);
        if (!Number.isFinite(fontSize) || fontSize < 1) {
          current = walker.nextNode();
          continue;
        }
        if (fontSize > 512) {
          truncatedText = true;
          current = walker.nextNode();
          continue;
        }
        const laidOut2 = textNodeLines(document2, text, options);
        if (!laidOut2.complete) truncatedText = true;
        if (pendingJoin && pendingJoin.target !== text) pendingJoin = null;
        let joinNextSpace = false;
        let joinSibling = null;
        if (/\s$/.test(text.textContent || "") && laidOut2.lines.length) {
          let sibling = text.nextSibling;
          while (sibling && sibling.nodeType !== 3 && (sibling.nodeType === 8 || !(sibling.textContent || "").trim())) sibling = sibling.nextSibling;
          if (sibling && sibling.nodeType === 3 && (sibling.textContent || "").trim()) {
            const rawNext = sibling.textContent || "";
            let firstIndex = 0;
            while (firstIndex < rawNext.length && /\s/.test(rawNext[firstIndex])) firstIndex++;
            try {
              const probe = document2.createRange();
              probe.setStart(sibling, firstIndex);
              probe.setEnd(sibling, Math.min(rawNext.length, firstIndex + 1));
              const nextBox = Array.from(probe.getClientRects()).filter((r) => r.width > 0 && r.height > 0)[0];
              const lastLine = laidOut2.lines[laidOut2.lines.length - 1];
              const lastCenter = (lastLine.rect.top + lastLine.rect.bottom) / 2;
              const nextCenter = nextBox ? (nextBox.top + nextBox.bottom) / 2 : Number.NaN;
              if (nextBox && Math.abs(nextCenter - lastCenter) <= Math.max(3, lastLine.rect.height * 0.6) && nextBox.left >= lastLine.rect.right - 2 && nextBox.left <= lastLine.rect.right + fontSize * 0.75 && sibling.parentElement === parent) {
                joinNextSpace = true;
                joinSibling = sibling;
              }
            } catch (e) {
            }
          }
        }
        const textClip = contentClipBox(document2, parent);
        const weight = Number.parseInt(style2.fontWeight, 10);
        const bold = /bold/i.test(style2.fontWeight) || Number.isFinite(weight) && weight >= 600;
        const color = androidColor(style2.color) || "#111111";
        const decoration2 = resolvedTextDecoration(parent, view);
        const decorationColor = decoration2.line && decoration2.color ? androidColor(decoration2.color) : null;
        for (let lineIndex = 0; lineIndex < laidOut2.lines.length; lineIndex++) {
          const line = laidOut2.lines[lineIndex];
          const lr = line.rect;
          if (lr.right <= textClip.left + 0.5 || lr.left >= textClip.right - 0.5 || lr.bottom <= textClip.top + 0.5 || lr.top >= textClip.bottom - 0.5) continue;
          const ttRaw = (style2.textTransform || "").trim();
          const ttSupported = Boolean(ttRaw && ["uppercase", "lowercase", "capitalize"].includes(ttRaw));
          const transformedFull = applyCssTextTransform(line.text, ttSupported ? ttRaw : "");
          const lineText = truncateUtf162(transformedFull, MAX_STRUCTURED_TEXT_LINE_CHARS);
          if (lineText.length !== transformedFull.length || line.text.length > MAX_STRUCTURED_TEXT_LINE_CHARS) truncatedText = true;
          if (ttRaw && !ttSupported && ttRaw !== "none" && !transformLossHosts.has(parent)) {
            transformLossHosts.add(parent);
            pushLoss({ code: "UNSUPPORTED_TEXT", count: 1, bbox: { x: rounded2(lr.left + view.scrollX), y: rounded2(lr.top + view.scrollY), width: Math.max(1, rounded2(lr.width)), height: Math.max(1, rounded2(lr.height)) }, mechanism: "M8", severity: "warn", category: "F6", reason: `Unsupported CSS text-transform=${cleanSingleLine(ttRaw, 40)}; original text kept` });
          }
          const lsParsed = !style2.letterSpacing || style2.letterSpacing === "normal" ? 0 : Number.parseFloat(style2.letterSpacing);
          const lsValue = Number.isFinite(lsParsed) ? rounded2(Math.max(-100, Math.min(100, lsParsed))) : 0;
          if (Number.isFinite(lsParsed) && Math.abs(lsParsed) > 100 && !trackLossHosts.has(parent)) {
            trackLossHosts.add(parent);
            pushLoss({ code: "UNSUPPORTED_TEXT", count: 1, bbox: { x: rounded2(lr.left + view.scrollX), y: rounded2(lr.top + view.scrollY), width: Math.max(1, rounded2(lr.width)), height: Math.max(1, rounded2(lr.height)) }, mechanism: "M8", severity: "warn", category: "F6", reason: `letter-spacing ${lsParsed}px clamped to ${lsValue}px contract bound` });
          }
          if (!lineText.trim()) continue;
          const container = blockContainerOf(parent);
          if (lineIndex === 0 && pendingJoin && pendingJoin.target === text) {
            const merged = pendingJoin.element;
            pendingJoin = null;
            merged.text = `${merged.text}${lineText}`;
            merged.width = rounded2(line.rect.right + view.scrollX - merged.x);
            const bucket2 = containerLines.get(container);
            const lineBand2 = { top: merged.y, bottom: merged.y + merged.height };
            if (bucket2) bucket2.push(lineBand2);
            else containerLines.set(container, [lineBand2]);
            continue;
          }
          const joinSpace = joinNextSpace && lineIndex === laidOut2.lines.length - 1 && !/\s$/.test(lineText);
          const elementOut = __spreadValues(__spreadValues(__spreadValues({
            type: "text",
            text: joinSpace ? `${lineText} ` : lineText,
            x: rounded2(line.rect.left + view.scrollX),
            y: rounded2(line.rect.top + view.scrollY),
            // The browser's line box width already includes a trailing space that was stripped from
            // `line.text`; padding it further made native's exact-glyph spreader stretch the visible
            // glyphs into the gap ("© Microsoft2026" on v0.3.19).
            width: rounded2(line.rect.width),
            height: rounded2(line.rect.height),
            fontSize,
            bold,
            italic: /italic|oblique/i.test(style2.fontStyle),
            color,
            clipX: line.clipX === true
          }, lsValue !== 0 ? { letterSpacing: lsValue } : {}), ttSupported ? { textTransform: ttRaw } : {}), style2.writingMode && style2.writingMode !== "horizontal-tb" && ["horizontal-tb", "vertical-rl", "vertical-lr"].includes(style2.writingMode) ? { writingMode: style2.writingMode } : {});
          if (decoration2.line) {
            elementOut.textDecoration = decoration2.line;
            if (decorationColor && decorationColor !== color) elementOut.textDecorationColor = decorationColor;
          }
          const bucket = containerLines.get(container);
          const lineBand = { top: elementOut.y, bottom: elementOut.y + elementOut.height };
          if (bucket) bucket.push(lineBand);
          else containerLines.set(container, [lineBand]);
          const recordedText = record(elementOut, text);
          if (joinSpace && joinSibling) pendingJoin = { target: joinSibling, element: recordedText };
        }
        current = walker.nextNode();
        continue;
      }
      const element = current;
      const tag = element.tagName.toUpperCase();
      const textVisible = visibleTextParent(element, view, { ignoreAriaHidden });
      const decorationOnly = !textVisible && visibleDecorationParent(element, view);
      const isOpaqueEmbed = tag === "IFRAME" || tag === "OBJECT" || tag === "EMBED";
      if (omittedNodes.has(element) || element.matches(OWN_UI2) || element.closest(OWN_UI2) || ((_b = element.parentElement) == null ? void 0 : _b.closest("svg,canvas,iframe,object,embed")) || element.closest("[hidden],[inert],script,style,noscript") || !textVisible && !decorationOnly && !hasPseudoBackgroundLayer(element) && !isOpaqueEmbed) {
        current = walker.nextNode();
        continue;
      }
      const rect = element.getBoundingClientRect();
      const style = view.getComputedStyle(element);
      const shadow = element.shadowRoot;
      if (shadow) collectOpenShadowText(shadow, element);
      if (!shadow && tag.includes("-") && element.childElementCount === 0 && !(element.textContent || "").trim() && rect.width >= 8 && rect.height >= 8 && elementVisibleBox(element)) {
        pushLoss({ code: "OPAQUE_REGION", count: 1, bbox: sourceBbox(element), mechanism: "M1", severity: "opaque", category: "F1", reason: "Custom element without open shadow or child DOM may be a closed-shadow host: internal text is not enumerable" });
      }
      if (shadow && tag.includes("-") && typeof shadow.querySelectorAll === "function" && addShadowMedia(element)) {
        current = walker.nextNode();
        continue;
      }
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
        } else {
          unsupported++;
          pushLoss({ code: "OPAQUE_REGION", count: 1, bbox: sourceBbox(element), mechanism: "M4", severity: "opaque", category: "F2", reason: "Video without poster cannot be represented statically in semantic contract; appearance region not captured and ledgered" });
        }
      } else if (tag === "SVG") addFallback(element, "icon", false, false);
      else if (tag === "CANVAS") {
        addFallback(element, "fallback", false, true);
        pushLoss({ code: "OPAQUE_TEXT", count: 1, bbox: sourceBbox(element), mechanism: "M1", severity: "opaque", category: "F2", reason: "Canvas/WebGL internal text is painted in pixel buffer and not enumerable as DOM text" });
      } else if (["IFRAME", "OBJECT", "EMBED"].includes(tag)) {
        unsupported++;
        pushLoss({ code: "OPAQUE_REGION", count: 1, bbox: sourceBbox(element), mechanism: "M1", severity: "opaque", category: "F1", reason: `<${tag.toLowerCase()}> embedded region cannot be enumerated into DOM text (cross-origin or opaque plugin); ledgered explicitly` });
      } else if (rect.width > 0 && rect.height > 0) {
        const visible = elementVisibleBox(element);
        if (visible) addPseudoBackground(element, rect, visible);
        const hasClipPath = Boolean(style.clipPath && style.clipPath !== "none" && !clipPathIsFullRect(style.clipPath, rect.width, rect.height));
        const hasMaskImage = Boolean(style.maskImage && style.maskImage !== "none");
        const hasBlend = Boolean(style.mixBlendMode && style.mixBlendMode !== "normal");
        let gradientBands = null;
        if (!hasClipPath && !hasMaskImage && !hasBlend && visible && style.backgroundImage && style.backgroundImage !== "none") {
          const gradientClip = (_c = elementDecorationBox(element)) != null ? _c : visible;
          gradientBands = linearGradientRects(style.backgroundImage, rect, style, view, gradientClip);
        }
        const complex = Boolean(style.backgroundImage && style.backgroundImage !== "none" && !gradientBands || hasClipPath || hasMaskImage);
        if (complex || hasBlend) {
          addFallback(element, "fallback", true, true);
          if (hasBlend) {
            pushLoss({ code: "BLEND_RASTERIZED", count: 1, bbox: sourceBbox(element), mechanism: "M9", severity: "degraded", category: "F5", reason: `mix-blend-mode=${style.mixBlendMode} has no PDF display-list state here; decoration rasterized locally and ledgered` });
          }
          if (visible) drawPseudoIcons(element, rect, visible);
        } else {
          if (visible) {
            const ancestorClip = visibleAncestorClipBox(document2, element);
            const shadowClip = {
              x: Math.max(0, ancestorClip.left + view.scrollX),
              y: Math.max(0, ancestorClip.top + view.scrollY),
              right: Math.min(width, ancestorClip.right + view.scrollX),
              bottom: Math.min(height, ancestorClip.bottom + view.scrollY)
            };
            for (const item of boxShadowRects(style, rect, Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0), view)) {
              const clipped = clampStructuredRect(item, shadowClip);
              if (clipped) record(clipped, element);
            }
            const decorationBox = (_d = elementDecorationBox(element)) != null ? _d : visible;
            if (gradientBands) {
              const fill = androidColor(style.backgroundColor);
              if (fill) {
                const baseFill = {
                  type: "rect",
                  x: rounded2(rect.left + view.scrollX),
                  y: rounded2(rect.top + view.scrollY),
                  width: rounded2(rect.width),
                  height: rounded2(rect.height),
                  fill,
                  radius: Math.max(0, Number.parseFloat(style.borderTopLeftRadius) || 0)
                };
                const clippedFill = clampStructuredRect(baseFill, decorationBox);
                if (clippedFill) record(clippedFill, element);
              }
              for (const band of gradientBands) record(band, element);
              for (const item of decoration(element, style, rect, view, false)) {
                const clipped = clampStructuredRect(item, decorationBox);
                if (clipped) record(clipped, element);
              }
            } else {
              for (const item of decoration(element, style, rect, view)) {
                const clipped = clampStructuredRect(item, decorationBox);
                if (clipped) record(clipped, element);
              }
            }
            drawPseudoIcons(element, rect, visible);
          }
        }
      }
      if (textVisible && (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT")) {
        addControlText(element, tag, style, rect, textVisible, visibleElementClipBox(document2, element));
      }
      current = walker.nextNode();
    }
    let rejectedBlankFallbacks = 0;
    const checkFallbackBlank = async (data) => {
      if (!data || data.length <= 32) return false;
      try {
        const ImageCtor = view.Image;
        const img = await new Promise((resolve) => {
          var _a2;
          const image = new ImageCtor();
          let done = false;
          const finish = (v) => {
            if (!done) {
              done = true;
              resolve(v);
            }
          };
          const timer = setTimeout(() => finish(null), 4e3);
          (_a2 = timer.unref) == null ? void 0 : _a2.call(timer);
          image.onload = () => {
            clearTimeout(timer);
            finish(image);
          };
          image.onerror = () => {
            clearTimeout(timer);
            finish(null);
          };
          image.src = `data:image/png;base64,${data}`;
        });
        if (!img || !img.naturalWidth || !img.naturalHeight) return false;
        const probe = document2.createElement("canvas");
        const pw = Math.min(64, img.naturalWidth), ph = Math.min(64, img.naturalHeight);
        probe.width = pw;
        probe.height = ph;
        const ctx = probe.getContext("2d");
        if (!ctx) return false;
        ctx.drawImage(img, 0, 0, pw, ph);
        const pixels = ctx.getImageData(0, 0, pw, ph).data;
        probe.width = 1;
        probe.height = 1;
        let sumL = 0, sumL2 = 0, sumA = 0, n = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const a = pixels[i + 3];
          sumA += a;
          const af = a / 255;
          const r = pixels[i] * af + 255 * (1 - af);
          const g = pixels[i + 1] * af + 255 * (1 - af);
          const b = pixels[i + 2] * af + 255 * (1 - af);
          const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sumL += l;
          sumL2 += l * l;
          n++;
        }
        if (!n) return false;
        const meanA = sumA / n, meanL = sumL / n, stdL = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
        return meanA < 6 || meanL < 12 && stdL < 12;
      } catch (e) {
        return false;
      }
    };
    let cursor = 0;
    let failedFallbacks = 0;
    let rasterizeFailedFallbacks = 0;
    let budgetRejectedInFlight = 0;
    let complexFallbacks = 0;
    let totalCharacters = pseudoIconCharacters;
    const failedRefs = /* @__PURE__ */ new Set();
    const fallbackWarnings = [];
    let fatal = false;
    let budgetStopped = false;
    const worker = async () => {
      var _a2;
      while (!fatal && !budgetStopped && cursor < fallbackTasks.length) {
        checkpoint2(options);
        const index = cursor++;
        const task = fallbackTasks[index];
        try {
          const resource = await rasterizeIndependentElement(document2, task.element, __spreadProps(__spreadValues(__spreadValues({}, options), task.options || {}), {
            decorationOnly: task.decorationOnly
          }));
          if (await checkFallbackBlank(resource.data)) {
            failedRefs.add(task.ref);
            failedFallbacks++;
            rejectedBlankFallbacks++;
            pushLoss({ code: "FALLBACK_BLANK_REJECTED", count: 1, bbox: sourceBbox(task.element), mechanism: "M4", severity: "degraded", category: "F2", reason: "Local fallback rejected by pixel alpha/variance check (blank or near-black frame); not accepted as preserved appearance" });
            continue;
          }
          if (totalCharacters + resource.data.length > MAX_TOTAL_IMAGE_CHARS2) {
            budgetStopped = true;
            budgetRejectedInFlight++;
            failedRefs.add(task.ref);
            failedFallbacks++;
            break;
          }
          totalCharacters += resource.data.length;
          resources[task.ref] = resource;
          if (resource.warnings) {
            for (const warning of resource.warnings) if (!fallbackWarnings.includes(warning)) fallbackWarnings.push(warning);
          }
          if (task.complex) complexFallbacks++;
        } catch (error) {
          const code = error instanceof Error ? error.message : "UNKNOWN";
          if (code === "CANCELLED") {
            fatal = true;
            throw error;
          }
          failedRefs.add(task.ref);
          failedFallbacks++;
          rasterizeFailedFallbacks++;
        } finally {
          (_a2 = options.onProgress) == null ? void 0 : _a2.call(options, index + 1, fallbackTasks.length, "resources");
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, fallbackTasks.length) }, worker));
    if (budgetStopped) {
      for (let i = cursor; i < fallbackTasks.length; i++) failedRefs.add(fallbackTasks[i].ref);
    }
    const budgetSkippedTotal = budgetStopped ? budgetRejectedInFlight + Math.max(0, fallbackTasks.length - cursor) : 0;
    const compareAnchors = (a, b) => {
      const ta = a ? a.tier : 1;
      const tb = b ? b.tier : 1;
      if (ta !== tb) return ta - tb;
      if (a && b) {
        if ((ta === 0 || ta === 3) && a.z !== b.z) return a.z - b.z;
        if (a.preorder !== b.preorder) return a.preorder - b.preorder;
      }
      return 0;
    };
    const comparePaintOrder = (a, b) => {
      const shared = Math.min(a.anchors.length, b.anchors.length);
      for (let i = 0; i < shared; i++) {
        const left = a.anchors[i];
        const right = b.anchors[i];
        if (left.preorder !== right.preorder || left.tier !== right.tier || left.z !== right.z) {
          return compareAnchors(left, right);
        }
      }
      const result = compareAnchors(
        a.anchors.length > shared ? a.anchors[shared] : null,
        b.anchors.length > shared ? b.anchors[shared] : null
      );
      return result !== 0 ? result : a.order - b.order;
    };
    const overlapFraction = (a, b) => {
      const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (w <= 0 || h <= 0) return 0;
      const smaller = Math.min(a.width * a.height, b.width * b.height);
      return smaller > 0 ? w * h / smaller : 0;
    };
    const pendingImageRefs = new Set(images.map((im) => im.ref));
    const domOrdered = records.filter((item) => !(item.element.type === "image" && (failedRefs.has(item.element.ref) || !(item.element.ref in resources) && !pendingImageRefs.has(item.element.ref)))).sort((a, b) => a.order - b.order);
    const paintOrdered = [];
    for (let i = domOrdered.length - 1; i >= 0; i--) {
      const item = domOrdered[i];
      let insertAt = 0;
      for (let j = paintOrdered.length - 1; j >= 0; j--) {
        const later = paintOrdered[j];
        const overlap = overlapFraction(item.element, later.element);
        const threshold = item.element.type === "text" || later.element.type === "text" ? 0.15 : 0.3;
        if (overlap < threshold) continue;
        if (comparePaintOrder(item, later) <= 0) continue;
        insertAt = j + 1;
        break;
      }
      paintOrdered.splice(insertAt, 0, item);
    }
    const finalElements = paintOrdered.map((item) => item.element);
    if (!finalElements.length) throw new Error("EMPTY_PAGE");
    const textLineSpans = finalElements.filter((element) => element.type === "text").map((element) => ({ top: element.y, bottom: element.y + element.height }));
    const cardKeepSpans = collectCardKeepSpans(document2, view, width, height, idealHeight, __spreadProps(__spreadValues({}, options), { omitElements: omittedNodes, ignoreAriaHidden }));
    const paragraphKeepSpans = [];
    for (const lines of Array.from(containerLines.values())) {
      if (lines.length < 2) continue;
      const rows = [];
      for (const line of [...lines].sort((a, b) => a.top - b.top || a.bottom - b.bottom)) {
        const last = rows[rows.length - 1];
        if (last && line.top < last.bottom - 2 && Math.abs(line.top - last.top) < Math.max(4, (last.bottom - last.top) * 0.5)) {
          last.bottom = Math.max(last.bottom, line.bottom);
        } else rows.push({ top: line.top, bottom: line.bottom });
      }
      if (rows.length < 2) continue;
      paragraphKeepSpans.push({ top: rows[0].top, bottom: rows[1].bottom });
      if (rows.length >= 3) paragraphKeepSpans.push({ top: rows[rows.length - 2].top, bottom: rows[rows.length - 1].bottom });
    }
    const formData = collectLayoutFormFields(document2, __spreadProps(__spreadValues({}, options), { ignoreAriaHidden }));
    const keepSpans = textLineSpans;
    const requestedEnvelopeStrategy = options.envelopeStrategy === "viewport-sequence" ? "viewport-sequence" : "document";
    const envelopeStrategy = "document";
    if (requestedEnvelopeStrategy !== envelopeStrategy) {
      pushLoss({
        code: "ENVELOPE_POLICY_APPLIED",
        count: 1,
        bbox: null,
        mechanism: "M7",
        severity: "info",
        reason: "Semantic display-list capture executes static document flow (strategy=document, stickyMode=in-flow, fixedMode=once-ledger); requested viewport-sequence envelope is only executed by visual-complete raster capture"
      });
      warnings.push("\u8BED\u4E49\u663E\u793A\u5217\u8868\u6309\u9759\u6001\u6587\u6863\u6D41\u6355\u83B7\uFF08envelope.strategy=document, stickyMode=in-flow, fixedMode=once-ledger\uFF09\uFF1B\u8BF7\u6C42\u7684 viewport-sequence \u5305\u7EDC\u4EC5\u7531\u89C6\u89C9\u5B8C\u5907\u6805\u683C\u6A21\u5F0F\u6267\u884C\uFF08ENVELOPE_POLICY_APPLIED\uFF09");
    }
    const interactionState = options.interactionState === "expand-all" ? "expand-all" : "visible";
    const hCap = Number.isFinite(options.hCap) && options.hCap >= 64 ? Math.floor(options.hCap) : DEFAULT_H_CAP;
    const pCap = Number.isFinite(options.maxPages) ? Math.max(1, Math.min(MAX_STRUCTURED_PAGES, Math.floor(options.maxPages))) : DEFAULT_P_CAP;
    const plannedSourceHeight = Math.min(height, hCap);
    const sliceIdealHeight = Math.max(1, Math.floor((idealHeight - 0.01) * 1e3) / 1e3);
    const plan = planStructuredSlices(plannedSourceHeight, sliceIdealHeight, boundaryHints.filter((b) => b > 0 && b < plannedSourceHeight), pCap, keepSpans, __spreadProps(__spreadValues({}, options.shouldCancel ? { shouldCancel: options.shouldCancel } : {}), {
      softSpans: [
        ...cardKeepSpans.filter((span) => span.top < plannedSourceHeight),
        ...paragraphKeepSpans.filter((span) => span.top < plannedSourceHeight && span.bottom - span.top <= sliceIdealHeight * 1.5).map((span) => __spreadProps(__spreadValues({}, span), { atomic: true })),
        ...formData.items.map((item) => ({ top: Math.max(0, Math.min(plannedSourceHeight, item.docY)), bottom: Math.max(0, Math.min(plannedSourceHeight, item.docY + item.heightCss)), atomic: true })).filter((span) => span.bottom - span.top >= 6)
      ]
    }));
    if (!plan.slices.length) throw new Error("EMPTY_PAGE");
    const lastSlice = plan.slices[plan.slices.length - 1];
    const finalHeight = Math.min(plannedSourceHeight, height, lastSlice.top + lastSlice.height);
    const truncatedEnvelope = height > hCap + 0.5 || finalHeight < height - 0.5 || plan.truncated;
    const stopReason = !truncatedEnvelope ? "complete" : finalHeight >= hCap - 0.5 ? "h-cap" : "p-cap";
    if (plan.truncated) warnings.push("\u9875\u9762\u8FC7\u957F\uFF0C\u7ED3\u6784\u5316\u5143\u7D20\u5DF2\u8FBE\u5230\u9875\u6570\u4E0A\u9650");
    if (truncatedEnvelope) {
      const coverage = Math.min(1, finalHeight / Math.max(1, height));
      pushLoss({ code: "CONTENT_TRUNCATED", count: 1, bbox: null, mechanism: "M5", severity: "warn", category: "F4", reason: `Envelope stopped at ${Math.round(finalHeight)}px of ${height}px (coverage=${(coverage * 100).toFixed(2)}%, H_cap=${hCap}, pCap=${pCap}, stopReason=${stopReason})` });
      warnings.push(`\u9875\u9762\u5DF2\u6309\u5305\u7EDC\u622A\u65AD\uFF08CONTENT_TRUNCATED\uFF09\uFF1A\u8986\u76D6\u7387 ${(coverage * 100).toFixed(2)}%\uFF0C\u539F\u56E0 ${stopReason}\uFF08H_cap=${hCap}px\uFF0CpCap=${pCap}\uFF09`);
    }
    if (plan.linesCut) warnings.push(`${plan.linesCut} \u5904\u53D7\u4FDD\u62A4\u6587\u672C\u884C\u6216\u5361\u7247\u533A\u95F4\u56E0\u7F3A\u5C11\u5B89\u5168\u5206\u9875\u95F4\u9699\u88AB\u5207\u5206`);
    if (omittedFixedOverlays.length) warnings.push("\u5DF2\u7701\u7565\u906E\u6321\u6B63\u6587\u7684\u60AC\u6D6E\u56FA\u5B9A\u5F15\u5BFC\u6761\u6216\u5F39\u7A97\uFF08\u5982 App \u4E0B\u8F7D\u60AC\u6D6E\u6309\u94AE\u3001Cookie \u540C\u610F\u5F39\u7A97\uFF09");
    if (duplicateFixedOverlays.length) warnings.push("\u5DF2\u5FFD\u7565\u4E0E\u6B63\u6587\u91CD\u590D\u7684\u5438\u9876\u60AC\u6D6E\u5BFC\u822A\uFF08\u6EDA\u52A8\u540E\u6B8B\u7559\u5728\u89C6\u53E3\u9876\u90E8\u7684\u514B\u9686\u680F\uFF09");
    if (budgetStopped) warnings.push("\u5C40\u90E8\u56FE\u50CF\u8D44\u6E90\u8FBE\u5230\u603B\u9884\u7B97\u4E0A\u9650\uFF0C\u5DF2\u4FDD\u7559\u6587\u672C\u4E0E\u5DF2\u5B8C\u6210\u56FE\u50CF\u5E76\u8DF3\u8FC7\u540E\u7EED\u5C40\u90E8\u964D\u7EA7\u56FE");
    if (pseudoIconFailures) warnings.push(`${pseudoIconFailures} \u4E2A\u56FE\u6807\u5B57\u4F53\u4F2A\u5143\u7D20\u65E0\u6CD5\u6805\u683C\u5316\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (pseudoIconDropped) warnings.push(`${pseudoIconDropped} \u4E2A\u56FE\u6807\u5B57\u4F53\u4F2A\u5143\u7D20\u8D85\u51FA\u6570\u91CF\u4E0A\u9650\uFF08${MAX_PSEUDO_ICONS}\uFF09\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (fontPreload && fontPreload.fetched > 0) warnings.push(`\u5DF2\u81EA\u52A8\u8865\u53D6 ${fontPreload.fetched} \u4E2A\u56FE\u6807\u5B57\u4F53\u6587\u4EF6`);
    if (fontPreload && fontPreload.failedFamilies.length) {
      warnings.push(`\u56FE\u6807\u5B57\u4F53\u672A\u80FD\u52A0\u8F7D\uFF08${fontPreload.failedFamilies.join("\u3001")}\uFF09\uFF0C\u9875\u9762\u56FE\u6807\u53EF\u80FD\u7F3A\u5931\uFF1B\u8BF7\u5237\u65B0\u7F51\u9875\u540E\u91CD\u65B0\u751F\u6210`);
    }
    if (missingFontFamilies.size) {
      warnings.push(`\u56FE\u6807\u5B57\u4F53\u672A\u5C31\u7EEA\uFF08${Array.from(missingFontFamilies).join("\u3001")}\uFF09\uFF0C\u5DF2\u5C1D\u8BD5\u76F4\u63A5\u7ED8\u5236\u5B57\u5F62\uFF1B\u82E5\u56FE\u6807\u4ECD\u7F3A\u5931\u8BF7\u5237\u65B0\u7F51\u9875\u540E\u91CD\u65B0\u751F\u6210`);
    }
    for (const warning of fallbackWarnings) warnings.push(warning);
    const laidOut = layoutStructuredElements(finalElements, plan.slices, width);
    const collectedLinks = collectStructuredLinks(document2, view, width, height, __spreadProps(__spreadValues({}, options), { omitElements: omittedNodes, ignoreAriaHidden }));
    const inBoundsDestinations = collectedLinks.destinations.filter((d) => d.y <= finalHeight);
    const inBoundsDestIds = new Set(inBoundsDestinations.map((d) => d.id));
    const keptCapturedLinks = [];
    const outOfRangeGotos = [];
    for (const link of collectedLinks.links) {
      if (link.action.type === "goto" && !inBoundsDestIds.has(link.action.destination)) outOfRangeGotos.push(link);
      else keptCapturedLinks.push(link);
    }
    const linkLayout = layoutStructuredLinks(keptCapturedLinks, inBoundsDestinations, plan.slices, width, options);
    if (truncatedText || laidOut.truncated) warnings.push("\u53EF\u89C1\u5143\u7D20\u8FC7\u591A\u6216\u5750\u6807\u4E0D\u53D7\u652F\u6301\uFF0C\u7ED3\u6784\u5316\u5185\u5BB9\u5DF2\u6309\u5B89\u5168\u4E0A\u9650\u622A\u65AD");
    const totalSkippedLinks = collectedLinks.skipped + outOfRangeGotos.length;
    if (totalSkippedLinks) warnings.push(`${totalSkippedLinks} \u4E2A\u65E0\u6548\u3001\u4E0D\u53EF\u89C1\u3001\u4E0D\u5B89\u5168\u6216\u76EE\u6807\u8D85\u51FA\u6355\u83B7\u8303\u56F4\u7684\u94FE\u63A5\u5DF2\u8DF3\u8FC7`);
    if (collectedLinks.truncated || linkLayout.truncated) warnings.push("\u94FE\u63A5\u6216\u5185\u90E8\u76EE\u6807\u8D85\u8FC7\u5B89\u5168\u4E0A\u9650\uFF0C\u5DF2\u6309\u987A\u5E8F\u622A\u65AD");
    if (failedFallbacks) warnings.push(`${failedFallbacks} \u4E2A\u72EC\u7ACB\u56FE\u6807\u6216\u5C40\u90E8\u964D\u7EA7\u533A\u57DF\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (complexFallbacks) warnings.push(`${complexFallbacks} \u5904\u753B\u5E03\u6216\u590D\u6742\u80CC\u666F\u5DF2\u6309\u72EC\u7ACB\u5C40\u90E8\u56FE\u50CF\u4FDD\u7559\uFF0C\u672A\u751F\u6210\u6574\u9875\u622A\u56FE`);
    if (fallbackOverflow) warnings.push(`${fallbackOverflow} \u5904\u5C40\u90E8\u964D\u7EA7\u5185\u5BB9\u8D85\u8FC7\u6570\u91CF\u4E0A\u9650\uFF0C\u5DF2\u8DF3\u8FC7`);
    if (unsupported) warnings.push(`${unsupported} \u5904\u5D4C\u5165\u5185\u5BB9\u65E0\u6CD5\u5B89\u5168\u62C6\u5206\uFF0C\u5DF2\u8DF3\u8FC7\uFF08\u5747\u5DF2\u9010\u9879\u8BB0\u5165 losses \u8D26\u672C\uFF09`);
    if (budgetSkippedTotal > 0) pushLoss({ code: "PAGE_BUDGET_REACHED", count: budgetSkippedTotal, bbox: null, mechanism: "M5", reason: `44MiB total image budget reached; ${budgetSkippedTotal} local fallback images skipped` });
    if (fallbackOverflow > 0) pushLoss({ code: "PAGE_BUDGET_REACHED", count: fallbackOverflow, bbox: null, mechanism: "M5", reason: `${fallbackOverflow} local fallbacks exceeded MAX_LOCAL_FALLBACKS cap` });
    if (pseudoIconDropped > 0) pushLoss({ code: "PAGE_BUDGET_REACHED", count: pseudoIconDropped, bbox: null, mechanism: "M5", reason: `${pseudoIconDropped} pseudo icons exceeded icon cap` });
    if (rasterizeFailedFallbacks > 0) {
      pushLoss({ code: "PAGE_BUDGET_REACHED", count: rasterizeFailedFallbacks, bbox: null, mechanism: "M5", reason: `${rasterizeFailedFallbacks} local fallbacks could not be rasterized or exceeded per-image limits` });
    }
    if (laidOut.truncated || truncatedText) pushLoss({ code: "PAGE_BUDGET_REACHED", count: 1, bbox: null, mechanism: "M5", reason: "Structured element/text/JSON budget limit reached during slice layout" });
    for (const entry of shadowTextBudgetLedgerEntries(shadowTextNodeCapOmitted, shadowIncompleteLayoutCount, shadowCharTruncatedCount)) {
      pushLoss({ code: entry.code, count: entry.count, bbox: null, mechanism: "M5", severity: "warn", reason: entry.reason });
      warnings.push(entry.warning);
    }
    if (plan.linesCut > 0) pushLoss({ code: "PROTECTED_SPAN_CUT", count: plan.linesCut, bbox: { x: 0, y: 0, width, height: Math.max(1, Math.round(finalHeight)) }, mechanism: "M6", severity: "warn", category: "F4", reason: `${plan.linesCut} protected line/card spans crossed slice boundaries (protected-span warning, distinct from placed text bbox crossings)` });
    for (const cut of plan.forcedCuts) {
      pushLoss({
        code: "FORCED_SPLIT",
        count: 1,
        bbox: { x: 0, y: Math.max(0, Math.min(Math.max(0, finalHeight - 0.5), rounded2(cut.y))), width: Math.max(1, width), height: 1 },
        mechanism: "M6",
        severity: "warn",
        category: "F4",
        sliceIndex: cut.sliceIndex,
        reason: `Forced structured slice cut at document y=${rounded2(cut.y)}px (protected span unavoidable within elastic page limit; native uniform min-scale fit preserves aspect ratio)`
      });
    }
    for (const item of collectedLinks.skippedItems) {
      pushLoss({ code: "LINK_SKIPPED", count: 1, bbox: item.bbox, mechanism: "M12", severity: "warn", reason: item.reason });
    }
    if (collectedLinks.overflowSkippedCount > 0) {
      pushLoss({
        code: "LINK_SKIPPED",
        count: collectedLinks.overflowSkippedCount,
        bbox: { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, Math.round(Math.min(height, finalHeight))) },
        mechanism: "M12",
        severity: "warn",
        reason: `Summary entry (per-item LINK_SKIPPED detail cap reached): ${collectedLinks.overflowSkippedCount} additional links skipped for unsafe/invalid/disabled href or missing target; overflow counted once`
      });
    }
    for (const link of outOfRangeGotos.slice(0, 2e3)) {
      pushLoss({
        code: "LINK_SKIPPED",
        count: 1,
        bbox: link.fragments[0] || { x: 0, y: 0, width: 1, height: 1 },
        mechanism: "M12",
        severity: "warn",
        reason: "Internal anchor target is outside the final captured height; goto link omitted to preserve destination closure"
      });
    }
    if (outOfRangeGotos.length > 2e3) {
      const rest = outOfRangeGotos.slice(2e3);
      pushLoss({
        code: "LINK_SKIPPED",
        count: rest.length,
        bbox: rest[0].fragments[0] || { x: 0, y: 0, width: 1, height: 1 },
        mechanism: "M12",
        severity: "warn",
        reason: `Summary entry: ${rest.length} additional goto links omitted because targets lie outside final captured height`
      });
    }
    if (collectedLinks.truncated || linkLayout.truncated) {
      pushLoss({ code: "PAGE_BUDGET_REACHED", count: 1, bbox: null, mechanism: "M12", reason: "Link/destination budget or cross-slice link layout limit reached" });
    }
    for (const item of formData.unsupported) {
      pushLoss({ code: "UNSUPPORTED_INTERACTION", count: 1, bbox: item.bbox, mechanism: "M3", severity: "warn", category: "F5", reason: item.reason });
    }
    if (formData.quotaOmittedControls > 0) {
      pushLoss({
        code: "PAGE_BUDGET_REACHED",
        count: formData.quotaOmittedControls,
        bbox: null,
        mechanism: "M5",
        severity: "warn",
        reason: `${formData.quotaOmittedControls} visible form controls omitted after reaching the 2,000-item form collection quota`
      });
      warnings.push(`\u53EF\u89C1\u8868\u5355\u63A7\u4EF6\u8D85\u51FA 2,000 \u9879\u6536\u96C6\u914D\u989D\uFF0C\u5DF2\u7701\u7565 ${formData.quotaOmittedControls} \u9879\uFF08PAGE_BUDGET_REACHED\uFF09`);
    }
    const docHeadings = [];
    for (const hEl of Array.from(document2.querySelectorAll("h1,h2,h3,h4,h5,h6")).slice(0, 2e3)) {
      const r = hEl.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || !visibleTextParent(hEl, view, { ignoreAriaHidden })) continue;
      const text = cleanSingleLine(hEl.textContent || "", 300, "");
      if (text) docHeadings.push({ level: Number(hEl.tagName[1]), text, y: Math.max(0, r.top + view.scrollY) });
    }
    let textBboxCrossings = 0;
    laidOut.pages.forEach((pageEls, idx) => {
      const sh = plan.slices[idx].height;
      for (const el of pageEls) {
        if (el.type === "text" && (el.y < -0.5 || el.y + el.height > sh + 0.5)) textBboxCrossings++;
      }
    });
    if (textBboxCrossings > 0) {
      pushLoss({ code: "TEXT_BBOX_CROSSING", count: textBboxCrossings, bbox: { x: 0, y: 0, width, height: Math.max(1, Math.round(finalHeight)) }, mechanism: "M6", severity: "warn", reason: `${textBboxCrossings} placed text elements cross their slice bbox bounds` });
    }
    let cappedHeadingForms = 0;
    const pageJsonEncoder = new TextEncoder();
    const pageJsonBytes = (v) => pageJsonEncoder.encode(JSON.stringify(v)).length;
    const stripCtlTag = (el) => {
      if (!("__ctlIdx" in el)) return el;
      const copy = __spreadValues({}, el);
      delete copy.__ctlIdx;
      return copy;
    };
    const elementsJsonBytes = laidOut.pages.reduce((sum, els) => sum + pageJsonBytes(els.map(stripCtlTag)), 0);
    let linksDestsBytes = 0;
    for (let i = 0; i < laidOut.pages.length; i++) {
      linksDestsBytes += pageJsonBytes(linkLayout.links[i] || []) + pageJsonBytes(linkLayout.destinations[i] || []) + 96;
    }
    const resourceJsonBytes = pageJsonBytes(resources);
    const STRUCTURED_REQUEST_SAFE_BYTES = 46 * 1024 * 1024;
    const remainingBridgeRoom = Math.max(
      0,
      STRUCTURED_REQUEST_SAFE_BYTES - resourceJsonBytes - elementsJsonBytes - linksDestsBytes - 2 * 1024 * 1024
    );
    let extrasBudgetLeft = Math.max(0, Math.min(MAX_STRUCTURED_JSON_BYTES - elementsJsonBytes, remainingBridgeRoom));
    let budgetDroppedForms = 0;
    let budgetDroppedHeadings = 0;
    let outOfBoundsFormFields = 0;
    const ownerSliceIndex = (docY) => ownerSliceIndexInSlices(plan.slices, docY);
    const pageBlocks = laidOut.pages.map((rawElements, index) => {
      const slice = plan.slices[index];
      const sliceTop = slice.top, sliceH = slice.height;
      const candidateHeadings = [];
      for (const h of docHeadings) {
        if (ownerSliceIndex(h.y) !== index) continue;
        if (candidateHeadings.length >= 200) {
          cappedHeadingForms++;
          continue;
        }
        candidateHeadings.push({ level: h.level, text: h.text, y: rounded2(Math.max(0, Math.min(sliceH, h.y - sliceTop))) });
      }
      const candidateForms = [];
      const candidateFormEls = [];
      const namesInSlice = /* @__PURE__ */ new Set();
      for (let itemIdx = 0; itemIdx < formData.items.length; itemIdx++) {
        const item = formData.items[itemIdx];
        if (ownerSliceIndex(item.docY + item.heightCss / 2) !== index) continue;
        const rawX = item.field.rect.x;
        const rawW = item.field.rect.width;
        const ix0 = Math.max(0, rawX);
        const ix1 = Math.min(width, rawX + rawW);
        const vTop = Math.max(sliceTop, item.docY);
        const vBot = Math.min(sliceTop + sliceH, item.docY + item.heightCss);
        if (ix1 <= ix0 || vBot <= vTop + 1e-6) {
          outOfBoundsFormFields++;
          continue;
        }
        if (candidateForms.length >= 200) {
          cappedHeadingForms++;
          continue;
        }
        let fname = item.field.name;
        let suffix = 2;
        while (namesInSlice.has(fname)) fname = `${item.field.name.slice(0, 110)}__${suffix++}`;
        namesInSlice.add(fname);
        const localY = Math.max(0, Math.min(sliceH - 0.5, vTop - sliceTop));
        const localH = Math.max(0.5, Math.min(vBot - vTop, sliceH - localY));
        const fx = Math.max(0, Math.min(rounded2(ix0), Math.max(0, Math.round((width - 0.5) * 1e3) / 1e3)));
        const fw = Math.min(Math.max(0.5, width - fx), Math.max(0.5, rounded2(ix1 - ix0)));
        candidateForms.push(__spreadProps(__spreadValues({}, item.field), { name: fname, rect: { x: rounded2(fx), y: rounded2(localY), width: rounded2(fw), height: rounded2(localH) } }));
        candidateFormEls.push(formData.itemElements[itemIdx] || null);
      }
      const pageHeadings = [];
      for (const h of candidateHeadings) {
        const entryBytes = pageJsonBytes(h) + 1;
        if (extrasBudgetLeft < entryBytes) {
          budgetDroppedHeadings++;
          continue;
        }
        extrasBudgetLeft -= entryBytes;
        pageHeadings.push(h);
      }
      const pageForms = [];
      const emittedFieldEls = /* @__PURE__ */ new Set();
      for (let ci = 0; ci < candidateForms.length; ci++) {
        const entryBytes = pageJsonBytes(candidateForms[ci]) + 1;
        if (extrasBudgetLeft < entryBytes) {
          budgetDroppedForms++;
          continue;
        }
        extrasBudgetLeft -= entryBytes;
        pageForms.push(candidateForms[ci]);
        const el = candidateFormEls[ci];
        if (el) emittedFieldEls.add(el);
      }
      const cleanElements = [];
      for (const rawEl of rawElements) {
        const ctlIdx = rawEl.__ctlIdx;
        const ownerEl = typeof ctlIdx === "number" ? controlStaticTextOwners[ctlIdx] : void 0;
        if (ownerEl && emittedFieldEls.has(ownerEl)) continue;
        cleanElements.push(stripCtlTag(rawEl));
      }
      return { blocks: [{
        type: "layout",
        sourceWidth: width,
        sourceHeight: slice.height,
        elements: cleanElements,
        links: linkLayout.links[index],
        destinations: linkLayout.destinations[index],
        headings: pageHeadings,
        formFields: pageForms
      }] };
    });
    if (cappedHeadingForms > 0) {
      pushLoss({ code: "PAGE_BUDGET_REACHED", count: cappedHeadingForms, bbox: null, mechanism: "M5", severity: "warn", reason: `${cappedHeadingForms} headings/form fields exceeded the 200-per-page layout limit and were omitted` });
      warnings.push(`\u90E8\u5206\u6807\u9898/\u8868\u5355\u5B57\u6BB5\u8D85\u51FA\u5355\u9875 200 \u4E0A\u9650\u5DF2\u7701\u7565 ${cappedHeadingForms} \u9879\uFF08PAGE_BUDGET_REACHED\uFF09`);
    }
    if (budgetDroppedForms > 0) {
      pushLoss({
        code: "PAGE_BUDGET_REACHED",
        count: budgetDroppedForms,
        bbox: null,
        mechanism: "M5",
        severity: "warn",
        reason: `${budgetDroppedForms} form fields omitted because headings/formFields JSON exceeded the structured request budget`
      });
    }
    if (budgetDroppedHeadings > 0) {
      pushLoss({
        code: "PAGE_BUDGET_REACHED",
        count: budgetDroppedHeadings,
        bbox: null,
        mechanism: "M5",
        severity: "warn",
        reason: `${budgetDroppedHeadings} headings omitted because headings/formFields JSON exceeded the structured request budget`
      });
    }
    if (outOfBoundsFormFields > 0) {
      pushLoss({
        code: "PAGE_BUDGET_REACHED",
        count: outOfBoundsFormFields,
        bbox: null,
        mechanism: "M5",
        severity: "warn",
        reason: `${outOfBoundsFormFields} form fields outside page horizontal bounds [0, ${rounded2(width)}) or vertical slice bounds omitted (empty horizontal or vertical intersection)`
      });
      warnings.push(`\u8D85\u51FA\u9875\u9762\u6C34\u5E73\u8FB9\u754C\u7684\u8868\u5355\u5B57\u6BB5\u5DF2\u7701\u7565 ${outOfBoundsFormFields} \u9879\uFF08PAGE_BUDGET_REACHED\uFF09`);
    }
    if (budgetDroppedForms > 0 || budgetDroppedHeadings > 0) {
      warnings.push(`\u8868\u5355/\u6807\u9898 JSON \u8D85\u51FA\u7ED3\u6784\u5316\u8BF7\u6C42\u9884\u7B97\uFF0C\u5DF2\u6309\u786E\u5B9A\u987A\u5E8F\u88C1\u526A\u7701\u7565\uFF08\u8868\u5355\u5B57\u6BB5 ${budgetDroppedForms} \u9879\u3001\u6807\u9898 ${budgetDroppedHeadings} \u9879\uFF0CPAGE_BUDGET_REACHED\uFF0Cattestation \u975E PASS\uFF09`);
    }
    const finalLosses = finalizeLosses(losses);
    const coverageRatio = height > 0 ? Math.min(1, finalHeight / height) : 1;
    const envelope = buildDefaultEnvelope({
      strategy: envelopeStrategy,
      stickyMode: "in-flow",
      fixedMode: "once-ledger",
      interactionState,
      hCap,
      pCap,
      finalHeightPx: Math.round(finalHeight * 1e3) / 1e3,
      coverageRatio: Math.round(coverageRatio * 1e6) / 1e6,
      stopReason,
      frozen: true,
      snapshotId: fingerprintText(`v4|${envelopeStrategy}|${interactionState}|${width}|${hCap}|${pCap}|${Math.round(finalHeight)}|${document2.title}`)
    });
    const eligibleLinks = keptCapturedLinks.length + totalSkippedLinks;
    const linkCoverage = eligibleLinks > 0 ? keptCapturedLinks.length / eligibleLinks : null;
    const emptyPages = pageBlocks.reduce((n, pg) => n + (pg.blocks[0].type === "layout" && pg.blocks[0].elements.length === 0 ? 1 : 0), 0);
    const attStatus = finalLosses.length === 0 && textBboxCrossings === 0 ? "PASS" : "PARTIAL";
    return {
      contract: {
        contract: "pdf-blitzkrieg/page-content",
        version: 4,
        meta: __spreadValues({
          title: document2.title.trim().slice(0, 300) || "Untitled",
          sourceUrl: safeSourceUrl(sourceUrl),
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          layout: "structured",
          captureMode: "semantic",
          coverageClass: "U_sem",
          envelope
        }, options.riskRecord ? { risk: options.riskRecord } : {}),
        pages: pageBlocks,
        resources,
        losses: finalLosses,
        attestation: {
          status: attStatus,
          scope: "contract-geometry",
          referenceRasterizer: "",
          dpi: 0,
          mad: null,
          deltaGt8Ratio: null,
          linkCoverage,
          textBboxCrossings,
          blankPages: emptyPages,
          blankFallbacksAccepted: 0,
          notes: [
            "Contract-geometry attestation only (placed text bbox + link ledger + budget closure). Pixel MAD/delta>8 and Android Skia PDF bytes require external/device render-back.",
            `linesCut (protected-span warnings) = ${plan.linesCut}; rejectedBlankFallbacks = ${rejectedBlankFallbacks}; acceptedBlankFallbacks = 0`
          ]
        }
      },
      images,
      warnings
    };
  }

  // src/mode-policy.ts
  var FEATURE_LABELS = {
    "cross-origin-iframe": "\u8DE8\u57DF iframe\uFF08\u9875\u9762\u811A\u672C\u53D7\u540C\u6E90\u7B56\u7565\u9694\u79BB\uFF0C\u8BED\u4E49\u6A21\u5F0F\u8BFB\u4E0D\u5230\u5185\u90E8\u6587\u5B57\u4E0E\u63A7\u4EF6\uFF09",
    "same-origin-iframe": "\u540C\u6E90 iframe\uFF08\u7ED3\u6784\u5316\u6A21\u5F0F\u9ED8\u8BA4\u53EA\u8BB0\u5F55\u533A\u57DF\u4E0E\u8D26\u672C\uFF0C\u4E0D\u5C55\u5F00\u8DE8\u6587\u6863\u8BED\u4E49\u6D41\uFF09",
    "embedded-object": "\u5D4C\u5165\u5BF9\u8C61 `<object>` / `<embed>`\uFF08\u65E0\u6CD5\u62C6\u6210\u72EC\u7ACB DOM \u6587\u672C\uFF09",
    "closed-shadow-suspected": "\u7591\u4F3C\u5C01\u95ED Shadow DOM \u81EA\u5B9A\u4E49\u7EC4\u4EF6\uFF08\u5185\u90E8\u7ED3\u6784\u5BF9\u811A\u672C\u4E0D\u53EF\u89C1\uFF09",
    "canvas-present": "Canvas / WebGL \u753B\u5E03\uFF08\u753B\u9762\u7531\u50CF\u7D20\u6216 GPU \u7740\u8272\u5668\u7ED8\u5236\uFF0C\u5185\u90E8\u6587\u5B57\u4E0D\u5728 DOM \u6587\u672C\u8282\u70B9\u4E2D\uFF09",
    "tainted-canvas": "\u88AB\u8DE8\u6E90\u56FE\u50CF\u6C61\u67D3\u7684 Canvas\uFF08\u50CF\u7D20\u8BFB\u53D6\u88AB\u6D4F\u89C8\u5668\u5B89\u5168\u7B56\u7565\u62D2\u7EDD\uFF09",
    "cross-origin-media": "\u8DE8\u6E90\u6216\u65E0\u5C01\u9762\u5A92\u4F53\uFF08\u89C6\u9891\u5F53\u524D\u5E27/\u8DE8\u6E90\u753B\u9762\u5728\u514B\u9686\u4E2D\u53EF\u80FD\u7A7A\u767D\u6216\u9ED1\u5757\uFF09",
    "external-svg-use": "\u8DE8\u6E90\u5916\u90E8 SVG `<use>` \u5F15\u7528\uFF08\u56FE\u6807\u5F15\u7528\u8DE8\u57DF\u52A0\u8F7D\uFF09",
    "paint-worklet-or-blend": "Paint Worklet / \u6DF7\u5408\u6A21\u5F0F / backdrop-filter \u590D\u6742\u7ED8\u5236\uFF08\u8D85\u51FA PDF \u57FA\u7840\u56FE\u5F62\u767D\u540D\u5355\uFF09",
    "wide-gamut-color": "\u5E7F\u8272\u57DF\u989C\u8272\uFF08display-p3 / rec2020\uFF0C\u9ED8\u8BA4 sRGB \u53C2\u7167\u4F1A\u53D1\u751F\u8272\u57DF\u6620\u5C04\u6216\u88C1\u526A\uFF0C\u6807\u8BB0 L2\uFF09"
  };
  var FEATURE_LIMIT_CODES = {
    "cross-origin-iframe": ["OPAQUE_REGION"],
    "same-origin-iframe": ["OPAQUE_REGION"],
    "embedded-object": ["OPAQUE_REGION"],
    "closed-shadow-suspected": ["OPAQUE_REGION"],
    "canvas-present": ["OPAQUE_REGION", "FALLBACK_BLANK_REJECTED"],
    "tainted-canvas": ["FALLBACK_BLANK_REJECTED", "OPAQUE_REGION"],
    "cross-origin-media": ["OPAQUE_REGION"],
    "external-svg-use": ["OPAQUE_REGION"],
    "paint-worklet-or-blend": ["BLEND_RASTERIZED"],
    "wide-gamut-color": ["WIDE_GAMUT_L2"]
  };
  function safeRectVisible(el, view) {
    try {
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return false;
      const s = view.getComputedStyle(el);
      return s.display !== "none" && s.visibility !== "hidden";
    } catch (e) {
      return false;
    }
  }
  function detectCaptureRisks(document2) {
    var _a;
    const features = /* @__PURE__ */ new Set();
    const view = document2.defaultView || (typeof window !== "undefined" ? window : null);
    const base = document2.baseURI || ((_a = document2.location) == null ? void 0 : _a.href) || "https://localhost/";
    const frames = Array.from(document2.querySelectorAll("iframe"));
    for (let i = 0; i < Math.min(frames.length, 64); i++) {
      const frame = frames[i];
      if (!view || !safeRectVisible(frame, view)) continue;
      const src = (frame.getAttribute("src") || "").trim();
      let crossOrigin = true;
      try {
        const u = new URL(src || base, base);
        crossOrigin = u.origin !== new URL(base).origin;
        if (!crossOrigin) {
          try {
            const _ = frame.contentDocument;
            if (!_ || frame.contentDocument !== _) {
            }
          } catch (e) {
            crossOrigin = true;
          }
        }
      } catch (e) {
        crossOrigin = true;
      }
      features.add(crossOrigin ? "cross-origin-iframe" : "same-origin-iframe");
    }
    let objectCount = 0;
    for (const el of Array.from(document2.querySelectorAll("object, embed"))) {
      if (objectCount++ >= 32) break;
      if (!view || safeRectVisible(el, view)) features.add("embedded-object");
    }
    let canvasCount = 0;
    let probedCanvases = 0;
    for (const canvas of Array.from(document2.querySelectorAll("canvas"))) {
      if (canvasCount++ >= 64) break;
      if (view && !safeRectVisible(canvas, view)) continue;
      features.add("canvas-present");
      if (probedCanvases++ >= 16) continue;
      try {
        if (typeof canvas.toDataURL === "function") canvas.toDataURL();
      } catch (e) {
        features.add("tainted-canvas");
      }
    }
    let closedSuspects = 0;
    let mediaScanned = 0;
    let blendScanned = 0;
    const allElements = Array.from(document2.querySelectorAll("*"));
    for (let i = 0; i < Math.min(allElements.length, 3e3); i++) {
      const el = allElements[i];
      const tag = el.tagName;
      if (tag.includes("-") && !el.shadowRoot && el.childElementCount === 0 && !(el.textContent || "").trim() && closedSuspects < 64 && (!view || safeRectVisible(el, view))) {
        closedSuspects++;
        features.add("closed-shadow-suspected");
      }
      if ((tag === "VIDEO" || tag === "AUDIO") && mediaScanned < 32) {
        mediaScanned++;
        if (view && safeRectVisible(el, view)) {
          try {
            const src = el.currentSrc || el.getAttribute("src") || "";
            const video = el;
            if (!src || video.readyState !== void 0 && video.readyState < 2 || src && new URL(src, base).origin !== new URL(base).origin) {
              features.add("cross-origin-media");
            }
          } catch (e) {
            features.add("cross-origin-media");
          }
        }
      }
      if (blendScanned < 600) {
        blendScanned++;
        try {
          const inline = el.style;
          const blend = inline && inline.mixBlendMode ? inline.mixBlendMode : view ? view.getComputedStyle(el).mixBlendMode : "normal";
          const filter = inline && inline.backdropFilter ? inline.backdropFilter : view ? view.getComputedStyle(el).backdropFilter : "none";
          if (blend && blend !== "normal" || filter && filter !== "none" || inline && /paint\(/.test(inline.cssText)) {
            features.add("paint-worklet-or-blend");
          }
        } catch (e) {
        }
      }
    }
    for (const use of Array.from(document2.querySelectorAll("use")).slice(0, 64)) {
      const href = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
      if (!href || !href.startsWith("#")) {
        try {
          if (new URL(href || base, base).origin !== new URL(base).origin) features.add("external-svg-use");
        } catch (e) {
          features.add("external-svg-use");
        }
      }
    }
    let wideGamut = false;
    try {
      const inlineWide = Array.from(document2.querySelectorAll("[style]")).slice(0, 2e3).some((el) => /display-p3|rec2020/i.test(el.getAttribute("style") || ""));
      wideGamut = inlineWide;
      if (!wideGamut) {
        for (const sheet of Array.from(document2.styleSheets || []).slice(0, 30)) {
          try {
            const rules = sheet.cssRules;
            const sample = rules ? Array.from(rules).slice(0, 300).map((r) => r.cssText).join("\n") : "";
            if (/display-p3|rec2020|@color-profile/i.test(sample)) {
              wideGamut = true;
              break;
            }
          } catch (e) {
          }
        }
      }
    } catch (e) {
    }
    if (wideGamut) features.add("wide-gamut-color");
    const orderedFeatures = Array.from(features).sort();
    const risky = orderedFeatures.length > 0;
    const reasons = {};
    const semanticLimitations = [];
    for (const f of orderedFeatures) {
      reasons[f] = FEATURE_LABELS[f] || f;
      const codes = FEATURE_LIMIT_CODES[f] || [];
      for (const code of codes) if (!semanticLimitations.includes(code)) semanticLimitations.push(code);
    }
    const promptText = [
      risky ? `\u672C\u9875\u68C0\u6D4B\u5230 ${orderedFeatures.length} \u7C7B\u9700\u8981\u89C6\u89C9\u4FDD\u771F\u6216\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\u7684\u5185\u5BB9\u7279\u5F81\uFF0C\u8BF7\u9009\u62E9\u751F\u6210\u6A21\u5F0F\uFF08\u4E0D\u4F1A\u81EA\u52A8\u66FF\u4F60\u5207\u6362\uFF09\uFF1A` : "\u672A\u68C0\u6D4B\u5230\u5FC5\u987B\u89C6\u89C9\u4FDD\u771F\u7684\u98CE\u9669\u7279\u5F81\u3002",
      "",
      "\u547D\u4E2D\u7684\u7279\u5F81\uFF1A",
      ...orderedFeatures.map((f) => `- ${reasons[f] || f}`),
      "",
      "\u4E24\u79CD\u6A21\u5F0F\u7684\u6548\u679C\u4E0E\u4EE3\u4EF7\uFF1A",
      "1) \u8BED\u4E49\u6A21\u5F0F\uFF08structured\uFF09\uFF1A\u6587\u5B57\u53EF\u9009\u53EF\u641C\u3001\u94FE\u63A5\u53EF\u70B9\u3001\u6807\u9898\u751F\u6210 PDF \u4E66\u7B7E\u3001\u652F\u6301\u90E8\u5206\u8868\u5355\u57DF\uFF0CPDF \u4F53\u79EF\u5C0F\u3002",
      "   \u5C40\u9650\uFF1A\u8DE8\u57DF iframe\u3001\u5C01\u95ED Shadow DOM\u3001Canvas/WebGL \u5185\u90E8\u50CF\u7D20\u4E0E\u6587\u5B57\u3001\u590D\u6742 blend/worklet \u7ED8\u5236\u53EF\u80FD\u7F3A\u5931\u6216\u9700\u5C40\u90E8\u964D\u7EA7\uFF1B",
      "   \u4E0D\u627F\u8BFA\u4E0E\u539F\u7F51\u9875\u50CF\u7D20\u4E00\u81F4\uFF08\u53EA\u627F\u8BFA\u6587\u672C/\u94FE\u63A5/\u6392\u7248\u51E0\u4F55\u4E0E losses \u8D26\u672C\uFF09\u3002\u82E5\u4F60\u9009\u8BED\u4E49\u6A21\u5F0F\uFF0C\u6240\u6709\u9650\u5236\u4F1A\u663E\u5F0F\u5217\u51FA\u5E76\u5199\u5165 losses \u8D26\u672C\u3002",
      "2) \u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F\uFF08visual-complete\uFF09\uFF1A\u901A\u8FC7\u53D7\u4FE1\u4EFB\u6805\u683C\u6355\u83B7\u9762\uFF08\u5982 Chrome \u8C03\u8BD5\u534F\u8BAE\u622A\u56FE\u6216\u6269\u5C55\u622A\u56FE\uFF09\u622A\u53D6\u6D4F\u89C8\u5668\u5408\u6210\u540E\u7684\u50CF\u7D20\uFF0C",
      "   \u5916\u89C2\u6700\u63A5\u8FD1\u539F\u7F51\u9875\u5E76\u53E0\u52A0\u53EF\u641C\u7D22\u6587\u5B57\u5C42\uFF1B\u4EE3\u4EF7\u662F PDF \u4F53\u79EF\u66F4\u5927\u3001\u4F9D\u8D56\u53D7\u4FE1\u4EFB\u622A\u56FE\u5165\u53E3\uFF08\u7EAF\u6CB9\u7334\u5165\u53E3\u6CA1\u6709\u53D7\u4FE1\u4EFB\u9762\u65F6\u4F1A\u660E\u786E\u63D0\u793A\u4E0D\u53EF\u7528\uFF0C\u4E0D\u4F1A\u62FF\u514B\u9686\u5192\u5145\uFF09\u3002",
      wideGamut ? "\u53E6\uFF1A\u9875\u9762\u542B\u5E7F\u8272\u57DF\u989C\u8272\uFF0C\u9ED8\u8BA4\u7EDF\u4E00\u6309 sRGB \u8F93\u51FA\u5E76\u8BB0 L2 \u8D26\u672C\uFF08\u5E7F\u8272\u57DF ICC \u6355\u83B7\u9700\u771F\u673A+\u9605\u8BFB\u5668\u9A8C\u8BC1\u540E\u624D\u5F00\u653E\uFF09\u3002" : ""
    ].filter(Boolean).join("\n");
    return { features: orderedFeatures, risky, reasons, promptText, semanticLimitations, wideGamutDetected: wideGamut };
  }
  function buildModeRiskRecord(assessment, chosenMode, promptShown, choiceSource, limitationsPresented) {
    const limitCodes = [];
    if (chosenMode === "semantic") {
      for (const f of assessment.features) {
        for (const code of FEATURE_LIMIT_CODES[f] || []) {
          if (!limitCodes.includes(code) && limitCodes.length < 50) limitCodes.push(code);
        }
      }
    }
    return {
      riskFeatures: assessment.risky ? assessment.features.slice() : [],
      promptShown: Boolean(promptShown),
      selectedMode: chosenMode,
      choiceSource,
      limitationsPresented: chosenMode === "semantic" && assessment.risky ? Boolean(limitationsPresented) : false,
      semanticLimitCodes: chosenMode === "semantic" ? limitCodes : []
    };
  }

  // src/raster-capture.ts
  var MAX_RASTER_IMAGE_BYTES = 5 * 1024 * 1024;
  var BRIDGE_REQUEST_BYTES_LIMIT = 50 * 1024 * 1024;
  var MAX_RASTER_TOTAL_RESOURCE_BASE64_CHARS = 44 * 1024 * 1024;
  var MAX_RASTER_REQUEST_JSON_BYTES = 46 * 1024 * 1024;
  var OWN_UI_SELECTOR2 = "#pdf-blitzkrieg-generate,#pdf-blitzkrieg-style,#pdf-blitzkrieg-limitations";
  var MAX_RASTER_LAYOUT_ELEMENTS_PER_PAGE = 4e3;
  var MAX_RASTER_LAYOUT_ELEMENTS_TOTAL = 3e4;
  var MAX_RASTER_LAYOUT_TEXT_CHARS = 6e5;
  function applyRasterUnderlayBudget(candidates, hasRasterImage, laidOutElements = 0, laidOutTextChars = 0, futureRasterReserve = 0) {
    const futureReserve = Math.max(0, Math.floor(futureRasterReserve));
    const budgetAfterPrior = Math.max(0, MAX_RASTER_LAYOUT_ELEMENTS_TOTAL - laidOutElements);
    const emitRaster = Boolean(hasRasterImage) && budgetAfterPrior - futureReserve >= 1;
    const reserved = (emitRaster ? 1 : 0) + futureReserve;
    const pageRoom = MAX_RASTER_LAYOUT_ELEMENTS_PER_PAGE - (hasRasterImage ? 1 : 0);
    const totalRoom = Math.max(0, MAX_RASTER_LAYOUT_ELEMENTS_TOTAL - laidOutElements - reserved);
    const pageLimit = Math.max(0, Math.min(pageRoom, totalRoom));
    let textRoomLeft = Math.max(0, MAX_RASTER_LAYOUT_TEXT_CHARS - laidOutTextChars);
    const kept = [];
    let omitted = 0;
    let textChars = 0;
    for (const item of candidates) {
      if (kept.length >= pageLimit || item.text.length > textRoomLeft) {
        omitted++;
        continue;
      }
      kept.push(item);
      textChars += item.text.length;
      textRoomLeft -= item.text.length;
    }
    return { kept, omitted, textChars, emitRaster };
  }
  var MAX_DOCUMENT_FRAMES = 400;
  var MAX_DETAILS_EXPAND = 500;
  function base64DecodedByteLength(base642) {
    var _a;
    let effective = 0;
    let padding = 0;
    for (let i = 0; i < base642.length; i++) {
      const code = (_a = base642.codePointAt(i)) != null ? _a : 0;
      if (code === 32 || code === 9 || code === 10 || code === 13) continue;
      effective++;
      if (code === 61) padding++;
    }
    return Math.max(0, Math.floor(effective * 3 / 4) - padding);
  }
  function rasterLineTrimEnd(rawText) {
    const t = rawText.trimEnd();
    return t.trim() ? t : null;
  }
  function encodeSliceImageWithinBudget(fullCanvas, encodeCanvas, imageFormat, baseQuality) {
    const baseMime = imageFormat === "jpeg" ? "image/jpeg" : "image/png";
    const initialQuality = imageFormat === "jpeg" ? Math.min(1, Math.max(0.05, baseQuality || 0.85)) : null;
    const extractValidBase64 = (dataUrl, mime) => {
      if (typeof dataUrl !== "string") return null;
      const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
      if (!m || m[1].toLowerCase() !== mime) return null;
      const payload = dataUrl.slice(dataUrl.indexOf(",") + 1);
      return base64DecodedByteLength(payload) > 0 ? payload : null;
    };
    let anyValidEncode = false;
    const tryEncode = (canvas, mime, quality) => {
      let dataUrl;
      try {
        dataUrl = quality !== null ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
      } catch (e) {
        return { data: "", bytes: Number.POSITIVE_INFINITY, mime, quality };
      }
      const data = extractValidBase64(dataUrl, mime);
      if (data === null) return { data: "", bytes: Number.POSITIVE_INFINITY, mime, quality };
      anyValidEncode = true;
      return { data, bytes: base64DecodedByteLength(data), mime, quality };
    };
    const first = tryEncode(fullCanvas, baseMime, initialQuality);
    if (first.bytes <= MAX_RASTER_IMAGE_BYTES) {
      return { resource: { mime: first.mime, data: first.data }, reencodedForBudget: false, pixelRatio: 1, quality: initialQuality, mime: first.mime };
    }
    const drawScaled = (ratio) => {
      const w = Math.max(1, Math.round(fullCanvas.width * ratio));
      const h = Math.max(1, Math.round(fullCanvas.height * ratio));
      if (w < 1 || h < 1) return false;
      encodeCanvas.width = w;
      encodeCanvas.height = h;
      const ectx = encodeCanvas.getContext("2d");
      if (!ectx) return false;
      try {
        ectx.fillStyle = "#ffffff";
        ectx.fillRect(0, 0, w, h);
        ectx.drawImage(fullCanvas, 0, 0, fullCanvas.width, fullCanvas.height, 0, 0, w, h);
        return true;
      } catch (e) {
        return false;
      }
    };
    if (imageFormat === "jpeg" && initialQuality !== null) {
      for (const q of [0.85, 0.7, 0.5, 0.35]) {
        if (q >= initialQuality - 1e-6) continue;
        const r = tryEncode(fullCanvas, "image/jpeg", q);
        if (r.bytes <= MAX_RASTER_IMAGE_BYTES) {
          return { resource: { mime: r.mime, data: r.data }, reencodedForBudget: true, pixelRatio: 1, quality: q, mime: r.mime };
        }
      }
    }
    const ratios = [0.85, 0.7, 0.55, 0.4, 0.3, 0.2, 0.12];
    for (const ratio of ratios) {
      if (!drawScaled(ratio)) continue;
      const q = imageFormat === "jpeg" ? 0.5 : null;
      const r = tryEncode(encodeCanvas, baseMime, q);
      if (r.bytes <= MAX_RASTER_IMAGE_BYTES) {
        return { resource: { mime: r.mime, data: r.data }, reencodedForBudget: true, pixelRatio: ratio, quality: q, mime: r.mime };
      }
    }
    if (drawScaled(0.08)) {
      const q = imageFormat === "jpeg" ? 0.3 : null;
      const r = tryEncode(encodeCanvas, baseMime, q);
      if (r.bytes <= MAX_RASTER_IMAGE_BYTES) {
        return { resource: { mime: r.mime, data: r.data }, reencodedForBudget: true, pixelRatio: 0.08, quality: q, mime: r.mime };
      }
    }
    if (!anyValidEncode) {
      return { resource: null, failureReason: "encode-invalid", reencodedForBudget: false, pixelRatio: 0, quality: null, mime: baseMime };
    }
    return { resource: null, failureReason: "over-budget", reencodedForBudget: true, pixelRatio: 0, quality: null, mime: baseMime };
  }
  function planRasterSlices(imageHeightPx, maxSliceHeightPx, isBlankRow) {
    const slices = [];
    let forcedCount = 0;
    if (!Number.isFinite(imageHeightPx) || imageHeightPx <= 0 || !Number.isFinite(maxSliceHeightPx) || maxSliceHeightPx <= 0) {
      return { slices, forcedCount };
    }
    let top = 0;
    while (top < imageHeightPx - 0.01) {
      const remaining = imageHeightPx - top;
      if (remaining <= maxSliceHeightPx) {
        slices.push({ top, height: remaining, forced: false });
        break;
      }
      const minCut = Math.floor(top + maxSliceHeightPx * 0.55);
      const maxCut = Math.floor(top + maxSliceHeightPx);
      let cut = maxCut;
      let forced = true;
      if (isBlankRow) {
        for (let y = maxCut; y >= minCut; y--) {
          if (isBlankRow(y)) {
            cut = y;
            forced = false;
            break;
          }
        }
      }
      cut = Math.max(top + 1, Math.min(maxCut, cut));
      if (forced) forcedCount++;
      slices.push({ top, height: cut - top, forced });
      top = cut;
    }
    return { slices, forcedCount };
  }
  function getGlobalProvider() {
    const hook = globalThis.__PDF_BLITZKRIEG_TRUSTED_RASTER__;
    return hook && typeof hook.captureViewport === "function" ? hook : void 0;
  }
  function decodeImage(view, dataUrl) {
    return new Promise((resolve, reject) => {
      var _a;
      const ImageCtor = view.Image;
      const img = new ImageCtor();
      const timer = setTimeout(() => reject(new Error("TRUSTED_FRAME_DECODE_TIMEOUT")), 15e3);
      (_a = timer.unref) == null ? void 0 : _a.call(timer);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        reject(new Error("TRUSTED_FRAME_DECODE_FAILED"));
      };
      img.src = dataUrl;
    });
  }
  function sampleBlankRows(canvas) {
    const w = canvas.width, h = canvas.height;
    const flags = new Uint8Array(h);
    try {
      const ctx = canvas.getContext("2d");
      if (!ctx || w < 1 || h < 1) return flags;
      const img = ctx.getImageData(0, 0, w, h).data;
      const stepX = Math.max(1, Math.floor(w / 32));
      for (let y = 0; y < h; y++) {
        let sum = 0, sumSq = 0, n = 0;
        for (let x = 0; x < w; x += stepX) {
          const i = (y * w + x) * 4;
          const luma = 0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2];
          sum += luma;
          sumSq += luma * luma;
          n++;
        }
        const mean = n ? sum / n : 0;
        const variance = n ? Math.max(0, sumSq / n - mean * mean) : 0;
        if (Math.sqrt(variance) < 2.5) flags[y] = 1;
      }
    } catch (e) {
    }
    return flags;
  }
  function appendShadowOrNodeText(docOwner, rootNode, view, options, texts, counter, depth) {
    var _a;
    if (depth > 6) return;
    const walker = docOwner.createTreeWalker(rootNode, 4);
    let node = walker.nextNode();
    while (node) {
      if ((_a = options.shouldCancel) == null ? void 0 : _a.call(options)) throw new Error("CANCELLED");
      counter.n++;
      const textNode = node;
      if (counter.n > 2e4) {
        if ((textNode.textContent || "").trim()) counter.nodeBudgetOmitted = (counter.nodeBudgetOmitted || 0) + 1;
        node = walker.nextNode();
        continue;
      }
      let parent = textNode.parentElement;
      if (!parent) {
        let host = rootNode.nodeType === 11 ? rootNode.host || null : null;
        if (!host) {
          try {
            const rn = typeof textNode.getRootNode === "function" ? textNode.getRootNode() : null;
            if (rn && rn.nodeType === 11) host = rn.host || null;
          } catch (e) {
          }
        }
        parent = host;
      }
      if (parent && (textNode.textContent || "").trim() && visibleTextParent(parent, view) && !parent.closest(`script,style,noscript,svg,canvas,iframe,object,embed,${OWN_UI_SELECTOR2}`)) {
        const cs = view.getComputedStyle(parent);
        const fontSize = Number.parseFloat(cs.fontSize);
        if (!(fontSize >= 1 && fontSize <= 512)) {
          node = walker.nextNode();
          continue;
        }
        const lsRaw = cs.letterSpacing === "normal" ? 0 : Number.parseFloat(cs.letterSpacing);
        const ls = Number.isFinite(lsRaw) ? Math.max(-100, Math.min(100, lsRaw)) : 0;
        const laidOut = textNodeLines(docOwner, textNode, __spreadProps(__spreadValues({}, options), { contextElement: parent }));
        if (!laidOut.complete) counter.incompleteLayoutCount = (counter.incompleteLayoutCount || 0) + 1;
        for (const line of laidOut.lines) {
          const r = line.rect;
          const t = rasterLineTrimEnd(line.text);
          if (t === null) continue;
          if (t.length > 2e3) {
            counter.charTruncatedLines = (counter.charTruncatedLines || 0) + 1;
            counter.charTruncatedChars = (counter.charTruncatedChars || 0) + (t.length - 2e3);
          }
          texts.push(__spreadProps(__spreadValues({
            type: "text",
            text: t.slice(0, 2e3),
            x: Math.max(0, Math.round(r.left + view.scrollX)),
            y: Math.max(0, Math.round(r.top + view.scrollY)),
            width: Math.max(1, Math.round(r.width)),
            height: Math.max(1, Math.round(r.height)),
            fontSize,
            bold: /bold|^[6-9]00$/.test(cs.fontWeight),
            italic: /italic|oblique/.test(cs.fontStyle),
            color: "#000000",
            clipX: line.clipX === true,
            underlayText: true
          }, ls !== 0 ? { letterSpacing: Math.round(ls * 1e3) / 1e3 } : {}), {
            __docTop: r.top + view.scrollY
          }));
        }
      }
      node = walker.nextNode();
    }
    if (depth < 6) {
      const scopeRoot = rootNode.nodeType === 9 ? rootNode.body : rootNode;
      if (scopeRoot && scopeRoot.querySelectorAll) {
        for (const host of Array.from(scopeRoot.querySelectorAll("*"))) {
          const sr = host.shadowRoot;
          if (sr) appendShadowOrNodeText(docOwner, sr, view, options, texts, counter, depth + 1);
        }
      }
    }
  }
  function collectOverlayTexts(document2, options) {
    const view = document2.defaultView;
    const texts = [];
    const counter = { n: 0, nodeBudgetOmitted: 0, incompleteLayoutCount: 0, charTruncatedLines: 0, charTruncatedChars: 0 };
    appendShadowOrNodeText(document2, document2.body, view, options, texts, counter, 0);
    return {
      texts,
      stats: {
        nodeBudgetOmitted: counter.nodeBudgetOmitted,
        incompleteLayoutCount: counter.incompleteLayoutCount,
        charTruncatedLines: counter.charTruncatedLines,
        charTruncatedChars: counter.charTruncatedChars
      }
    };
  }
  async function captureVisualCompleteDocument(document2, options = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const provider = options.trustedRasterProvider || getGlobalProvider();
    if (!provider || typeof provider.captureViewport !== "function") {
      throw new Error("TRUSTED_SURFACE_UNAVAILABLE");
    }
    const view = document2.defaultView;
    if (!view || !document2.body) throw new Error("EMPTY_PAGE");
    const origScrollX = Number.isFinite(view.scrollX) ? view.scrollX : 0;
    const origScrollY = Number.isFinite(view.scrollY) ? view.scrollY : 0;
    const strategy = options.envelopeStrategy === "viewport-sequence" ? "viewport-sequence" : "document";
    const interactionState = options.interactionState === "expand-all" ? "expand-all" : "visible";
    const hCap = Number.isFinite(options.hCap) && options.hCap >= 64 ? Math.floor(options.hCap) : DEFAULT_H_CAP;
    const pCap = Number.isFinite(options.maxPages) ? Math.max(1, Math.min(DEFAULT_P_CAP, Math.floor(options.maxPages))) : DEFAULT_P_CAP;
    const wait = options.sleepMs || ((ms) => new Promise((resolve) => {
      var _a2;
      const t = setTimeout(resolve, ms);
      (_a2 = t.unref) == null ? void 0 : _a2.call(t);
    }));
    const losses = [];
    const warnings = [];
    const loss = (entry) => losses.push(entry);
    const freezeStyle = document2.createElement("style");
    freezeStyle.setAttribute("data-pdf-blitzkrieg-freeze", "1");
    freezeStyle.textContent = "*,*::before,*::after{animation-play-state:paused!important;transition:none!important}";
    (document2.head || document2.documentElement).appendChild(freezeStyle);
    const uiHideStyle = document2.createElement("style");
    uiHideStyle.setAttribute("data-pdf-blitzkrieg-hide-ui", "1");
    uiHideStyle.textContent = `${OWN_UI_SELECTOR2}{display:none!important}`;
    const maskCandidates = [];
    const withOwnUiHidden = async (run) => {
      const saved = [];
      const savedGlyphFill = [];
      (document2.head || document2.documentElement).appendChild(uiHideStyle);
      for (const el of Array.from(document2.querySelectorAll(OWN_UI_SELECTOR2))) {
        const htmlEl = el;
        if (!htmlEl.style) continue;
        saved.push({ el: htmlEl, display: htmlEl.style.getPropertyValue("display"), priority: htmlEl.style.getPropertyPriority("display") });
        htmlEl.style.setProperty("display", "none", "important");
      }
      for (const m of maskCandidates) {
        const htmlEl = m.el;
        if (!htmlEl.style) continue;
        savedGlyphFill.push({
          el: htmlEl,
          fill: htmlEl.style.getPropertyValue("-webkit-text-fill-color"),
          fillPri: htmlEl.style.getPropertyPriority("-webkit-text-fill-color"),
          caret: htmlEl.style.getPropertyValue("caret-color"),
          caretPri: htmlEl.style.getPropertyPriority("caret-color")
        });
        htmlEl.style.setProperty("-webkit-text-fill-color", "transparent", "important");
        htmlEl.style.setProperty("caret-color", "transparent", "important");
      }
      try {
        return await run();
      } finally {
        for (const s of savedGlyphFill) {
          if (s.fill) s.el.style.setProperty("-webkit-text-fill-color", s.fill, s.fillPri);
          else s.el.style.removeProperty("-webkit-text-fill-color");
          if (s.caret) s.el.style.setProperty("caret-color", s.caret, s.caretPri);
          else s.el.style.removeProperty("caret-color");
        }
        for (const s of saved) {
          if (s.display) s.el.style.setProperty("display", s.display, s.priority);
          else s.el.style.removeProperty("display");
        }
        if (uiHideStyle.parentNode) uiHideStyle.parentNode.removeChild(uiHideStyle);
      }
    };
    const frameTimeoutMs = Number.isFinite(options.captureFrameTimeoutMs) && options.captureFrameTimeoutMs > 0 ? Math.max(10, Math.floor(options.captureFrameTimeoutMs)) : 6e4;
    const captureFrameWithDeadline = (run) => new Promise((resolve, reject) => {
      var _a2;
      if ((_a2 = options.shouldCancel) == null ? void 0 : _a2.call(options)) {
        reject(new Error("CANCELLED"));
        return;
      }
      const startedAt = Date.now();
      const timer = setInterval(() => {
        var _a3;
        if ((_a3 = options.shouldCancel) == null ? void 0 : _a3.call(options)) {
          clearInterval(timer);
          reject(new Error("CANCELLED"));
        } else if (Date.now() - startedAt >= frameTimeoutMs) {
          clearInterval(timer);
          reject(new Error("TRUSTED_FRAME_TIMEOUT"));
        }
      }, 20);
      Promise.resolve().then(run).then(
        (value) => {
          clearInterval(timer);
          resolve(value);
        },
        (err) => {
          clearInterval(timer);
          reject(err);
        }
      );
    });
    const isFixedAnchor = (anchor) => {
      let cur = anchor;
      for (let depth = 0; cur && depth < 64; depth++) {
        try {
          if (view.getComputedStyle(cur).position === "fixed") return true;
        } catch (e) {
        }
        if (cur === document2.documentElement) break;
        cur = cur.parentElement;
      }
      return false;
    };
    const fixedRestores = [];
    const stickyRestores = [];
    const detailsRestores = [];
    try {
      if (strategy === "document") {
        let scanned = 0;
        for (const el of document2.querySelectorAll("*")) {
          if ((scanned++ & 63) === 0 && ((_a = options.shouldCancel) == null ? void 0 : _a.call(options))) throw new Error("CANCELLED");
          const htmlEl = el;
          if (typeof htmlEl.matches === "function" && (htmlEl.matches(OWN_UI_SELECTOR2) || htmlEl.closest && htmlEl.closest(OWN_UI_SELECTOR2))) continue;
          let cs;
          try {
            cs = view.getComputedStyle(el);
          } catch (e) {
            continue;
          }
          if (!htmlEl.style) continue;
          if (cs.position === "fixed") {
            const origRect = htmlEl.getBoundingClientRect();
            const nonNone = (v) => Boolean(v && v !== "none" && v !== "");
            const isTransformCb = (st) => nonNone(st.transform) || nonNone(st.filter) || nonNone(st.perspective) || /transform|filter|perspective/.test(st.willChange || "") || Boolean(st.contain && /\b(layout|paint|strict|content)\b/.test(st.contain));
            let cbEl = null;
            let anc = htmlEl.parentElement;
            while (anc && anc !== document2.documentElement) {
              let acs;
              try {
                acs = view.getComputedStyle(anc);
              } catch (e) {
                break;
              }
              if (acs.position && acs.position !== "static" || isTransformCb(acs)) {
                cbEl = anc;
                break;
              }
              anc = anc.parentElement;
            }
            const boxSizing = cs.boxSizing || "content-box";
            const padL = Number.parseFloat(cs.paddingLeft) || 0;
            const padR = Number.parseFloat(cs.paddingRight) || 0;
            const padT = Number.parseFloat(cs.paddingTop) || 0;
            const padB = Number.parseFloat(cs.paddingBottom) || 0;
            const bordL = Number.parseFloat(cs.borderLeftWidth) || 0;
            const bordR = Number.parseFloat(cs.borderRightWidth) || 0;
            const bordT = Number.parseFloat(cs.borderTopWidth) || 0;
            const bordB = Number.parseFloat(cs.borderBottomWidth) || 0;
            const props = ["position", "top", "left", "right", "bottom", "width", "height", "transform"];
            const savedProps = props.map((p) => ({ p, v: htmlEl.style.getPropertyValue(p), pri: htmlEl.style.getPropertyPriority(p) }));
            const restoreFixed = () => {
              for (const s of savedProps) {
                if (s.v) htmlEl.style.setProperty(s.p, s.v, s.pri);
                else htmlEl.style.removeProperty(s.p);
              }
            };
            fixedRestores.push(restoreFixed);
            const px = (n) => `${Math.round(n * 1e3) / 1e3}px`;
            try {
              const origTransform = savedProps[savedProps.length - 1];
              htmlEl.style.setProperty("transform", "none", "important");
              const bw = htmlEl.offsetWidth > 0 ? htmlEl.offsetWidth : htmlEl.getBoundingClientRect().width;
              const bh = htmlEl.offsetHeight > 0 ? htmlEl.offsetHeight : htmlEl.getBoundingClientRect().height;
              if (origTransform.v) htmlEl.style.setProperty("transform", origTransform.v, origTransform.pri);
              else htmlEl.style.removeProperty("transform");
              const cssW = boxSizing === "border-box" ? bw : bw - (padL + padR + bordL + bordR);
              const cssH = boxSizing === "border-box" ? bh : bh - (padT + padB + bordT + bordB);
              htmlEl.style.setProperty("position", "absolute", "important");
              htmlEl.style.setProperty("right", "auto", "important");
              htmlEl.style.setProperty("bottom", "auto", "important");
              htmlEl.style.setProperty("width", px(Math.max(0.5, cssW)), "important");
              htmlEl.style.setProperty("height", px(Math.max(0.5, cssH)), "important");
              htmlEl.style.setProperty("left", "0px", "important");
              htmlEl.style.setProperty("top", "0px", "important");
              const r0 = htmlEl.getBoundingClientRect();
              htmlEl.style.setProperty("left", "100px", "important");
              const rx = htmlEl.getBoundingClientRect();
              htmlEl.style.setProperty("left", "0px", "important");
              htmlEl.style.setProperty("top", "100px", "important");
              const ry = htmlEl.getBoundingClientRect();
              const jxX = (rx.left - r0.left) / 100, jxY = (rx.top - r0.top) / 100;
              const jyX = (ry.left - r0.left) / 100, jyY = (ry.top - r0.top) / 100;
              const det = jxX * jyY - jyX * jxY;
              let absLeft, absTop;
              if (Number.isFinite(det) && Math.abs(det) > 1e-6 && [origRect.left, origRect.top, r0.left, r0.top].every(Number.isFinite)) {
                const dx = origRect.left - r0.left;
                const dy = origRect.top - r0.top;
                absLeft = (dx * jyY - dy * jyX) / det;
                absTop = (jxX * dy - jxY * dx) / det;
              } else {
                const docLeft = origRect.left + view.scrollX;
                const docTop = origRect.top + view.scrollY;
                absLeft = docLeft;
                absTop = docTop;
                if (cbEl) {
                  const cbRect = cbEl.getBoundingClientRect();
                  const cbStyle = view.getComputedStyle(cbEl);
                  const borderL = Number.parseFloat(cbStyle.borderLeftWidth) || 0;
                  const borderT = Number.parseFloat(cbStyle.borderTopWidth) || 0;
                  absLeft = docLeft - (cbRect.left + view.scrollX + borderL);
                  absTop = docTop - (cbRect.top + view.scrollY + borderT);
                }
              }
              htmlEl.style.setProperty("left", px(absLeft), "important");
              htmlEl.style.setProperty("top", px(absTop), "important");
              if (origTransform.v) htmlEl.style.setProperty("transform", origTransform.v, origTransform.pri);
              else htmlEl.style.removeProperty("transform");
            } catch (e) {
              restoreFixed();
              fixedRestores.pop();
            }
          } else if (cs.position === "sticky") {
            const stickyProps = ["position", "top", "right", "bottom", "left", "z-index"];
            const savedSticky = stickyProps.map((p) => ({ p, v: htmlEl.style.getPropertyValue(p), pri: htmlEl.style.getPropertyPriority(p) }));
            htmlEl.style.setProperty("position", "relative", "important");
            htmlEl.style.setProperty("top", "auto", "important");
            htmlEl.style.setProperty("right", "auto", "important");
            htmlEl.style.setProperty("bottom", "auto", "important");
            htmlEl.style.setProperty("left", "auto", "important");
            if (!cs.zIndex || cs.zIndex === "auto") htmlEl.style.setProperty("z-index", "0", "important");
            stickyRestores.push(() => {
              for (const s of savedSticky) {
                if (s.v) htmlEl.style.setProperty(s.p, s.v, s.pri);
                else htmlEl.style.removeProperty(s.p);
              }
            });
          }
        }
      }
      if (interactionState === "expand-all") {
        const details = Array.from(document2.querySelectorAll("details:not([open])")).slice(0, MAX_DETAILS_EXPAND);
        for (const d of details) {
          detailsRestores.push({ el: d, open: d.open });
          d.open = true;
        }
        loss({ code: "INTERACTION_LIMIT_DOC", count: Math.max(1, details.length), bbox: null, mechanism: "M2", severity: "info", reason: `expand-all envelope opened ${details.length} closed <details> statically; JS click-driven tabs/accordions are not simulated` });
      }
      const vpCssH = Math.max(64, document2.documentElement.clientHeight || view.innerHeight || 800);
      const cssWidth = Math.max(64, Math.min(8192, Math.floor(document2.documentElement.clientWidth || view.innerWidth || 390)));
      if (strategy === "document") {
        const step = Math.max(64, Math.floor(vpCssH * 0.8));
        const maxSteps = Math.min(400, Math.ceil(hCap / step) + 64);
        let lastDocHeight = Math.max(document2.documentElement.scrollHeight, document2.body.scrollHeight);
        let stableBottomHits = 0;
        for (let s = 1; s <= maxSteps; s++) {
          if ((_b = options.shouldCancel) == null ? void 0 : _b.call(options)) throw new Error("CANCELLED");
          const goalY = Math.min(hCap, s * step);
          view.scrollTo(0, goalY);
          await wait(20);
          const newDocHeight = Math.max(document2.documentElement.scrollHeight, document2.body.scrollHeight);
          const atBottom = view.scrollY + vpCssH >= newDocHeight - 2;
          if (goalY >= hCap) break;
          if (atBottom && newDocHeight <= lastDocHeight + 2) {
            stableBottomHits++;
            if (stableBottomHits >= 2) break;
          } else {
            stableBottomHits = 0;
          }
          lastDocHeight = newDocHeight;
        }
        view.scrollTo(0, 0);
        await wait(20);
      }
      const docHeight = Math.ceil(Math.max(
        document2.documentElement.scrollHeight,
        document2.body.getBoundingClientRect().bottom + view.scrollY,
        document2.body.scrollHeight
      ));
      const capturedCssHeight = Math.min(docHeight, hCap);
      const contentHeightPt = options.contentHeightPt && options.contentHeightPt > 0 ? options.contentHeightPt : 499 * (options.contentRatio || 746 / 499);
      const contentWidthPt = options.contentWidth && options.contentWidth > 0 ? options.contentWidth : 499;
      const idealSliceCssHeight = cssWidth * (contentHeightPt / Math.max(1, contentWidthPt));
      const overlayForms = collectLayoutFormFields(document2, options);
      for (const item of overlayForms.unsupported) {
        loss({ code: "UNSUPPORTED_INTERACTION", count: 1, bbox: item.bbox, mechanism: "M3", severity: "warn", reason: item.reason, category: "F5" });
      }
      if (overlayForms.quotaOmittedControls > 0) {
        loss({
          code: "PAGE_BUDGET_REACHED",
          count: overlayForms.quotaOmittedControls,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `${overlayForms.quotaOmittedControls} visible form controls omitted after reaching the 2,000-item form collection quota`
        });
        warnings.push(`\u6805\u683C\u53E0\u52A0\u8868\u5355\u63A7\u4EF6\u8D85\u51FA 2,000 \u9879\u6536\u96C6\u914D\u989D\uFF0C\u5DF2\u7701\u7565 ${overlayForms.quotaOmittedControls} \u9879\uFF08PAGE_BUDGET_REACHED\uFF09`);
      }
      for (let fi = 0; fi < overlayForms.items.length; fi++) {
        const item = overlayForms.items[fi];
        const el = overlayForms.itemElements[fi];
        if (!el || item.field.fieldType !== "text") continue;
        const value = String(item.field.value || "");
        if (!value.trim()) continue;
        const docX = item.field.rect.x;
        const docW = item.field.rect.width;
        const docY = item.docY;
        const docH = item.heightCss;
        if (docY + docH <= 0 || docY >= capturedCssHeight) continue;
        if (Math.min(cssWidth, docX + docW) - Math.max(0, docX) < 0.5) continue;
        const cs = view.getComputedStyle(el);
        const fsParsed = Number.parseFloat(cs.fontSize);
        maskCandidates.push({
          el,
          value: value.slice(0, 2e3),
          docX,
          docY,
          vpTop: docY - view.scrollY,
          w: docW,
          h: docH,
          color: cs.color || "#000000",
          fontSize: Number.isFinite(fsParsed) && fsParsed > 0 ? fsParsed : 12,
          fontWeight: cs.fontWeight || "400",
          isFixed: Boolean(cs.position === "fixed")
        });
      }
      const frames = [];
      const fixedLinksByFrame = [];
      const decoded = [];
      const decodeFn = options.decodeFrame || ((dataUrl) => decodeImage(view, dataUrl));
      let actualCoveredCss = 0;
      let documentFrameStalled = false;
      let documentFrameCapHit = false;
      let vpSeqStoppedByPCap = false;
      if (strategy === "document") {
        let y = 0;
        while (y < capturedCssHeight - 0.5) {
          if (frames.length >= MAX_DOCUMENT_FRAMES) {
            documentFrameCapHit = true;
            break;
          }
          if ((_c = options.shouldCancel) == null ? void 0 : _c.call(options)) throw new Error("CANCELLED");
          const targetScroll = Math.max(0, Math.min(y, capturedCssHeight - vpCssH));
          view.scrollTo(0, targetScroll);
          await wait(30);
          const frame = await withOwnUiHidden(() => captureFrameWithDeadline(() => provider.captureViewport({ scrollX: 0, scrollY: targetScroll, width: cssWidth, height: Math.ceil(vpCssH) })));
          if (!frame || !frame.dataUrl || frame.width < 1 || frame.height < 1) throw new Error("TRUSTED_FRAME_INVALID");
          const actualSy = Number.isFinite(frame.scrollY) ? frame.scrollY : targetScroll;
          const vpH = frame.viewportHeight || frame.height / (frame.width / (frame.viewportWidth || cssWidth));
          if (!Number.isFinite(vpH) || vpH <= 0) throw new Error("TRUSTED_FRAME_INVALID");
          const effHeight = Math.min(vpH, capturedCssHeight - actualSy);
          if (effHeight <= 0) {
            documentFrameStalled = true;
            break;
          }
          frames.push(__spreadProps(__spreadValues({}, frame), { scrollY: actualSy, viewportHeight: vpH, __coveredCss: effHeight }));
          decoded.push(await decodeFn(frame.dataUrl));
          const nextY = actualSy + effHeight;
          if (nextY <= y + 0.5 || actualSy > actualCoveredCss + 0.5) {
            documentFrameStalled = true;
            break;
          }
          actualCoveredCss = Math.min(capturedCssHeight, Math.max(actualCoveredCss, nextY));
          y = nextY;
        }
        view.scrollTo(0, 0);
        if (documentFrameStalled) throw new Error("TRUSTED_FRAME_STALLED");
      } else {
        const vpH = vpCssH;
        let vpSeqCoveredEnd = 0;
        for (let y = 0; y < capturedCssHeight - 0.5; y += vpH) {
          if (frames.length >= pCap) {
            vpSeqStoppedByPCap = true;
            break;
          }
          if ((_d = options.shouldCancel) == null ? void 0 : _d.call(options)) throw new Error("CANCELLED");
          view.scrollTo(0, y);
          await wait(30);
          const frame = await withOwnUiHidden(() => captureFrameWithDeadline(() => provider.captureViewport({ scrollX: 0, scrollY: y, width: cssWidth, height: Math.ceil(vpH) })));
          if (!frame || !frame.dataUrl || frame.width < 1 || frame.height < 1) throw new Error("TRUSTED_FRAME_INVALID");
          const actualSy = Number.isFinite(frame.scrollY) ? frame.scrollY : y;
          const origVpH = frame.viewportHeight || frame.height / (frame.width / (frame.viewportWidth || cssWidth)) || vpH;
          const effHeight = Math.min(origVpH, capturedCssHeight - actualSy);
          if (effHeight <= 0) break;
          if (actualSy > vpSeqCoveredEnd + 0.5) throw new Error("TRUSTED_FRAME_STALLED");
          vpSeqCoveredEnd = Math.max(vpSeqCoveredEnd, actualSy + effHeight);
          frames.push(__spreadProps(__spreadValues({}, frame), { scrollY: actualSy, viewportHeight: origVpH, __coveredCss: effHeight }));
          fixedLinksByFrame.push(collectStructuredLinks(document2, view, cssWidth, Math.max(view.scrollY, actualSy) + vpH, __spreadProps(__spreadValues({}, options), { linkFilter: isFixedAnchor })));
          decoded.push(await decodeFn(frame.dataUrl));
        }
        view.scrollTo(0, 0);
      }
      if (!frames.length) throw new Error("TRUSTED_FRAME_EMPTY");
      const firstScale = frames[0].viewportWidth > 0 ? frames[0].width / frames[0].viewportWidth : 1;
      const pagePixelWidth = Math.max(1, Math.round(cssWidth * firstScale));
      const coveragePlanCss = strategy === "document" ? Math.max(0, Math.min(capturedCssHeight, actualCoveredCss)) : capturedCssHeight;
      const blankCanvas = document2.createElement("canvas");
      const stripHeight = Math.max(1, Math.min(32e3, Math.ceil(coveragePlanCss)));
      blankCanvas.width = 32;
      blankCanvas.height = stripHeight;
      let blankFlags = new Uint8Array(stripHeight);
      try {
        const bctx = blankCanvas.getContext("2d");
        if (bctx) {
          bctx.fillStyle = "#ffffff";
          bctx.fillRect(0, 0, blankCanvas.width, blankCanvas.height);
          for (let i = 0; i < frames.length; i++) {
            const f = frames[i], img = decoded[i];
            if (!img) continue;
            const drawTopCss = Math.max(0, f.scrollY);
            const drawBottomCss = Math.min(coveragePlanCss, f.scrollY + f.__coveredCss);
            if (drawBottomCss <= drawTopCss) continue;
            const srcYRatio = f.height > 0 ? f.height / Math.max(1e-3, f.viewportHeight) : 1;
            const srcY = Math.max(0, Math.round((drawTopCss - f.scrollY) * srcYRatio));
            if (srcY >= f.height) continue;
            const srcH = Math.max(1, Math.min(Math.round((drawBottomCss - drawTopCss) * srcYRatio), f.height - srcY));
            bctx.drawImage(img, 0, srcY, f.width, srcH, 0, Math.round(drawTopCss), 32, Math.max(1, Math.round(drawBottomCss - drawTopCss)));
          }
          blankFlags = sampleBlankRows(blankCanvas);
        }
      } catch (e) {
      }
      const isBlankSourceRow = (srcRow) => {
        const y = Math.floor(srcRow);
        return y >= 0 && y < blankFlags.length ? blankFlags[y] === 1 : false;
      };
      let slicesPlan;
      let sliceFrameMap;
      if (strategy === "viewport-sequence") {
        slicesPlan = frames.map((f) => ({ top: f.scrollY, height: f.__coveredCss, forced: false }));
        sliceFrameMap = frames.map((_, idx) => idx);
      } else {
        const maxPagePt = Math.min(MAX_PAGE_PT, options.maxPageHeightPt && options.maxPageHeightPt > 0 ? options.maxPageHeightPt : MAX_PAGE_PT);
        const scalePtPerCss = contentWidthPt / cssWidth;
        const maxSliceCssByPage = maxPagePt * 0.999 / Math.max(0.01, scalePtPerCss);
        const sliceCssLimit = Math.max(16, Math.min(idealSliceCssHeight, maxSliceCssByPage));
        slicesPlan = planRasterSlices(coveragePlanCss, sliceCssLimit, isBlankSourceRow).slices;
        sliceFrameMap = slicesPlan.map(() => null);
      }
      const finalDocHeight = Math.ceil(Math.max(
        document2.documentElement.scrollHeight,
        document2.body.scrollHeight,
        document2.body.getBoundingClientRect().bottom + view.scrollY
      ));
      const totalObservedDocHeight = Math.max(docHeight, finalDocHeight, 1);
      const pCapCountExceeded = slicesPlan.length > pCap;
      const pCapTruncated = pCapCountExceeded || vpSeqStoppedByPCap;
      let truncatedByCap = capturedCssHeight < totalObservedDocHeight - 0.5 || pCapTruncated || coveragePlanCss < capturedCssHeight - 0.5;
      if (slicesPlan.length > pCap) {
        slicesPlan = slicesPlan.slice(0, pCap);
        sliceFrameMap = sliceFrameMap.slice(0, pCap);
      }
      const lastSlice = slicesPlan[slicesPlan.length - 1];
      const lastEnd = lastSlice ? lastSlice.top + lastSlice.height : 0;
      const effectiveHeightCss = Math.max(1, Math.min(capturedCssHeight, lastEnd > 0 ? lastEnd : capturedCssHeight));
      if (effectiveHeightCss < totalObservedDocHeight - 0.5) truncatedByCap = true;
      const stopReason = !truncatedByCap ? "complete" : vpSeqStoppedByPCap ? "p-cap" : effectiveHeightCss >= hCap - 0.5 && !documentFrameCapHit ? "h-cap" : pCapCountExceeded && !documentFrameCapHit ? "p-cap" : "budget";
      if (truncatedByCap) {
        const coveragePct = (Math.min(1, effectiveHeightCss / totalObservedDocHeight) * 100).toFixed(2);
        loss({
          code: "CONTENT_TRUNCATED",
          count: 1,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `Visual-complete capture stopped at ${Math.round(effectiveHeightCss)}px of observed ${Math.round(totalObservedDocHeight)}px (coverage=${coveragePct}%, stopReason=${stopReason}, H_cap=${hCap}, pCap=${pCap})`
        });
        warnings.push(`\u9875\u9762\u5DF2\u6309\u5305\u7EDC\u622A\u65AD\uFF1A\u8986\u76D6 ${coveragePct}%\uFF08CONTENT_TRUNCATED\uFF0C\u539F\u56E0 ${stopReason}\uFF09`);
      }
      const imageFormat = options.imageFormat === "jpeg" ? "jpeg" : "png";
      if (imageFormat === "jpeg") {
        loss({ code: "LOSSY_ENCODING", count: 1, bbox: { x: 0, y: 0, width: cssWidth, height: Math.max(1, effectiveHeightCss) }, mechanism: "M10", severity: "degraded", reason: "Visual-complete pages encoded with JPEG lossy option; E_vis must use measured MAD/delta>8, never assumed lossless" });
      }
      if (fixedRestores.length || stickyRestores.length) {
        loss({
          code: "ENVELOPE_POLICY_APPLIED",
          count: fixedRestores.length + stickyRestores.length,
          bbox: null,
          mechanism: "M7",
          severity: "info",
          reason: `document envelope converted ${fixedRestores.length} fixed elements to in-flow absolute positions (retained once) and ${stickyRestores.length} sticky elements to in-flow relative positions (top:auto, not repeated per viewport)`
        });
      }
      let wideGamutDetected = Boolean(((_e = options.riskRecord) == null ? void 0 : _e.riskFeatures) && options.riskRecord.riskFeatures.includes("wide-gamut-color"));
      if (!wideGamutDetected) {
        try {
          wideGamutDetected = detectCaptureRisks(document2).wideGamutDetected;
        } catch (e) {
          wideGamutDetected = false;
        }
      }
      if (wideGamutDetected) {
        loss({ code: "WIDE_GAMUT_L2", count: 1, bbox: null, mechanism: "M9", severity: "warn", category: "F5", reason: "Page uses display-p3/rec2020 wide-gamut colours; captured under default sRGB reference with gamut mapping/clipping (L2). Wide-gamut ICC capture remains gated on device+viewer verification." });
      }
      const overlayTextCollection = collectOverlayTexts(document2, options);
      const overlayTexts = overlayTextCollection.texts;
      const underlaySourceStats = overlayTextCollection.stats;
      const underlaySourceOmissions = underlaySourceStats.nodeBudgetOmitted + underlaySourceStats.incompleteLayoutCount + underlaySourceStats.charTruncatedLines;
      const linkSourceHeight = Math.max(docHeight, finalDocHeight, effectiveHeightCss);
      const allLinkPass = collectStructuredLinks(document2, view, cssWidth, linkSourceHeight, options);
      const docDests = allLinkPass.destinations.filter((d) => d.y <= effectiveHeightCss);
      const docDestIdByY = /* @__PURE__ */ new Map();
      for (const d of allLinkPass.destinations) {
        if (!docDestIdByY.has(d.y)) docDestIdByY.set(d.y, d.id);
      }
      const docDestIds = new Set(docDests.map((d) => d.id));
      const outOfRangeBoxes = [];
      const remapLinksToDocDests = (rawLinks, destsById) => {
        const kept = [];
        for (const l of rawLinks) {
          if (l.action.type !== "goto") {
            kept.push(l);
            continue;
          }
          const targetY = destsById.get(l.action.destination);
          const docId = targetY !== void 0 ? docDestIdByY.get(targetY) : void 0;
          if (docId && targetY !== void 0 && targetY <= effectiveHeightCss && docDestIds.has(docId)) {
            kept.push(__spreadProps(__spreadValues({}, l), { action: { type: "goto", destination: docId } }));
          } else {
            const frag = l.fragments[0];
            outOfRangeBoxes.push(frag && frag.width > 0 && frag.height > 0 ? { x: Math.max(0, frag.x), y: Math.max(0, frag.y), width: frag.width, height: frag.height } : { x: 0, y: 0, width: Math.max(1, cssWidth), height: 1 });
          }
        }
        return kept;
      };
      const linkCollectOptions = strategy === "viewport-sequence" ? __spreadProps(__spreadValues({}, options), { linkFilter: (a) => !isFixedAnchor(a) }) : options;
      const flowCollected = collectStructuredLinks(document2, view, cssWidth, linkSourceHeight, linkCollectOptions);
      const flowDestY = new Map(flowCollected.destinations.map((d) => [d.id, d.y]));
      const flowKeptLinks = remapLinksToDocDests(flowCollected.links, flowDestY);
      const pseudoSlices = slicesPlan.map((s) => ({ top: s.top, height: s.height }));
      const linkLayout = layoutStructuredLinks(flowKeptLinks, docDests, pseudoSlices, cssWidth, options);
      let fixedLinkCapSkipped = 0;
      const fixedCapBoxes = [];
      if (strategy === "viewport-sequence") {
        const RASTER_MAX_LINKS_PER_PAGE = 1e3;
        const RASTER_MAX_LINKS_TOTAL = 1e4;
        const RASTER_MAX_FRAGMENTS_TOTAL = 3e4;
        const allMappedFixed = [];
        for (let fi = 0; fi < fixedLinksByFrame.length; fi++) {
          const fc = fixedLinksByFrame[fi];
          if (!fc.links.length) continue;
          const fcDestY = new Map(fc.destinations.map((d) => [d.id, d.y]));
          for (const l of remapLinksToDocDests(fc.links, fcDestY)) allMappedFixed.push(l);
        }
        const fixedGlobal = layoutStructuredLinks(allMappedFixed, docDests, pseudoSlices, cssWidth, options);
        let totalLinks = linkLayout.links.reduce((sum, arr) => sum + arr.length, 0);
        let totalFragments = linkLayout.links.reduce((sum, arr) => sum + arr.reduce((s, l) => s + l.fragments.length, 0), 0);
        for (let i = 0; i < slicesPlan.length; i++) {
          const existingKeys = new Set((linkLayout.links[i] || []).map((l) => `${JSON.stringify(l.action)}
${JSON.stringify(l.fragments)}`));
          for (const l of fixedGlobal.links[i] || []) {
            const key = `${JSON.stringify(l.action)}
${JSON.stringify(l.fragments)}`;
            if (existingKeys.has(key)) continue;
            const fragCount = l.fragments.length;
            if ((linkLayout.links[i] || []).length >= RASTER_MAX_LINKS_PER_PAGE || totalLinks >= RASTER_MAX_LINKS_TOTAL || totalFragments + fragCount > RASTER_MAX_FRAGMENTS_TOTAL || fragCount < 1) {
              fixedLinkCapSkipped++;
              const f0 = l.fragments[0];
              if (fixedCapBoxes.length < 20 && f0) fixedCapBoxes.push({ x: Math.max(0, f0.x), y: Math.max(0, f0.y), width: Math.max(1, f0.width), height: Math.max(1, f0.height) });
              continue;
            }
            existingKeys.add(key);
            linkLayout.links[i].push(l);
            totalLinks++;
            totalFragments += fragCount;
          }
        }
      }
      if (outOfRangeBoxes.length > 0) {
        loss({
          code: "LINK_SKIPPED",
          count: outOfRangeBoxes.length,
          bbox: outOfRangeBoxes[0],
          mechanism: "M12",
          severity: "warn",
          reason: `${outOfRangeBoxes.length} goto link(s) omitted because their target is outside final captured height ${Math.round(effectiveHeightCss)}px (no boundary-clamped substitute destination created)`
        });
        warnings.push(`${outOfRangeBoxes.length} \u4E2A\u5185\u90E8\u94FE\u63A5\u56E0\u76EE\u6807\u8D85\u51FA\u6700\u7EC8\u6355\u83B7\u8303\u56F4\u5DF2\u7701\u7565\uFF08LINK_SKIPPED\uFF09`);
      }
      if (fixedLinkCapSkipped > 0) {
        loss({
          code: "LINK_SKIPPED",
          count: fixedLinkCapSkipped,
          bbox: fixedCapBoxes[0] || { x: 0, y: 0, width: Math.max(1, cssWidth), height: 1 },
          mechanism: "M12",
          severity: "warn",
          reason: `${fixedLinkCapSkipped} fixed-layer link(s) omitted when merging per-page fixed links exceeded Android Contract limits (1,000/page, 10,000 total links, 30,000 fragments) or had no fragment`
        });
        warnings.push(`\u56FA\u5B9A\u5C42\u94FE\u63A5\u5408\u5E76\u8D85\u51FA\u94FE\u63A5/\u7247\u6BB5\u4E0A\u9650\uFF0C\u5DF2\u7701\u7565 ${fixedLinkCapSkipped} \u6761\u5E76\u8BB0 LINK_SKIPPED\uFF08\u5951\u7EA6\u4ECD\u4FDD\u6301\u95ED\u5408\uFF09`);
      }
      const headings = [];
      for (const hEl of Array.from(document2.querySelectorAll("h1,h2,h3,h4,h5,h6")).slice(0, 2e3)) {
        if (!visibleTextParent(hEl, view)) continue;
        const r = hEl.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const title = cleanSingleLine(hEl.textContent || "", 300, "");
        if (title) headings.push({ level: Number(hEl.tagName[1]), text: title, docY: r.top + view.scrollY });
      }
      const resources = {};
      const pages = [];
      let blankUniformSlices = 0;
      let budgetOmittedSlices = 0;
      const headingOwnerSlice = headings.map((h) => ownerSliceIndexInSlices(slicesPlan, h.docY));
      const formOwnerSlice = overlayForms.items.map((item) => ownerSliceIndexInSlices(slicesPlan, item.docY));
      let cappedHeadingsForms = 0;
      let omittedUnderlayBudget = 0;
      let rasterElementBudgetOmitted = 0;
      let outOfBoundsFormFields = 0;
      let rasterStaticFallbackFields = 0;
      let laidOutElementTotal = 0;
      let laidOutTextCharTotal = 0;
      const jsonEncoder = new TextEncoder();
      const NON_RESOURCE_JSON_RESERVE_BYTES = 2 * 1024 * 1024;
      let acceptedResourceBase64Chars = 0;
      let acceptedResourceCount = 0;
      let resourcesJsonBytes = 2;
      let pagesJsonBytes = 2;
      let lastEmittedEndCss = 0;
      let aggregateBudgetStopped = false;
      const sliceCanvas = document2.createElement("canvas");
      const encodeCanvas = document2.createElement("canvas");
      try {
        for (let i = 0; i < slicesPlan.length; i++) {
          if ((_f = options.shouldCancel) == null ? void 0 : _f.call(options)) throw new Error("CANCELLED");
          const s = slicesPlan[i];
          if (s.top >= effectiveHeightCss - 0.01) break;
          const sliceH = Math.round(Math.min(s.height, effectiveHeightCss - s.top) * 1e3) / 1e3;
          if (sliceH <= 0.5) continue;
          const pxH = Math.max(1, Math.round(sliceH * firstScale));
          sliceCanvas.width = pagePixelWidth;
          sliceCanvas.height = pxH;
          const ctx = sliceCanvas.getContext("2d");
          if (!ctx) throw new Error("TRUSTED_SURFACE_UNAVAILABLE");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          const frameIndices = strategy === "viewport-sequence" ? sliceFrameMap[i] !== null && sliceFrameMap[i] !== void 0 ? [sliceFrameMap[i]] : [] : frames.map((_, idx) => idx);
          for (const fi of frameIndices) {
            const f = frames[fi];
            const img = decoded[fi];
            if (!f || !img) continue;
            const coveredCss = Math.max(0, Math.min(f.__coveredCss, f.viewportHeight));
            const fEnd = f.scrollY + coveredCss;
            if (fEnd <= s.top + 1e-3 || f.scrollY >= s.top + sliceH - 1e-3) continue;
            const overlapTop = Math.max(s.top, f.scrollY);
            const overlapBottom = Math.min(s.top + sliceH, fEnd);
            if (overlapBottom <= overlapTop + 5e-4) continue;
            const srcYRatio = f.height > 0 ? f.height / Math.max(1e-3, f.viewportHeight) : firstScale;
            const srcXRatio = f.width > 0 ? f.width / Math.max(1, f.viewportWidth || cssWidth) : firstScale;
            const sy = Math.max(0, Math.round((overlapTop - f.scrollY) * srcYRatio));
            if (sy >= f.height) continue;
            const sh = Math.max(1, Math.min(Math.round((overlapBottom - overlapTop) * srcYRatio), f.height - sy));
            const dy = Math.max(0, Math.round((overlapTop - s.top) * firstScale));
            const dh = Math.max(1, Math.round((overlapBottom - overlapTop) * firstScale));
            try {
              ctx.drawImage(img, 0, sy, Math.min(f.width, Math.round(cssWidth * srcXRatio)), sh, 0, dy, sliceCanvas.width, dh);
            } catch (e) {
            }
          }
          let sliceStd = 0;
          try {
            const data = ctx.getImageData(0, 0, sliceCanvas.width, sliceCanvas.height).data;
            let sum = 0, sumSq = 0, n = 0;
            for (let p = 0; p < data.length; p += 64) {
              const luma = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
              sum += luma;
              sumSq += luma * luma;
              n++;
            }
            const mean = n ? sum / n : 0;
            sliceStd = n ? Math.sqrt(Math.max(0, sumSq / n - mean * mean)) : 0;
          } catch (e) {
          }
          const isBlankUniform = sliceStd < 1;
          let pageCappedHere = 0;
          const formFields = [];
          const usedFormNames = /* @__PURE__ */ new Set();
          const emittedTextElsOnPage = /* @__PURE__ */ new Set();
          for (let fi = 0; fi < overlayForms.items.length; fi++) {
            if (formOwnerSlice[fi] !== i) continue;
            const item = overlayForms.items[fi];
            const rawX = item.field.rect.x;
            const rawW = item.field.rect.width;
            const ix0 = Math.max(0, rawX);
            const ix1 = Math.min(cssWidth, rawX + rawW);
            const vTop = Math.max(s.top, item.docY);
            const vBot = Math.min(s.top + sliceH, item.docY + item.heightCss);
            if (ix1 <= ix0 || vBot <= vTop + 1e-6) {
              outOfBoundsFormFields++;
              continue;
            }
            if (formFields.length >= 200) {
              pageCappedHere++;
              continue;
            }
            let name = item.field.name;
            let suffix = 2;
            while (usedFormNames.has(name)) name = `${item.field.name.slice(0, 110)}__${suffix++}`;
            usedFormNames.add(name);
            const localY = Math.max(0, Math.min(sliceH - 0.5, vTop - s.top));
            const fx = Math.max(0, Math.min(Math.round(ix0 * 1e3) / 1e3, Math.max(0, Math.round((cssWidth - 0.5) * 1e3) / 1e3)));
            const fw = Math.min(Math.max(0.5, cssWidth - fx), Math.max(0.5, Math.round((ix1 - ix0) * 1e3) / 1e3));
            formFields.push(__spreadProps(__spreadValues({}, item.field), {
              name,
              rect: {
                x: Math.round(fx * 1e3) / 1e3,
                y: Math.round(localY * 1e3) / 1e3,
                width: Math.round(fw * 1e3) / 1e3,
                height: Math.round(Math.max(0.5, Math.min(vBot - vTop, sliceH - localY)) * 1e3) / 1e3
              }
            }));
            const itemEl = overlayForms.itemElements[fi];
            if (itemEl) emittedTextElsOnPage.add(itemEl);
          }
          for (const m of maskCandidates) {
            if (emittedTextElsOnPage.has(m.el)) continue;
            const topDoc = m.isFixed && strategy === "viewport-sequence" ? s.top + m.vpTop : m.docY;
            const botDoc = topDoc + m.h;
            const visTop = Math.max(s.top, topDoc);
            const visBot = Math.min(s.top + sliceH, botDoc);
            const visL = Math.max(0, m.docX);
            const visR = Math.min(cssWidth, m.docX + m.w);
            if (visBot - visTop < 0.5 || visR - visL < 0.5) continue;
            try {
              ctx.save();
              ctx.beginPath();
              ctx.rect(visL * firstScale, (visTop - s.top) * firstScale, (visR - visL) * firstScale, (visBot - visTop) * firstScale);
              ctx.clip();
              ctx.fillStyle = m.color;
              ctx.font = `${m.fontWeight} ${m.fontSize}px sans-serif`;
              const baseline = (topDoc - s.top + Math.max(2, m.h * 0.72)) * firstScale;
              ctx.fillText(m.value, (m.docX + 2) * firstScale, baseline, Math.max(1, (visR - visL) * firstScale));
              ctx.restore();
              rasterStaticFallbackFields++;
            } catch (e) {
            }
          }
          const encoded = encodeSliceImageWithinBudget(sliceCanvas, encodeCanvas, imageFormat, options.jpegQuality || 0.85);
          const ref = `img://raster-${i}`;
          const underlayCandidates = [];
          for (const t of overlayTexts) {
            const docY = t.__docTop;
            if (docY < s.top - 0.5 || docY >= s.top + sliceH - 0.5) continue;
            if (t.x >= cssWidth - 0.5) continue;
            const copy = __spreadValues({}, t);
            delete copy.__docTop;
            const localY = Math.max(0, docY - s.top);
            const localH = Math.min(t.height, sliceH - localY);
            if (localH < 1) continue;
            copy.y = Math.round(localY * 1e3) / 1e3;
            copy.height = Math.round(localH * 1e3) / 1e3;
            copy.width = Math.max(1, Math.round(Math.min(t.width, cssWidth - t.x) * 1e3) / 1e3);
            underlayCandidates.push(copy);
          }
          const underlayBudget = applyRasterUnderlayBudget(
            underlayCandidates,
            Boolean(encoded.resource),
            laidOutElementTotal,
            laidOutTextCharTotal,
            Math.max(0, slicesPlan.length - 1 - i)
          );
          const underlay = underlayBudget.kept;
          const emitRaster = Boolean(encoded.resource) && underlayBudget.emitRaster;
          const pageHeadings = [];
          for (let hi = 0; hi < headings.length; hi++) {
            if (headingOwnerSlice[hi] !== i) continue;
            const h = headings[hi];
            if (pageHeadings.length >= 200) {
              pageCappedHere++;
              continue;
            }
            pageHeadings.push({ level: h.level, text: h.text, y: Math.round(Math.max(0, Math.min(sliceH, h.docY - s.top)) * 1e3) / 1e3 });
          }
          const candidatePage = { blocks: [{
            type: "layout",
            sourceWidth: cssWidth,
            sourceHeight: sliceH,
            elements: [
              ...underlay,
              ...emitRaster && encoded.resource ? [{ type: "image", ref, x: 0, y: 0, width: cssWidth, height: sliceH, role: "raster", fit: "fill", radius: 0 }] : []
            ],
            links: linkLayout.links[i] || [],
            destinations: linkLayout.destinations[i] || [],
            headings: pageHeadings,
            formFields
          }] };
          const pageJsonBytes = jsonEncoder.encode(JSON.stringify(candidatePage)).length;
          const resourceEntryJsonBytes = emitRaster && encoded.resource ? jsonEncoder.encode(JSON.stringify(ref)).length + 1 + jsonEncoder.encode(JSON.stringify(encoded.resource)).length : 0;
          const nextResourcesJsonBytes = emitRaster && encoded.resource ? resourcesJsonBytes + resourceEntryJsonBytes + (acceptedResourceCount > 0 ? 1 : 0) : resourcesJsonBytes;
          const nextPagesJsonBytes = pagesJsonBytes + pageJsonBytes + (pages.length > 0 ? 1 : 0);
          const overBase64Budget = emitRaster && encoded.resource !== null && acceptedResourceBase64Chars + encoded.resource.data.length > MAX_RASTER_TOTAL_RESOURCE_BASE64_CHARS;
          const overJsonBudget = NON_RESOURCE_JSON_RESERVE_BYTES + nextResourcesJsonBytes + nextPagesJsonBytes > MAX_RASTER_REQUEST_JSON_BYTES;
          if (overBase64Budget || overJsonBudget) {
            aggregateBudgetStopped = true;
            const omittedCount = Math.max(1, slicesPlan.slice(i).filter((item) => item.top < effectiveHeightCss - 0.01).length);
            budgetOmittedSlices += omittedCount;
            const omittedCoveragePct = (Math.min(1, lastEmittedEndCss / totalObservedDocHeight) * 100).toFixed(2);
            loss({
              code: "BUDGET_IMAGE_BYTES",
              count: omittedCount,
              bbox: null,
              mechanism: "M5",
              severity: "degraded",
              reason: `Cumulative raster request budget reached (${(acceptedResourceBase64Chars / (1024 * 1024)).toFixed(2)} MiB base64 used); omitted ${omittedCount} further slice raster(s) to keep serialized request under Bridge 50 MiB limit`
            });
            loss({
              code: "CONTENT_TRUNCATED",
              count: 1,
              bbox: null,
              mechanism: "M5",
              severity: "warn",
              reason: `Visual-complete capture stopped at ${Math.round(lastEmittedEndCss)}px of observed ${Math.round(totalObservedDocHeight)}px (coverage=${omittedCoveragePct}%, stopReason=budget, cumulative raster resource budget exhausted)`
            });
            warnings.push(`\u9875\u9762\u5DF2\u6309\u5305\u7EDC\u622A\u65AD\uFF1A\u8986\u76D6 ${omittedCoveragePct}%\uFF08CONTENT_TRUNCATED\uFF0C\u539F\u56E0 budget\uFF09\uFF1A\u7D2F\u8BA1\u6805\u683C\u8D44\u6E90\u8D85\u8FC7\u8BF7\u6C42\u4F53\u5B89\u5168\u9884\u7B97\uFF0C\u5DF2\u505C\u6B62\u63A5\u6536\u540E\u7EED ${omittedCount} \u4E2A\u5207\u7247\u5E76\u8BB0 BUDGET_IMAGE_BYTES \u8D26\u672C\uFF08attestation=PARTIAL\uFF09`);
            break;
          }
          if (isBlankUniform) blankUniformSlices++;
          cappedHeadingsForms += pageCappedHere;
          omittedUnderlayBudget += underlayBudget.omitted;
          laidOutElementTotal += underlay.length + (emitRaster ? 1 : 0);
          laidOutTextCharTotal += underlayBudget.textChars;
          if (emitRaster && encoded.resource) {
            resources[ref] = encoded.resource;
            acceptedResourceBase64Chars += encoded.resource.data.length;
            acceptedResourceCount++;
            resourcesJsonBytes = nextResourcesJsonBytes;
            if (encoded.reencodedForBudget) {
              loss({
                code: "LOSSY_ENCODING",
                count: 1,
                bbox: { x: 0, y: Math.round(s.top * 1e3) / 1e3, width: cssWidth, height: sliceH },
                mechanism: "M10",
                severity: "degraded",
                sliceIndex: i,
                reason: `Slice ${i} exceeded 5 MiB at original encoding; re-encoded${encoded.quality !== null ? ` at JPEG quality ${encoded.quality}` : " as PNG"} with bitmap pixel scale ${encoded.pixelRatio} (spatial downsampling/lossy compression; sourceWidth/sourceHeight and CSS box unchanged via fit=fill)`
              });
            }
          } else if (encoded.resource && !underlayBudget.emitRaster) {
            rasterElementBudgetOmitted++;
          } else if (encoded.failureReason === "encode-invalid") {
            budgetOmittedSlices++;
            loss({
              code: "LOSSY_ENCODING",
              count: 1,
              bbox: { x: 0, y: Math.round(s.top * 1e3) / 1e3, width: cssWidth, height: sliceH },
              mechanism: "M10",
              severity: "degraded",
              sliceIndex: i,
              reason: `Slice ${i} image encoding returned invalid or empty data URL (encode-invalid, e.g. data:, or non-image/zero-byte base64); raster image element and resource omitted because no decodable bitmap exists`
            });
            warnings.push(`\u5207\u7247 ${i} \u56FE\u50CF\u7F16\u7801\u8FD4\u56DE\u65E0\u6548\u6216\u7A7A data URL\uFF08encode-invalid\uFF09\uFF0C\u5DF2\u7701\u7565\u6805\u683C\u56FE\u5143\u7D20\u4E0E\u8D44\u6E90\u5E76\u8BB0 LOSSY_ENCODING \u8D26\u672C\uFF08attestation=PARTIAL\uFF09`);
          } else {
            budgetOmittedSlices++;
            loss({
              code: "BUDGET_IMAGE_BYTES",
              count: 1,
              bbox: { x: 0, y: Math.round(s.top * 1e3) / 1e3, width: cssWidth, height: sliceH },
              mechanism: "M5",
              severity: "degraded",
              sliceIndex: i,
              reason: `Slice ${i} raster bitmap still exceeds 5 MiB (Limits.IMAGE_BYTES) after JPEG quality reduction and bitmap downsampling; raster image element and resource omitted to avoid App 413 IMAGE_LIMIT_EXCEEDED`
            });
            warnings.push(`\u5207\u7247 ${i} \u964D\u8D28\u4E0E\u964D\u91C7\u6837\u540E\u4ECD\u8D85\u8FC7\u5355\u56FE 5 MiB \u4E0A\u9650\uFF0C\u5DF2\u7701\u7565\u6805\u683C\u56FE\u5143\u7D20\u4E0E\u8D44\u6E90\u5E76\u8BB0 BUDGET_IMAGE_BYTES \u8D26\u672C\uFF08attestation \u975E PASS\uFF09`);
          }
          if (s.forced && strategy !== "viewport-sequence") {
            const cutY = Math.max(0, Math.round(Math.min(s.top + sliceH, Math.max(0, effectiveHeightCss - 1)) * 1e3) / 1e3);
            loss({
              code: "FORCED_SPLIT",
              count: 1,
              bbox: { x: 0, y: cutY, width: cssWidth, height: 1 },
              mechanism: "M6",
              severity: "warn",
              sliceIndex: i,
              reason: `Forced raster slice cut at document y=${cutY}px (after ${Math.round(sliceH)}px slice) because no blank row existed before page-height limit`
            });
          }
          pages.push(candidatePage);
          pagesJsonBytes = nextPagesJsonBytes;
          lastEmittedEndCss = Math.max(lastEmittedEndCss, s.top + sliceH);
          (_g = options.onProgress) == null ? void 0 : _g.call(options, i + 1, slicesPlan.length, "pages");
        }
      } finally {
        sliceCanvas.width = 1;
        sliceCanvas.height = 1;
        encodeCanvas.width = 1;
        encodeCanvas.height = 1;
      }
      if (cappedHeadingsForms > 0) {
        loss({ code: "PAGE_BUDGET_REACHED", count: cappedHeadingsForms, bbox: null, mechanism: "M5", severity: "warn", reason: `${cappedHeadingsForms} raster overlay headings/form fields exceeded 200-per-page limit and were omitted` });
      }
      if (omittedUnderlayBudget > 0) {
        loss({
          code: "PAGE_BUDGET_REACHED",
          count: omittedUnderlayBudget,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `${omittedUnderlayBudget} raster underlay text items omitted to enforce layout budgets (4000 elements/page incl. raster image, 30000 total elements, 600000 UTF-16 text chars)`
        });
        warnings.push(`\u6805\u683C\u5E95\u5C42\u6587\u672C\u8D85\u51FA\u5143\u7D20/\u5B57\u7B26\u9884\u7B97\uFF0C\u5DF2\u7701\u7565 ${omittedUnderlayBudget} \u6761\u5E76\u8BB0 PAGE_BUDGET_REACHED\uFF08attestation \u975E PASS\uFF09`);
      }
      if (rasterElementBudgetOmitted > 0) {
        loss({
          code: "PAGE_BUDGET_REACHED",
          count: rasterElementBudgetOmitted,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `${rasterElementBudgetOmitted} raster image(s) omitted because global 30000 layout element budget is fully used by reserved raster slots`
        });
        warnings.push(`\u6805\u683C\u56FE\u5143\u7D20\u8D85\u51FA\u5168\u5C40 30000 \u5E03\u5C40\u5143\u7D20\u9884\u7B97\uFF0C\u5DF2\u7701\u7565 ${rasterElementBudgetOmitted} \u5F20\u6805\u683C\u5143\u7D20\u5E76\u8BB0 PAGE_BUDGET_REACHED\uFF08attestation \u975E PASS\uFF09`);
      }
      if (outOfBoundsFormFields > 0) {
        loss({
          code: "PAGE_BUDGET_REACHED",
          count: outOfBoundsFormFields,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `${outOfBoundsFormFields} raster form fields outside page horizontal bounds [0, ${cssWidth}) or vertical slice bounds omitted (empty horizontal or vertical intersection)`
        });
        warnings.push(`\u8D85\u51FA\u9875\u9762\u6C34\u5E73\u6216\u5782\u76F4\u8FB9\u754C\u7684\u8868\u5355\u5B57\u6BB5\u5DF2\u7701\u7565 ${outOfBoundsFormFields} \u9879\uFF08PAGE_BUDGET_REACHED\uFF09`);
      }
      if (rasterStaticFallbackFields > 0) {
        warnings.push(`#141 \u5B57\u6BB5\u672A\u5728\u67D0\u9875\u8F93\u51FA\u7684\u573A\u666F\u5DF2\u5C06 ${rasterStaticFallbackFields} \u5904\u539F\u503C\u4EE5\u9759\u6001\u6587\u5B57\u56DE\u586B\u8BE5\u9875\u6805\u683C\uFF0C\u907F\u514D\u63A7\u4EF6\u6587\u5B57\u51ED\u7A7A\u6D88\u5931`);
      }
      if (underlaySourceStats.charTruncatedLines > 0) {
        loss({
          code: "UNSUPPORTED_TEXT",
          count: underlaySourceStats.charTruncatedLines,
          bbox: { x: 0, y: 0, width: Math.max(1, cssWidth), height: 1 },
          mechanism: "M8",
          severity: "warn",
          category: "F6",
          reason: `${underlaySourceStats.charTruncatedLines} raster underlay text line(s) truncated to 2,000 characters (${underlaySourceStats.charTruncatedChars} UTF-16 code units omitted)`
        });
        warnings.push(`${underlaySourceStats.charTruncatedLines} \u6761\u6805\u683C\u5E95\u5C42\u6587\u672C\u8D85\u957F\u622A\u65AD\u81F3 2,000 \u5B57\u7B26\uFF08\u7701\u7565 ${underlaySourceStats.charTruncatedChars} \u7801\u5143\uFF0CUNSUPPORTED_TEXT\uFF09`);
      }
      if (underlaySourceStats.nodeBudgetOmitted > 0) {
        loss({
          code: "PAGE_BUDGET_REACHED",
          count: underlaySourceStats.nodeBudgetOmitted,
          bbox: null,
          mechanism: "M5",
          severity: "warn",
          reason: `${underlaySourceStats.nodeBudgetOmitted} non-empty raster underlay text nodes omitted after reaching the 20,000 text-node collection budget`
        });
        warnings.push(`\u6805\u683C\u5E95\u5C42\u6587\u672C\u8D85\u51FA 20,000 \u8282\u70B9\u91C7\u96C6\u9884\u7B97\uFF0C\u5DF2\u7701\u7565 ${underlaySourceStats.nodeBudgetOmitted} \u4E2A\u975E\u7A7A\u6587\u672C\u8282\u70B9\uFF08PAGE_BUDGET_REACHED\uFF09`);
      }
      if (underlaySourceStats.incompleteLayoutCount > 0) {
        loss({
          code: "UNSUPPORTED_TEXT",
          count: underlaySourceStats.incompleteLayoutCount,
          bbox: { x: 0, y: 0, width: Math.max(1, cssWidth), height: 1 },
          mechanism: "M8",
          severity: "warn",
          category: "F6",
          reason: `${underlaySourceStats.incompleteLayoutCount} raster underlay text node(s) had incomplete browser line layout; emitted text layer may be partial`
        });
        warnings.push(`${underlaySourceStats.incompleteLayoutCount} \u4E2A\u6805\u683C\u5E95\u5C42\u6587\u672C\u8282\u70B9\u884C\u5E03\u5C40\u4E0D\u5B8C\u6574\uFF08UNSUPPORTED_TEXT\uFF0Cattestation=PARTIAL\uFF09`);
      }
      if (!pages.length) throw new Error("EMPTY_PAGE");
      const retainedDestIds = /* @__PURE__ */ new Set();
      for (const pg of pages) {
        for (const blk of pg.blocks) {
          if (blk.type !== "layout") continue;
          const dests = Array.isArray(blk.destinations) ? blk.destinations : [];
          for (const d of dests) retainedDestIds.add(d.id);
        }
      }
      const droppedGotoBoxes = [];
      let droppedGotoCount = 0;
      for (const pg of pages) {
        for (const blk of pg.blocks) {
          if (blk.type !== "layout") continue;
          const links = Array.isArray(blk.links) ? blk.links : [];
          const keptLinks = [];
          for (const link of links) {
            if (link.action && link.action.type === "goto" && !retainedDestIds.has(link.action.destination)) {
              droppedGotoCount++;
              const frag = link.fragments && link.fragments[0];
              droppedGotoBoxes.push(frag && frag.width > 0 && frag.height > 0 ? { x: frag.x, y: frag.y, width: frag.width, height: frag.height } : { x: 0, y: 0, width: Math.max(1, Math.round(cssWidth)), height: 1 });
              continue;
            }
            keptLinks.push(link);
          }
          if (keptLinks.length !== links.length) blk.links = keptLinks;
        }
      }
      for (const box of droppedGotoBoxes.slice(0, 200)) {
        loss({
          code: "LINK_SKIPPED",
          count: 1,
          bbox: box,
          mechanism: "M12",
          severity: "warn",
          reason: "Internal goto target lies in a slice omitted by budget/page limit; dangling link removed to keep destination closure"
        });
      }
      if (droppedGotoCount > 200) {
        loss({
          code: "LINK_SKIPPED",
          count: droppedGotoCount - 200,
          bbox: droppedGotoBoxes[0],
          mechanism: "M12",
          severity: "warn",
          reason: `Summary entry: ${droppedGotoCount - 200} additional goto links removed because their destination slices were omitted by budget/page limit`
        });
      }
      const outputHeightCss = aggregateBudgetStopped ? Math.max(1, Math.min(effectiveHeightCss, lastEmittedEndCss)) : effectiveHeightCss;
      const coverageRatio = totalObservedDocHeight > 0 ? Math.min(1, outputHeightCss / totalObservedDocHeight) : 1;
      const envelope = buildDefaultEnvelope({
        strategy,
        interactionState,
        hCap,
        pCap,
        finalHeightPx: outputHeightCss,
        coverageRatio,
        stopReason: aggregateBudgetStopped ? "budget" : stopReason,
        frozen: true,
        snapshotId: fingerprintText(`${strategy}|${interactionState}|${hCap}|${pCap}|${outputHeightCss}|${cssWidth}|${document2.title}`)
      });
      const finalLosses = finalizeLosses(losses);
      const attestation = {
        status: budgetOmittedSlices > 0 || omittedUnderlayBudget > 0 || rasterElementBudgetOmitted > 0 || underlaySourceOmissions > 0 ? "PARTIAL" : "NOT_RUN",
        scope: "reference-raster",
        referenceRasterizer: "",
        dpi: 0,
        mad: null,
        deltaGt8Ratio: null,
        textBboxCrossings: 0,
        blankPages: blankUniformSlices,
        blankFallbacksAccepted: 0,
        notes: [
          "Capture-side contract only: pixel MAD and delta>8 require external render-back harness measurement.",
          `Fingerprint: ${computeContentFingerprint({ pages, resources, losses: finalLosses })}`
        ]
      };
      return {
        contract: {
          contract: "pdf-blitzkrieg/page-content",
          version: 4,
          meta: {
            title: document2.title.trim().slice(0, 300) || "Untitled",
            sourceUrl: ((_h = document2.location) == null ? void 0 : _h.href) || "",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            layout: "visual-complete",
            captureMode: "visual-complete",
            coverageClass: "U_ref",
            trustedSurface: provider.surfaceKind,
            envelope,
            risk: options.riskRecord || { riskFeatures: [], promptShown: false, selectedMode: "visual-complete", choiceSource: "explicit-menu", limitationsPresented: false, semanticLimitCodes: [] }
          },
          pages,
          resources,
          losses: finalLosses,
          attestation
        },
        images: [],
        warnings
      };
    } finally {
      for (let i = fixedRestores.length - 1; i >= 0; i--) {
        try {
          fixedRestores[i]();
        } catch (e) {
        }
      }
      for (let i = stickyRestores.length - 1; i >= 0; i--) {
        try {
          stickyRestores[i]();
        } catch (e) {
        }
      }
      for (let i = detailsRestores.length - 1; i >= 0; i--) {
        try {
          detailsRestores[i].el.open = detailsRestores[i].open;
        } catch (e) {
        }
      }
      view.scrollTo(origScrollX, origScrollY);
      if (freezeStyle.parentNode) freezeStyle.parentNode.removeChild(freezeStyle);
      if (uiHideStyle.parentNode) uiHideStyle.parentNode.removeChild(uiHideStyle);
    }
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
    } else if (typeof rawMargins === "string" && rawMargins) {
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
  var SCRIPT_VERSION = "0.4.0-rc.9";
  var MODE_PROMPT_OPT_OUT_KEY = "modePromptOptOut";
  var BUTTON_ID = "pdf-blitzkrieg-generate";
  var STYLE_ID = "pdf-blitzkrieg-style";
  var IMAGE_CONCURRENCY = 4;
  var FINAL_REQUEST_SAFE_BYTES = 48 * 1024 * 1024;
  var PAGE_BUDGET_MS = 18e4;
  var IMAGE_BUDGET_MS = 9e4;
  var TOTAL_BUDGET_MS = 8 * 6e4;
  var menusRegistered = false;
  function layoutMode() {
    const saved = readValue("layoutMode", "structured");
    return saved === "article" || saved === "visual-complete" ? saved : "structured";
  }
  function defaultPromptModeChoice(assessment, currentMode) {
    const globalPrompt = typeof prompt === "function" ? prompt.bind(globalThis) : null;
    const windowPrompt = typeof window !== "undefined" && typeof window.prompt === "function" ? window.prompt.bind(window) : null;
    const promptFn = globalPrompt || windowPrompt;
    if (!promptFn) throw new Error("MODE_PROMPT_REQUIRED");
    const defaultAnswer = currentMode === "article" ? "3" : currentMode === "visual-complete" ? "2" : "1";
    const message = `${assessment.promptText}

\u8BF7\u8F93\u5165 1 = \u8BED\u4E49\u6A21\u5F0F\uFF0C2 = \u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F\uFF0C3 = \u6B63\u6587\u91CD\u6392\uFF08\u70B9\u53D6\u6D88\u5219\u4E0D\u751F\u6210\uFF09\uFF1A`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const raw = promptFn(message, defaultAnswer);
      if (raw === void 0) throw new Error("MODE_PROMPT_REQUIRED");
      if (Object.is(raw, null)) return null;
      const value = String(raw).trim().toLowerCase();
      if (value === "1" || value === "semantic") return { mode: "semantic" };
      if (value === "2" || value === "visual-complete" || value === "visual") return { mode: "visual-complete" };
      if (value === "3" || value === "article") return { mode: "article" };
    }
    throw new Error("MODE_PROMPT_INVALID");
  }
  function defaultNotifyLimitations(assessment, doc) {
    var _a;
    const d = doc || (typeof document !== "undefined" ? document : null);
    const text = [
      "\u4F60\u5DF2\u9009\u62E9\u8BED\u4E49\u6A21\u5F0F\u3002\u672C\u9875\u547D\u4E2D\u4E86\u9700\u8981\u89C6\u89C9\u4FDD\u771F\u6216\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\u7684\u7279\u5F81\uFF0C\u8BED\u4E49\u6A21\u5F0F\u7684\u8986\u76D6\u8303\u56F4\u4E0E\u9650\u5236\u5982\u4E0B\uFF1A",
      ...assessment.features.map((f) => `- ${assessment.reasons[f] || f}`),
      "",
      "\u8BED\u4E49\u6A21\u5F0F\u53EA\u627F\u8BFA\u6587\u672C\u53EF\u641C\u3001\u94FE\u63A5\u53EF\u70B9\u3001\u6392\u7248\u51E0\u4F55\u4E0E losses \u8D26\u672C\uFF0C\u4E0D\u627F\u8BFA\u4E0E\u539F\u7F51\u9875\u50CF\u7D20\u4E00\u81F4\uFF1B",
      "\u4E0D\u53EF\u5F97\u533A\u57DF\u6807\u4E3A OPAQUE_* \u6216\u663E\u5F0F\u964D\u7EA7\u5E76\u9010\u6761\u5199\u5165 losses \u8D26\u672C\u3002"
    ].join("\n");
    let shown = false;
    try {
      if (typeof alert === "function") {
        alert(text);
        shown = true;
      }
    } catch (e) {
    }
    if (!shown && (d == null ? void 0 : d.defaultView)) {
      try {
        if (typeof d.defaultView.alert === "function") {
          d.defaultView.alert(text);
          shown = true;
        }
      } catch (e) {
      }
    }
    if (d && d.documentElement) {
      try {
        const prior = d.getElementById("pdf-blitzkrieg-limitations");
        if (prior && prior.parentNode) prior.parentNode.removeChild(prior);
        const panel = d.createElement("div");
        panel.id = "pdf-blitzkrieg-limitations";
        panel.setAttribute("role", "status");
        panel.setAttribute("data-blitzkrieg-limitations", "1");
        panel.style.cssText = "position:fixed;left:12px;bottom:64px;max-width:min(90vw,520px);max-height:35vh;overflow:auto;z-index:2147483646;background:#17243b;color:#fff;padding:12px 14px;border-radius:10px;font:13px/1.5 system-ui;white-space:pre-wrap";
        panel.textContent = text;
        d.documentElement.appendChild(panel);
        const timer = setTimeout(() => {
          try {
            panel.remove();
          } catch (e) {
          }
        }, 12e3);
        (_a = timer.unref) == null ? void 0 : _a.call(timer);
        shown = true;
      } catch (e) {
      }
    }
    return shown;
  }
  function modePromptOptOutEnabled() {
    return readValue(MODE_PROMPT_OPT_OUT_KEY, false) === true;
  }
  function limitationBannerMessage(assessment) {
    return [
      "\u4F60\u5DF2\u9009\u62E9\u8BED\u4E49\u6A21\u5F0F\uFF08\u542B\u5DF2\u8BB0\u4F4F\u7684\u9009\u62E9\uFF09\u3002\u672C\u9875\u547D\u4E2D\u9700\u8981\u89C6\u89C9\u4FDD\u771F\u6216\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\u7684\u7279\u5F81\uFF0C\u8BED\u4E49\u6A21\u5F0F\u7684\u9650\u5236\u5982\u4E0B\uFF1A",
      ...assessment.features.map((f) => `- ${assessment.reasons[f] || f}`),
      "\u8BED\u4E49\u6A21\u5F0F\u53EA\u627F\u8BFA\u6587\u672C\u53EF\u641C\u3001\u94FE\u63A5\u53EF\u70B9\u3001\u6392\u7248\u51E0\u4F55\u4E0E losses \u8D26\u672C\uFF0C\u4E0D\u627F\u8BFA\u4E0E\u539F\u7F51\u9875\u50CF\u7D20\u4E00\u81F4\uFF1B\u4E0D\u53EF\u5F97\u533A\u57DF\u5199\u5165 losses \u8D26\u672C\u3002"
    ].join("\n");
  }
  function presentLimitationsBanner(assessment, doc) {
    var _a;
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !d.documentElement) return false;
    try {
      const prior = d.getElementById("pdf-blitzkrieg-limitations");
      if (prior && prior.parentNode) prior.parentNode.removeChild(prior);
      const panel = d.createElement("div");
      panel.id = "pdf-blitzkrieg-limitations";
      panel.setAttribute("role", "status");
      panel.setAttribute("data-blitzkrieg-limitations", "1");
      panel.style.cssText = "position:fixed;left:12px;bottom:64px;max-width:min(90vw,520px);max-height:35vh;overflow:auto;z-index:2147483646;background:#17243b;color:#fff;padding:12px 14px;border-radius:10px;font:13px/1.5 system-ui;white-space:pre-wrap";
      panel.textContent = limitationBannerMessage(assessment);
      d.documentElement.appendChild(panel);
      const timer = setTimeout(() => {
        try {
          panel.remove();
        } catch (e) {
        }
      }, 12e3);
      (_a = timer.unref) == null ? void 0 : _a.call(timer);
      return true;
    } catch (e) {
      return false;
    }
  }
  function makeDialogNode(doc, tag, css, text) {
    const node = doc.createElement(tag);
    node.style.cssText = css;
    if (text !== void 0) node.textContent = text;
    return node;
  }
  function openModeChoiceModal(assessment, currentMode, doc) {
    if (!doc || !doc.documentElement || typeof doc.createElement !== "function") {
      throw new Error("MODE_PROMPT_REQUIRED");
    }
    return new Promise((resolve) => {
      let done = false;
      const overlay = makeDialogNode(
        doc,
        "div",
        "position:fixed;inset:0;z-index:2147483647;background:rgba(8,15,28,0.62);display:flex;align-items:center;justify-content:center;padding:16px"
      );
      overlay.id = "pdf-blitzkrieg-mode-dialog";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("data-pdf-blitzkrieg-own-ui", "1");
      const panel = makeDialogNode(
        doc,
        "div",
        "max-width:min(94vw,520px);max-height:86vh;overflow:auto;background:#0f172a;color:#eef4ff;border-radius:14px;padding:18px 18px 14px;font:14px/1.55 system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,0.45)"
      );
      const title = makeDialogNode(doc, "div", "font-size:18px;font-weight:700;margin-bottom:6px", "\u9009\u62E9 PDF \u751F\u6210\u6A21\u5F0F");
      const intro = makeDialogNode(
        doc,
        "div",
        "color:#cbd5e1;margin-bottom:10px",
        assessment.risky ? `\u672C\u9875\u68C0\u6D4B\u5230 ${assessment.features.length} \u7C7B\u9700\u89C6\u89C9\u4FDD\u771F\u7684\u5185\u5BB9\u7279\u5F81\uFF08${assessment.features.join("\u3001")}\uFF09\u3002\u8BF7\u9009\u62E9\u6A21\u5F0F\uFF1A` : "\u8BF7\u9009\u62E9\u672C\u6B21\u751F\u6210\u4F7F\u7528\u7684\u6A21\u5F0F\uFF1A"
      );
      panel.appendChild(title);
      panel.appendChild(intro);
      const initialValue = currentMode === "article" ? "article" : currentMode === "visual-complete" ? "visual-complete" : "semantic";
      const options = [
        { value: "semantic", title: "\u8BED\u4E49\u6A21\u5F0F\uFF08\u63A8\u8350\uFF0C\u7EAF\u6CB9\u7334\u53EF\u7528\uFF09", desc: "\u6587\u672C\u53EF\u9009\u53EF\u641C\u3001\u94FE\u63A5\u53EF\u70B9\u3001\u6709\u4E66\u7B7E\u4E0E\u90E8\u5206\u8868\u5355\u57DF\u3001\u4F53\u79EF\u5C0F\uFF1B\u4E0D\u627F\u8BFA\u50CF\u7D20\u4E00\u81F4\u3002" },
        { value: "visual-complete", title: "\u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F\uFF08\u9700\u53D7\u4FE1\u4EFB\u622A\u56FE\u9762\uFF09", desc: "\u50CF\u7D20\u539F\u6837+\u6587\u5B57\u5C42\uFF0C\u4F46\u9700\u8981\u6269\u5C55\u622A\u56FE\u6216 CDP \u8C03\u8BD5\u534F\u8BAE\u5165\u53E3\uFF1B\u7EAF\u6CB9\u7334\u4E0D\u53EF\u7528\u3002" },
        { value: "article", title: "\u6B63\u6587\u91CD\u6392\uFF08\u6587\u7AE0\u6A21\u5F0F\uFF09", desc: "\u91CD\u6392\u4E3A\u6807\u9898/\u6BB5\u843D/\u8868\u683C\uFF0C\u4E0D\u4FDD\u7559\u539F\u7F51\u9875\u5E03\u5C40\u3002" }
      ];
      const radioInputs = [];
      for (const opt of options) {
        const row = makeDialogNode(doc, "label", "display:flex;gap:10px;align-items:flex-start;padding:8px;border:1px solid #334155;border-radius:8px;margin-bottom:7px;cursor:pointer");
        const radio = doc.createElement("input");
        radio.type = "radio";
        radio.name = "pdfb-mode-choice-radio";
        radio.value = opt.value;
        radio.checked = opt.value === initialValue;
        radio.style.marginTop = "4px";
        radioInputs.push(radio);
        const textWrap = makeDialogNode(doc, "div", "");
        textWrap.appendChild(makeDialogNode(doc, "div", "font-weight:700", opt.title));
        textWrap.appendChild(makeDialogNode(doc, "div", "font-size:12px;color:#cbd5e1", opt.desc));
        row.appendChild(radio);
        row.appendChild(textWrap);
        panel.appendChild(row);
      }
      const limitBox = makeDialogNode(
        doc,
        "div",
        "background:#172554;color:#dbeafe;border-radius:8px;padding:8px 10px;font-size:12px;margin:6px 0 10px",
        `\u8BED\u4E49\u6A21\u5F0F\u9650\u5236\u8BF4\u660E\uFF08\u9009\u62E9\u8BED\u4E49\u6A21\u5F0F\u5373\u8868\u793A\u5DF2\u77E5\u6089\uFF09\uFF1A${assessment.features.length ? assessment.features.map((f) => assessment.reasons[f] || f).join("\uFF1B") + "\u3002" : ""}\u4E0D\u627F\u8BFA\u4E0E\u539F\u7F51\u9875\u50CF\u7D20\u4E00\u81F4\uFF0C\u590D\u6742\u5C40\u90E8\u6309 losses \u8D26\u672C\u663E\u5F0F\u964D\u7EA7\u8BB0\u5F55\u3002`
      );
      limitBox.id = "pdf-blitzkrieg-modal-limitations";
      panel.appendChild(limitBox);
      const optOutLabel = makeDialogNode(doc, "label", "display:flex;align-items:center;gap:8px;margin:8px 0 14px;cursor:pointer;font-weight:600");
      const checkbox = doc.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = "pdf-blitzkrieg-mode-optout";
      checkbox.setAttribute("data-role", "mode-opt-out");
      optOutLabel.appendChild(checkbox);
      optOutLabel.appendChild(makeDialogNode(doc, "span", "", "\u4E0B\u6B21\u4E0D\u518D\u5F39\u51FA\uFF08\u8BB0\u4F4F\u672C\u6B21\u9009\u62E9\u4F5C\u4E3A\u9ED8\u8BA4\u6A21\u5F0F\uFF09"));
      panel.appendChild(optOutLabel);
      const btnRow = makeDialogNode(doc, "div", "display:flex;justify-content:flex-end;gap:10px");
      const cancelBtn = makeDialogNode(doc, "button", "padding:8px 14px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;cursor:pointer", "\u53D6\u6D88");
      cancelBtn.type = "button";
      cancelBtn.setAttribute("data-role", "mode-cancel");
      const okBtn = makeDialogNode(doc, "button", "padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer", "\u786E\u5B9A");
      okBtn.type = "button";
      okBtn.setAttribute("data-role", "mode-confirm");
      btnRow.appendChild(cancelBtn);
      btnRow.appendChild(okBtn);
      panel.appendChild(btnRow);
      overlay.appendChild(panel);
      const finish = (value) => {
        if (done) return;
        done = true;
        try {
          doc.removeEventListener("keydown", onKey, true);
        } catch (e) {
        }
        try {
          overlay.remove();
        } catch (e) {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
        resolve(value);
      };
      const onKey = (ev) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          finish(null);
        }
      };
      cancelBtn.addEventListener("click", () => finish(null));
      okBtn.addEventListener("click", () => {
        const chosen = radioInputs.find((r) => r.checked);
        const mode = (chosen == null ? void 0 : chosen.value) === "article" || (chosen == null ? void 0 : chosen.value) === "visual-complete" ? chosen.value : "semantic";
        finish({ mode, optOut: checkbox.checked, limitationsPresented: mode === "semantic" });
      });
      doc.addEventListener("keydown", onKey, true);
      doc.documentElement.appendChild(overlay);
    });
  }
  async function defaultInteractiveModeChoice(assessment, currentMode) {
    if (typeof document !== "undefined" && document && document.documentElement) {
      return openModeChoiceModal(assessment, currentMode, document);
    }
    return defaultPromptModeChoice(assessment, currentMode);
  }
  function enforceFinalRequestBudget(extracted, maxBytes = FINAL_REQUEST_SAFE_BYTES) {
    const encoder = new TextEncoder();
    const byteLen = (value) => encoder.encode(JSON.stringify(value)).length;
    const bytesBefore = byteLen(extracted.contract);
    if (bytesBefore < maxBytes) {
      return { removedForms: 0, removedHeadings: 0, bytesBefore, bytesAfter: bytesBefore };
    }
    const formArrays = [];
    const headingArrays = [];
    for (let pi = extracted.contract.pages.length - 1; pi >= 0; pi--) {
      const blocks = extracted.contract.pages[pi].blocks;
      for (let bi = blocks.length - 1; bi >= 0; bi--) {
        const block = blocks[bi];
        if (block.type !== "layout") continue;
        if (Array.isArray(block.formFields)) formArrays.push(block.formFields);
        if (Array.isArray(block.headings)) headingArrays.push(block.headings);
      }
    }
    const prevLosses = (extracted.contract.losses || []).filter(
      (l) => !(l.code === "PAGE_BUDGET_REACHED" && typeof l.reason === "string" && l.reason.includes("Final request budget exceeded after loading images"))
    );
    const warnMarker = "\u6700\u7EC8\u8BF7\u6C42\u4F53\u9884\u7B97\uFF08\u542B\u5DF2\u52A0\u8F7D\u56FE\u7247\uFF09\u8D85\u51FA\u5B89\u5168\u9608\u503C";
    extracted.warnings = (extracted.warnings || []).filter((w) => !String(w).includes(warnMarker));
    let removedForms = 0;
    let removedHeadings = 0;
    for (let round = 0; round < 32; round++) {
      let est = byteLen(extracted.contract);
      const drainPool = (pool, isForm) => {
        for (const arr of pool) {
          while (arr.length > 0 && est >= maxBytes) {
            const item = arr[arr.length - 1];
            arr.pop();
            est -= byteLen(item) + (arr.length > 0 ? 1 : 0);
            if (isForm) removedForms++;
            else removedHeadings++;
          }
          if (est < maxBytes) break;
        }
      };
      drainPool(formArrays, true);
      est = byteLen(extracted.contract);
      if (est >= maxBytes) drainPool(headingArrays, false);
      if (removedForms > 0 || removedHeadings > 0) {
        const added = [];
        if (removedForms > 0) {
          added.push({
            code: "PAGE_BUDGET_REACHED",
            count: removedForms,
            bbox: null,
            mechanism: "M5",
            severity: "warn",
            reason: `Final request budget exceeded after loading images; omitted ${removedForms} form field(s) deterministically (last page backward) to keep POST body under ${maxBytes} bytes`
          });
        }
        if (removedHeadings > 0) {
          added.push({
            code: "PAGE_BUDGET_REACHED",
            count: removedHeadings,
            bbox: null,
            mechanism: "M5",
            severity: "warn",
            reason: `Final request budget exceeded after loading images; omitted ${removedHeadings} heading(s) deterministically (last page backward) to keep POST body under ${maxBytes} bytes`
          });
        }
        extracted.contract.losses = finalizeLosses([...prevLosses, ...added]);
      } else {
        extracted.contract.losses = finalizeLosses(prevLosses);
      }
      if (extracted.contract.attestation) extracted.contract.attestation.status = "PARTIAL";
      else extracted.contract.attestation = { status: "PARTIAL", scope: "contract-geometry", referenceRasterizer: "", dpi: 0, mad: null, deltaGt8Ratio: null };
      const bytesNow = byteLen(extracted.contract);
      if (bytesNow < maxBytes) {
        if (removedForms > 0 || removedHeadings > 0) {
          extracted.warnings.push(`\u6700\u7EC8\u8BF7\u6C42\u4F53\u9884\u7B97\uFF08\u542B\u5DF2\u52A0\u8F7D\u56FE\u7247\uFF09\u8D85\u51FA\u5B89\u5168\u9608\u503C\uFF0C\u5DF2\u4ECE\u540E\u5F80\u524D\u786E\u5B9A\u6027\u88C1\u526A\u8868\u5355\u5B57\u6BB5 ${removedForms} \u9879\u3001\u6807\u9898 ${removedHeadings} \u9879\uFF08PAGE_BUDGET_REACHED\uFF0Cattestation=PARTIAL\uFF0C\u6700\u7EC8 ${bytesNow} B\uFF09`);
        }
        return { removedForms, removedHeadings, bytesBefore, bytesAfter: bytesNow };
      }
      const allEmpty = formArrays.every((a) => a.length === 0) && headingArrays.every((a) => a.length === 0);
      if (allEmpty || round === 31) {
        throw new Error("REQUEST_BUDGET_EXCEEDED");
      }
    }
    throw new Error("REQUEST_BUDGET_EXCEEDED");
  }
  function pushContractLoss(extracted, entry) {
    extracted.contract.losses = finalizeLosses([...extracted.contract.losses || [], entry]);
    if (extracted.contract.attestation) {
      if (extracted.contract.attestation.scope !== "reference-raster") extracted.contract.attestation.status = "PARTIAL";
    } else {
      extracted.contract.attestation = { status: "PARTIAL", scope: "contract-geometry", referenceRasterizer: "", dpi: 0, mad: null, deltaGt8Ratio: null };
    }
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
  function jobIdentifier(job) {
    var _a;
    if (!job) return null;
    const id = (_a = job.id) != null ? _a : job.jobId;
    return typeof id === "string" && id ? id : null;
  }
  function throwForTerminalJob(job) {
    if (!job || typeof job.state !== "string") return;
    if (job.state === "CANCELLED") {
      const error = new Error("CANCELLED");
      error.terminalJob = true;
      throw error;
    }
    if (job.state === "FAILED") {
      const reason = typeof job.error === "string" && job.error.trim() ? job.error : "GENERATION_FAILED";
      const error = new Error(reason);
      error.terminalJob = true;
      throw error;
    }
  }
  function openBridgeApp(userGesture = false) {
    var _a, _b;
    if (typeof document === "undefined") return;
    const uri = `pdfblitzkrieg://connect?token=${encodeURIComponent(token())}`;
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    frame.src = uri;
    document.documentElement.append(frame);
    const frameTimer = setTimeout(() => frame.remove(), 4e3);
    (_a = frameTimer.unref) == null ? void 0 : _a.call(frameTimer);
    if (userGesture) {
      const anchor = document.createElement("a");
      anchor.href = uri;
      anchor.textContent = "\u70B9\u51FB\u6253\u5F00 PDF Blitzkrieg App \u5B8C\u6210\u914D\u5BF9";
      anchor.style.cssText = "position:fixed;top:12px;left:12px;z-index:2147483647;background:#17243b;color:#fff;padding:10px 14px;border-radius:8px;font:14px system-ui";
      document.documentElement.append(anchor);
      try {
        anchor.click();
      } catch (e) {
      }
      const anchorTimer = setTimeout(() => anchor.remove(), 15e3);
      (_b = anchorTimer.unref) == null ? void 0 : _b.call(anchorTimer);
    }
  }
  function install() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.top !== window.self) return;
    if (!menusRegistered && typeof GM_registerMenuCommand === "function") {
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
      GM_registerMenuCommand("\u6253\u5F00\u672C\u5730 App \u914D\u5BF9", () => {
        try {
          openBridgeApp(true);
        } catch (e) {
        }
        alert("\u5DF2\u5C1D\u8BD5\u62C9\u8D77 PDF Blitzkrieg App\u3002\u82E5\u672A\u81EA\u52A8\u6253\u5F00\uFF0C\u8BF7\u624B\u52A8\u6253\u5F00 App \u590D\u5236\u4EE4\u724C\uFF0C\u6216\u4F7F\u7528\u83DC\u5355\u300C\u8BBE\u7F6E\u672C\u5730\u6865\u4EE4\u724C\u300D\u7C98\u8D34\u3002");
      });
      GM_registerMenuCommand("\u8BED\u4E49\u6A21\u5F0F\uFF08\u6587\u672C\u53EF\u9009/\u94FE\u63A5\u53EF\u70B9\uFF0C\u9ED8\u8BA4\uFF09", () => {
        writeValue("layoutMode", "structured");
        alert("\u5DF2\u9009\u62E9\u8BED\u4E49\u6A21\u5F0F\uFF1A\u6587\u672C\u53EF\u9009\u53EF\u641C\u3001\u94FE\u63A5\u53EF\u70B9\u3001\u6807\u9898\u751F\u6210\u4E66\u7B7E\u3001\u652F\u6301\u6587\u672C/\u590D\u9009/\u4E0B\u62C9\u8868\u5355\u57DF\uFF1B\u4E0D\u627F\u8BFA\u50CF\u7D20\u4E00\u81F4\u3002\u547D\u4E2D\u98CE\u9669\u7279\u5F81\u65F6\u4ECD\u4F1A\u5148\u63D0\u793A\u9650\u5236\u5E76\u7531\u4F60\u786E\u8BA4\u3002");
      });
      GM_registerMenuCommand("\u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F\uFF08\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\uFF09", () => {
        writeValue("layoutMode", "visual-complete");
        alert("\u5DF2\u9009\u62E9\u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F\uFF1A\u901A\u8FC7\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\u4FDD\u7559\u5408\u6210\u50CF\u7D20\u5E76\u53E0\u52A0\u53EF\u641C\u7D22\u6587\u5B57\u5C42\u3002\u9700\u8981\u6269\u5C55\u622A\u56FE\u6216\u8C03\u8BD5\u534F\u8BAE\u7B49\u53D7\u4FE1\u4EFB\u5165\u53E3\uFF1B\u7EAF\u6CB9\u7334\u9875\u9762\u6CA1\u6709\u53D7\u4FE1\u4EFB\u9762\u65F6\u4F1A\u660E\u786E\u63D0\u793A\u4E0D\u53EF\u7528\uFF0C\u4E0D\u4F1A\u7528 SVG \u514B\u9686\u5192\u5145\u3002");
      });
      GM_registerMenuCommand("\u6B63\u6587\u91CD\u6392\uFF08\u6587\u7AE0\u6A21\u5F0F\uFF09", () => {
        writeValue("layoutMode", "article");
        alert("\u5DF2\u9009\u62E9\u6B63\u6587\u91CD\u6392\uFF1A\u9002\u5408\u6587\u7AE0\u9605\u8BFB\uFF0C\u91CD\u6392\u4E3A\u6807\u9898/\u6BB5\u843D/\u8868\u683C\uFF0C\u4E0D\u4FDD\u7559\u7F51\u9875\u539F\u7248\u5E03\u5C40\u3002\u82E5\u5DF2\u5F00\u542F\u201C\u4E0B\u6B21\u4E0D\u518D\u5F39\u51FA\u201D\uFF0C\u540E\u7EED\u5C06\u76F4\u63A5\u4F7F\u7528\u6B64\u6A21\u5F0F\u3002");
      });
      GM_registerMenuCommand("\u6A21\u5F0F\u95EE\u5377\uFF1A\u5F00\u5173\u201C\u4E0B\u6B21\u4E0D\u518D\u5F39\u51FA\u201D\uFF08\u70B9\u51FB\u5207\u6362\uFF09", () => {
        const next = !modePromptOptOutEnabled();
        writeValue(MODE_PROMPT_OPT_OUT_KEY, next);
        const modeLabel = layoutMode() === "article" ? "\u6B63\u6587\u91CD\u6392" : layoutMode() === "visual-complete" ? "\u89C6\u89C9\u5B8C\u5907\u6A21\u5F0F" : "\u8BED\u4E49\u6A21\u5F0F";
        alert(next ? `\u5DF2\u5F00\u542F\u201C\u4E0B\u6B21\u4E0D\u518D\u5F39\u51FA\u201D\uFF1A\u540E\u7EED\u751F\u6210\u4E0D\u518D\u5F39\u51FA\u6A21\u5F0F\u95EE\u5377\uFF0C\u76F4\u63A5\u4F7F\u7528\u5F53\u524D\u9ED8\u8BA4\u6A21\u5F0F\u300C${modeLabel}\u300D\uFF08\u9009\u8BED\u4E49\u6A21\u5F0F\u9047\u98CE\u9669\u9875\u4EC5\u5728\u9875\u9762\u89D2\u843D\u663E\u793A\u975E\u963B\u585E\u9650\u5236\u63D0\u793A\uFF0C\u4E0D\u5F39\u7A97\uFF09\u3002\u5982\u9700\u6062\u590D\u95EE\u5377\uFF0C\u518D\u6B21\u70B9\u51FB\u672C\u83DC\u5355\u5373\u53EF\u3002` : "\u5DF2\u6062\u590D\u6BCF\u6B21\u751F\u6210\u5F39\u51FA\u6A21\u5F0F\u9009\u62E9\u95EE\u5377\uFF08\u5F39\u7A97\u5185\u53EF\u91CD\u65B0\u52FE\u9009\u201C\u4E0B\u6B21\u4E0D\u518D\u5F39\u51FA\u201D\uFF09\u3002");
      });
      GM_registerMenuCommand("\u5305\u7EDC\u7B56\u7565\uFF08document \u9ED8\u8BA4\uFF0Fviewport-sequence\uFF09", () => {
        const ans = prompt("\u9009\u62E9\u5305\u7EDC\u7B56\u7565\uFF1A\n1 = document\uFF08\u9ED8\u8BA4\u7A33\u5065\uFF1A\u6EDA\u52A8\u61D2\u52A0\u8F7D\u56DE\u9876\u3001fixed \u53EA\u7559\u4E00\u4EFD\u3001H_cap=20000px \u6216 200 \u9875\uFF09\n2 = viewport-sequence\uFF08\u9010\u5C4F\u89C6\u53E3\u7B56\u7565\uFF0C\u56FA\u5B9A\u5C42\u6309\u5C4F\u5448\u73B0\uFF09", readValue("envelopeStrategy", "document") === "viewport-sequence" ? "2" : "1");
        if (ans === null) return;
        const v = ans.trim().toLowerCase();
        if (v === "1" || v === "document") {
          writeValue("envelopeStrategy", "document");
          alert("\u5DF2\u9009\u62E9 document \u7A33\u5065\u5305\u7EDC");
        } else if (v === "2" || v === "viewport-sequence") {
          writeValue("envelopeStrategy", "viewport-sequence");
          alert("\u5DF2\u9009\u62E9 viewport-sequence \u9010\u5C4F\u5305\u7EDC\uFF08\u7B56\u7565\u5DEE\u5F02\u4F1A\u5199\u5165\u5305\u7EDC\u5B57\u6BB5\u4E0E\u8D26\u672C\uFF09");
        } else alert("\u8F93\u5165\u65E0\u6548\uFF0C\u672A\u4FEE\u6539\u5305\u7EDC\u7B56\u7565");
      });
      GM_registerMenuCommand("\u53EF\u89C1\u6001\u7B56\u7565\uFF08visible \u81EA\u7136\u53EF\u89C1\uFF0Fexpand-all \u5C55\u5F00\u9759\u6001\u6298\u53E0\uFF09", () => {
        const ans = prompt("\u9009\u62E9\u53EF\u89C1\u6001\u7B56\u7565\uFF08Q4\uFF09\uFF1A\n1 = visible\uFF08\u9ED8\u8BA4\u4FDD\u5B58\u5F53\u524D\u81EA\u7136\u53EF\u89C1\u6001\uFF0C\u4E0D\u6A21\u62DF hover/focus/\u70B9\u51FB\uFF09\n2 = expand-all\uFF08\u9759\u6001\u5C55\u5F00 <details> \u7B49\u6298\u53E0\u5757\u5E76\u8BB0\u5305\u7EDC\u8D26\u672C\uFF1BJS \u9A71\u52A8\u7684 Tab/\u6298\u53E0\u4E0D\u6267\u884C\uFF09", readValue("interactionState", "visible") === "expand-all" ? "2" : "1");
        if (ans === null) return;
        const v = ans.trim().toLowerCase();
        if (v === "1" || v === "visible") {
          writeValue("interactionState", "visible");
          alert("\u5DF2\u9009\u62E9\u5F53\u524D\u81EA\u7136\u53EF\u89C1\u6001\uFF08\u9ED8\u8BA4\u7A33\u5065\uFF09");
        } else if (v === "2" || v === "expand-all") {
          writeValue("interactionState", "expand-all");
          alert("\u5DF2\u9009\u62E9\u5C55\u5F00\u5168\u90E8\u9759\u6001\u6298\u53E0\u5165\u53E3\uFF08\u4EC5\u9650\u9759\u6001\u89C4\u5219\uFF0C\u4E0D\u6267\u884C\u7F51\u9875\u811A\u672C\u4EA4\u4E92\uFF09");
        } else alert("\u8F93\u5165\u65E0\u6548\uFF0C\u672A\u4FEE\u6539\u53EF\u89C1\u6001\u7B56\u7565");
      });
      GM_registerMenuCommand("\u5E7F\u8272\u57DF\uFF0FICC \u8272\u5F69\u7B56\u7565\u8BF4\u660E", () => {
        alert("\u9ED8\u8BA4\u8272\u5F69\u7B56\u7565\uFF08Q7\uFF09\uFF1A\u7EDF\u4E00\u6309 sRGB \u8F93\u51FA\uFF08\u63A2\u9488 6/6 \u53E3\u5F84\uFF09\uFF0C\u68C0\u6D4B\u5230 display-p3/rec2020 \u65F6\u63D0\u793A\u5E76\u5728 losses \u4E2D\u843D L2 \u5BBD\u8272\u57DF\u8D26\u672C\uFF08WIDE_GAMUT_L2\uFF09\u3002\n\n\u5E7F\u8272\u57DF/ICC \u6355\u83B7\u5165\u53E3\u5F53\u524D\u672A\u5F00\u653E\uFF1A\u6309 Q7 \u62CD\u677F\uFF0C\u5FC5\u987B\u7B49\u76EE\u6807\u771F\u673A\u4E0E\u76EE\u6807\u9605\u8BFB\u5668\u9A8C\u8BC1\u901A\u8FC7\uFF08\u5F53\u524D\u8BBE\u5907\u77E9\u9635\u4E3A NOT_RUN\uFF09\u540E\u624D\u5F00\u653E\uFF0C\u672C\u83DC\u5355\u4E0D\u4F1A\u9759\u9ED8\u542F\u7528\u672A\u7ECF\u8BC1\u5B9E\u7684\u80FD\u529B\u3002");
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
      menusRegistered = true;
    }
    if (document.getElementById(BUTTON_ID)) return;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `#${BUTTON_ID}{position:fixed;right:18px;bottom:18px;z-index:2147483647;border:0;border-radius:12px;padding:13px 18px;background:#17243b;color:#fff;font:600 14px system-ui;box-shadow:0 8px 28px #0004;cursor:pointer;max-width:min(86vw,430px)}#${BUTTON_ID}:disabled{opacity:.8;cursor:wait}`;
      document.documentElement.append(style);
    }
    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.textContent = `\u751F\u6210 PDF \xB7 v${SCRIPT_VERSION}`;
    document.documentElement.append(button);
    const workflow = new Workflow(button);
    button.addEventListener("click", () => {
      if (workflow.running) void workflow.cancel();
      else void workflow.run();
    });
  }
  var Workflow = class {
    constructor(button, deps = {}) {
      this.button = button;
      this.running = false;
      this.cancelRequested = false;
      this.timeoutRequested = false;
      this.submissionInFlight = false;
      this.jobId = null;
      this.port = null;
      this.authToken = "";
      this.postAttempted = false;
      this.cancelController = null;
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r;
      this.transport = {
        findBridge: (_b = (_a = deps.transport) == null ? void 0 : _a.findBridge) != null ? _b : findBridge,
        jsonRequest: (_d = (_c = deps.transport) == null ? void 0 : _c.jsonRequest) != null ? _d : jsonRequest
      };
      this.sleep = (_e = deps.sleep) != null ? _e : sleep2;
      this.now = (_f = deps.now) != null ? _f : (() => Date.now());
      this.imageResourceFn = (_g = deps.imageResource) != null ? _g : imageResource;
      this.normalizeImageFn = (_h = deps.normalizeImageResource) != null ? _h : normalizeImageResource;
      this.extractDocumentFn = (_i = deps.extractDocument) != null ? _i : extractDocument;
      this.captureStructuredFn = (_j = deps.captureStructuredDocument) != null ? _j : captureStructuredDocument;
      this.captureVisualFn = (_k = deps.captureVisualDocument) != null ? _k : captureVisualDocument;
      this.preparePageFn = (_l = deps.preparePage) != null ? _l : preparePage;
      this.openAppFn = (_m = deps.openBridgeApp) != null ? _m : (() => openBridgeApp(false));
      this.detectRisksFn = (_n = deps.detectRisks) != null ? _n : detectCaptureRisks;
      this.chooseModeFn = deps.chooseMode;
      this.notifyLimitationsFn = (_o = deps.notifyLimitations) != null ? _o : ((a) => defaultNotifyLimitations(a, document));
      this.presentLimitationsBannerFn = (_p = deps.presentLimitationsBanner) != null ? _p : ((a) => presentLimitationsBanner(a, document));
      this.captureTrustedRasterFn = (_q = deps.captureTrustedRaster) != null ? _q : captureVisualCompleteDocument;
      this.trustedRasterProvider = deps.trustedRasterProvider;
      this.rasterImageFormat = (_r = deps.rasterImageFormat) != null ? _r : "png";
      this.allowArticleFallbackOnError = deps.allowArticleFallbackOnError === true;
      this.benchmarkExplicitChoice = deps.benchmarkExplicitChoice === true;
      this.explicitModeChoice = deps.explicitModeChoice;
    }
    status(text) {
      this.button.textContent = text;
    }
    checkpoint() {
      var _a;
      if (this.cancelRequested || ((_a = this.cancelController) == null ? void 0 : _a.signal.aborted)) throw new Error("CANCELLED");
    }
    request(port, method, path, body, timeout = 15e3) {
      const extra = {};
      if (this.cancelController) extra.signal = this.cancelController.signal;
      return this.transport.jsonRequest(port, method, path, this.authToken, body, timeout, extra);
    }
    async connect() {
      this.authToken = token();
      let sawHealthy401 = false;
      let port = await this.transport.findBridge();
      this.checkpoint();
      if (port !== null) {
        const auth = await this.request(port, "GET", "/v1/jobs", void 0, 8e3).catch((error) => {
          if (error instanceof Error && error.message === "CANCELLED") throw error;
          return null;
        });
        this.checkpoint();
        if ((auth == null ? void 0 : auth.status) === 200) {
          this.port = port;
          return;
        }
        if ((auth == null ? void 0 : auth.status) === 401) {
          sawHealthy401 = true;
          this.authToken = token();
          const retry = await this.request(port, "GET", "/v1/jobs", void 0, 8e3).catch((error) => {
            if (error instanceof Error && error.message === "CANCELLED") throw error;
            return null;
          });
          this.checkpoint();
          if ((retry == null ? void 0 : retry.status) === 200) {
            this.port = port;
            return;
          }
        }
      }
      this.status("\u6B63\u5728\u542F\u52A8 PDF Blitzkrieg\u2026");
      try {
        this.openAppFn();
      } catch (e) {
      }
      const deadline = this.now() + 15e3;
      while (this.now() < deadline) {
        this.checkpoint();
        const remainingBeforeSleep = deadline - this.now();
        if (remainingBeforeSleep < 500) break;
        await this.sleep(Math.min(900, Math.max(0, remainingBeforeSleep - 500)));
        this.checkpoint();
        port = await this.transport.findBridge();
        this.checkpoint();
        if (port === null) continue;
        const remaining = deadline - this.now();
        if (remaining < 500) break;
        const auth = await this.request(port, "GET", "/v1/jobs", void 0, Math.max(500, Math.min(5e3, remaining))).catch((error) => {
          if (error instanceof Error && error.message === "CANCELLED") throw error;
          return null;
        });
        this.checkpoint();
        if ((auth == null ? void 0 : auth.status) === 200) {
          this.port = port;
          return;
        }
        if ((auth == null ? void 0 : auth.status) === 401) {
          sawHealthy401 = true;
          continue;
        }
      }
      throw new Error(sawHealthy401 ? "TOKEN_MISMATCH" : "NO_BRIDGE");
    }
    async loadContract() {
      var _a;
      this.status("\u7B49\u5F85\u9875\u9762\u4E0E\u56FE\u7247\u5C31\u7EEA\u2026");
      let timer;
      let pageTimedOut = false;
      const shouldCancel = () => {
        var _a2;
        return this.cancelRequested || pageTimedOut || Boolean((_a2 = this.cancelController) == null ? void 0 : _a2.signal.aborted);
      };
      const cancelSignal = (_a = this.cancelController) == null ? void 0 : _a.signal;
      try {
        return await Promise.race([
          (async () => {
            var _a2;
            const preparation = await this.preparePageFn(document, { shouldCancel });
            this.checkpoint();
            const pendingPlaceholders = preparation && typeof preparation.pendingPlaceholders === "number" ? preparation.pendingPlaceholders : 0;
            const preparationWarnings = [];
            if (pendingPlaceholders > 0) {
              const sample = preparation && preparation.placeholderSample ? `\uFF08\u793A\u4F8B\uFF1A${preparation.placeholderSample}\uFF09` : "";
              preparationWarnings.push(`\u68C0\u6D4B\u5230 ${pendingPlaceholders} \u5904\u672A\u6C34\u5408\u5360\u4F4D\u7B26${sample}\uFF0C\u7AD9\u70B9\u811A\u672C\u53EF\u80FD\u672A\u52A0\u8F7D\u5B8C\u6210\uFF0C\u5EFA\u8BAE\u5237\u65B0\u7F51\u9875\u540E\u91CD\u65B0\u751F\u6210`);
            }
            const print = printOptionsFromStorage(readValue);
            const geometry = computeContentGeometry(print);
            const ratio = geometry.contentRatio;
            const envelopeStrategy = readValue("envelopeStrategy", "document") === "viewport-sequence" ? "viewport-sequence" : "document";
            const interactionState = readValue("interactionState", "visible") === "expand-all" ? "expand-all" : "visible";
            let activeRiskRecord = {
              riskFeatures: [],
              promptShown: false,
              selectedMode: "semantic",
              choiceSource: "default-no-risk",
              limitationsPresented: false,
              semanticLimitCodes: []
            };
            const attachPrint = (extracted) => {
              var _a3;
              extracted.contract.version = 4;
              extracted.contract.meta.print = {
                paper: print.paper,
                orientation: print.orientation,
                margins: __spreadValues({}, print.margins),
                pageRange: print.pageRange
              };
              extracted.contract.meta.scriptVersion = SCRIPT_VERSION;
              extracted.contract.meta.sourceUrl = safeSourceUrl(extracted.contract.meta.sourceUrl || ((_a3 = document.location) == null ? void 0 : _a3.href) || "");
              extracted.contract.meta.risk = activeRiskRecord;
              extracted.contract.meta.envelope = buildDefaultEnvelope(extracted.contract.meta.envelope || {});
              if (preparationWarnings.length) extracted.warnings.push(...preparationWarnings);
              return extracted;
            };
            const assessment = this.detectRisksFn(document);
            let chosenMode;
            let promptShown = false;
            let choiceSource = "default-no-risk";
            let decisionLimitations = false;
            const explicit = this.explicitModeChoice;
            if (explicit) {
              const resolved = typeof explicit === "function" ? explicit() : explicit;
              if (!resolved) throw new Error("CANCELLED");
              chosenMode = resolved.mode;
              decisionLimitations = Boolean(resolved.limitationsPresented);
              promptShown = true;
              choiceSource = "benchmark-explicit";
            } else if (modePromptOptOutEnabled()) {
              const current = layoutMode();
              chosenMode = current === "article" ? "article" : current === "visual-complete" ? "visual-complete" : "semantic";
              promptShown = false;
              choiceSource = "saved-preference";
            } else if (assessment.risky) {
              const decision = this.chooseModeFn ? await this.chooseModeFn(assessment, layoutMode()) : await defaultInteractiveModeChoice(assessment, layoutMode());
              if (!decision) throw new Error("CANCELLED");
              chosenMode = decision.mode;
              decisionLimitations = Boolean(decision.limitationsPresented);
              promptShown = true;
              choiceSource = this.benchmarkExplicitChoice ? "benchmark-explicit" : "user";
              if (decision.optOut === true) {
                writeValue("layoutMode", chosenMode === "article" ? "article" : chosenMode === "visual-complete" ? "visual-complete" : "structured");
                writeValue(MODE_PROMPT_OPT_OUT_KEY, true);
              }
            } else {
              const current = layoutMode();
              chosenMode = current === "article" ? "article" : current === "visual-complete" ? "visual-complete" : "semantic";
              choiceSource = current === "structured" ? "default-no-risk" : "explicit-menu";
            }
            let limitationsPresented = false;
            if (assessment.risky && chosenMode === "semantic") {
              limitationsPresented = choiceSource === "saved-preference" ? this.presentLimitationsBannerFn(assessment) : decisionLimitations || this.notifyLimitationsFn(assessment);
              if (!limitationsPresented) throw new Error("MODE_LIMITATIONS_NOT_SHOWN");
            }
            activeRiskRecord = buildModeRiskRecord(assessment, chosenMode, promptShown, choiceSource, limitationsPresented);
            if (chosenMode === "article") {
              this.status("\u6B63\u5728\u91CD\u6392\u6B63\u6587\u2026");
              const openedDetails = [];
              if (interactionState === "expand-all") {
                for (const item of Array.from(document.querySelectorAll("details:not([open])")).slice(0, 500)) {
                  const d = item;
                  try {
                    d.open = true;
                    openedDetails.push(d);
                  } catch (e) {
                  }
                }
              }
              try {
                const extracted = this.extractDocumentFn(
                  document,
                  ((_a2 = document.location) == null ? void 0 : _a2.href) || "",
                  interactionState === "expand-all" ? { interactionState: "expand-all" } : void 0
                );
                if (!extracted.contract.pages.some((page) => page.blocks.length > 0)) throw new Error("EMPTY_PAGE");
                if (interactionState === "expand-all") {
                  pushContractLoss(extracted, {
                    code: "INTERACTION_LIMIT_DOC",
                    count: Math.max(1, openedDetails.length),
                    bbox: null,
                    mechanism: "M2",
                    severity: "info",
                    reason: `Article expand-all opened ${openedDetails.length} closed <details> before reflow extraction and restored DOM afterwards; JS-driven tabs/accordions are not simulated`
                  });
                }
                return attachPrint(extracted);
              } finally {
                for (const d of openedDetails) {
                  try {
                    d.open = false;
                  } catch (e) {
                  }
                }
              }
            }
            if (chosenMode === "visual-complete") {
              this.status("\u6B63\u5728\u901A\u8FC7\u53D7\u4FE1\u4EFB\u6805\u683C\u9762\u6355\u83B7\u89C6\u89C9\u5B8C\u5907\u9875\u9762\u2026");
              const visual = await this.captureTrustedRasterFn(document, __spreadValues({
                shouldCancel,
                signal: cancelSignal,
                onProgress: (completed, total, phase) => {
                  if (!this.running || total <= 0) return;
                  this.status(phase === "resources" ? `\u53D7\u4FE1\u4EFB\u6805\u683C\u8D44\u6E90 ${completed}/${total}\u2026` : `\u53D7\u4FE1\u4EFB\u6805\u683C\u5207\u7247 ${completed}/${total}\u2026`);
                },
                contentRatio: ratio,
                contentWidth: geometry.contentWidth,
                contentHeightPt: geometry.contentHeight,
                envelopeStrategy,
                interactionState,
                imageFormat: this.rasterImageFormat,
                riskRecord: activeRiskRecord
              }, this.trustedRasterProvider ? { trustedRasterProvider: this.trustedRasterProvider } : {}));
              if (!visual.contract.pages.length) throw new Error("EMPTY_PAGE");
              return attachPrint(visual);
            }
            this.status(assessment.risky ? "\u6B63\u5728\u6309\u4F60\u9009\u62E9\u7684\u8BED\u4E49\u6A21\u5F0F\u63D0\u53D6\uFF08\u9650\u5236\u5DF2\u5C55\u793A\u5E76\u8BB0\u5E10\uFF09\u2026" : "\u6B63\u5728\u63D0\u53D6\u72EC\u7ACB\u7F51\u9875\u5143\u7D20\u2026");
            try {
              const structured = await this.captureStructuredFn(document, {
                shouldCancel,
                signal: cancelSignal,
                onProgress: (completed, total) => {
                  if (this.running && total > 0) this.status(`\u5904\u7406\u72EC\u7ACB\u56FE\u6807\u4E0E\u5C40\u90E8\u5185\u5BB9 ${completed}/${total}\u2026`);
                },
                contentRatio: ratio,
                envelopeStrategy,
                interactionState,
                riskRecord: activeRiskRecord
              });
              if (!structured.contract.pages.length) throw new Error("EMPTY_PAGE");
              if (assessment.risky) {
                pushContractLoss(structured, {
                  code: "MODE_SEMANTIC_LIMIT",
                  count: 1,
                  bbox: null,
                  mechanism: "M1",
                  severity: "warn",
                  category: "F1",
                  reason: choiceSource === "saved-preference" ? `User selected semantic mode via saved preference ("next time do not ask"); non-modal limitations banner presented for: ${assessment.features.join(", ")}` : `User explicitly chose semantic mode after semantic-mode limitations were presented for: ${assessment.features.join(", ")}`
                });
              }
              return attachPrint(structured);
            } catch (error) {
              const code = error instanceof Error ? error.message : "STRUCTURED_RENDER_FAILED";
              if (code === "CANCELLED" || code === "PAGE_TIMEOUT" || code === "TIMEOUT") throw error;
              if (!this.allowArticleFallbackOnError) throw error;
              this.status("\u5143\u7D20\u63D0\u53D6\u5931\u8D25\uFF0C\u6309\u663E\u5F0F\u914D\u7F6E\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\u2026");
              const fallback = this.extractDocumentFn(document);
              fallback.warnings.unshift(`\u5143\u7D20\u4FDD\u771F\u751F\u6210\u5931\u8D25\uFF08${cleanSingleLine(code, 80)}\uFF09\uFF0C\u5DF2\u6309\u663E\u5F0F\u914D\u7F6E\u964D\u7EA7\u4E3A\u6B63\u6587\u91CD\u6392\uFF08MODE_FALLBACK_EXPLICIT\uFF09\uFF1BPDF \u4E0D\u4FDD\u7559\u7F51\u9875\u539F\u5E03\u5C40`);
              if (!fallback.contract.pages.some((page) => page.blocks.length > 0)) throw new Error("EMPTY_PAGE");
              pushContractLoss(fallback, {
                code: "MODE_FALLBACK_EXPLICIT",
                count: 1,
                bbox: null,
                mechanism: "M3",
                severity: "warn",
                category: "F8",
                reason: `Explicit allowArticleFallbackOnError=true enabled article fallback after semantic capture failed (${cleanSingleLine(code, 80)})`
              });
              const out = attachPrint(fallback);
              out.contract.meta.risk = activeRiskRecord;
              out.contract.meta.captureMode = "article";
              return out;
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
      const deadline = this.now() + IMAGE_BUDGET_MS;
      const worker = async () => {
        while (cursor < extracted.images.length) {
          this.checkpoint();
          if (this.now() >= deadline) throw new Error("IMAGE_TIMEOUT");
          const index = cursor++;
          const image = extracted.images[index];
          this.status(`\u5904\u7406\u56FE\u7247 ${Math.min(completed + 1, extracted.images.length)}/${extracted.images.length}\u2026`);
          try {
            let resource = await this.imageResourceFn(image, __spreadValues({
              allowBrowserFormats: extracted.contract.version === 4
            }, this.cancelController ? { signal: this.cancelController.signal } : {}));
            this.checkpoint();
            if (extracted.contract.version === 4) {
              resource = await this.normalizeImageFn(document, resource, this.cancelController ? { signal: this.cancelController.signal } : {});
            }
            this.checkpoint();
            totalCharacters += resource.data.length;
            if (totalCharacters > 44 * 1024 * 1024) throw new Error("TOO_LARGE");
            extracted.contract.resources[image.ref] = resource;
          } catch (error) {
            if (this.cancelRequested || error instanceof Error && ["CANCELLED", "TOO_LARGE"].includes(error.message)) throw error;
            extracted.warnings.push(`\u5DF2\u8DF3\u8FC7\u56FE\u7247 ${image.ref}\uFF08\u5DF2\u8BB0\u5165 losses \u8D26\u672C\uFF09`);
            extracted.contract.losses = finalizeLosses([...extracted.contract.losses || [], {
              code: "IMAGE_RESOURCE_SKIPPED",
              count: 1,
              bbox: null,
              mechanism: "M4",
              severity: "warn",
              reason: "Image failed to load/normalize and was omitted instead of drawing a blank box"
            }]);
            if (extracted.contract.attestation && extracted.contract.attestation.status === "PASS") {
              extracted.contract.attestation.status = "PARTIAL";
            }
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
      var _a;
      const response = await this.transport.jsonRequest(port, "GET", "/v1/jobs", this.authToken, void 0, 8e3);
      if (response.status !== 200 || !Array.isArray((_a = response.body) == null ? void 0 : _a.jobs)) return null;
      const jobs = response.body.jobs.filter((job) => job && Number(job.createdAt || 0) >= submittedAt - 2e3 && jobIdentifier(job));
      return jobs.length === 1 ? jobs[0] : null;
    }
    async pollJob(id) {
      var _a;
      let failures = 0;
      while (true) {
        this.checkpoint();
        let retryable = false;
        try {
          const response = await this.request(this.port, "GET", `/v1/jobs/${encodeURIComponent(id)}`, void 0, 8e3);
          if (response.status === 200 && response.body && typeof response.body.state === "string") {
            failures = 0;
            const job = response.body;
            if (job.state === "COMPLETE") {
              if (this.cancelRequested) throw new Error("CANCELLED_AFTER_COMMIT");
              return job;
            }
            throwForTerminalJob(job);
            this.status(job.totalPages > 0 ? `\u751F\u6210 PDF ${job.completedPages}/${job.totalPages} \u9875\u2026` : "\u6B63\u5728\u751F\u6210 PDF\u2026");
          } else if (response.status === 401) {
            throw new Error("TOKEN_MISMATCH");
          } else if (response.status === 404) {
            throw new Error("JOB_LOST");
          } else if (response.status >= 400 && response.status < 500) {
            throw new Error(typeof ((_a = response.body) == null ? void 0 : _a.error) === "string" && response.body.error ? response.body.error : `HTTP_${response.status}`);
          } else {
            retryable = true;
          }
        } catch (error) {
          if (error == null ? void 0 : error.terminalJob) throw error;
          if (error instanceof Error && ["CANCELLED", "CANCELLED_AFTER_COMMIT", "JOB_LOST"].includes(error.message)) throw error;
          if (!(error instanceof Error) || !["NETWORK", "TIMEOUT"].includes(error.message)) {
            if (!retryable) throw error;
          }
          retryable = true;
        }
        if (retryable) {
          failures++;
          if (failures >= 3) {
            const replacement = await this.transport.findBridge();
            this.checkpoint();
            if (replacement !== null) {
              this.port = replacement;
              failures = 0;
            } else throw new Error("BRIDGE_DISCONNECTED");
          }
        }
        await this.sleep(700);
      }
    }
    async generate(extracted) {
      var _a;
      enforceFinalRequestBudget(extracted);
      this.status("\u6B63\u5728\u63D0\u4EA4\u751F\u6210\u4EFB\u52A1\u2026");
      let job = null;
      const submittedAt = this.now();
      this.submissionInFlight = true;
      this.postAttempted = true;
      try {
        const response = await this.request(this.port, "POST", "/v1/generate", JSON.stringify(extracted.contract), 13e4);
        if (response.status === 200 || response.status === 202) job = response.body;
        else if (response.status === 409) throw new Error("BUSY");
        else if (response.status === 413) throw new Error("TOO_LARGE");
        else if (response.status === 401) throw new Error("TOKEN_MISMATCH");
        else throw new Error(((_a = response.body) == null ? void 0 : _a.error) || `HTTP_${response.status}`);
      } catch (error) {
        const code = error instanceof Error ? error.message : "GENERATION_FAILED";
        if (code === "CANCELLED" || this.cancelRequested) throw new Error(this.timeoutRequested ? "TIMEOUT" : "CANCELLED");
        if (!["NETWORK", "TIMEOUT"].includes(code)) throw error;
        await this.sleep(1e3);
        this.checkpoint();
        job = await this.recoverJob(this.port, submittedAt).catch((recoverError) => {
          if (recoverError instanceof Error && recoverError.message === "CANCELLED") throw recoverError;
          return null;
        });
        if (!job) throw new Error("RESULT_UNKNOWN");
        this.jobId = jobIdentifier(job);
        throwForTerminalJob(job);
      } finally {
        this.submissionInFlight = false;
      }
      if (!job) throw new Error("GENERATION_FAILED");
      this.jobId = jobIdentifier(job) || this.jobId;
      throwForTerminalJob(job);
      if (job.state === "COMPLETE") {
        if (this.cancelRequested) {
          await this.cancelRemote();
          throw new Error("CANCELLED_AFTER_COMMIT");
        }
        this.checkpoint();
        return job;
      }
      if (!this.jobId) throw new Error("GENERATION_FAILED");
      if (this.cancelRequested) {
        await this.cancelRemote();
        throw new Error("CANCELLED");
      }
      this.checkpoint();
      return await this.pollJob(this.jobId);
    }
    async perform() {
      var _a, _b;
      await this.connect();
      this.checkpoint();
      const extracted = await this.loadContract();
      this.checkpoint();
      await this.loadImages(extracted);
      this.checkpoint();
      const result = await this.generate(extracted);
      if (this.cancelRequested) {
        this.button.style.background = "#526072";
        this.status(this.friendlyError("CANCELLED_AFTER_COMMIT"));
        return;
      }
      const downloaded = result.outputUri ? this.download(result.outputUri) : false;
      const failedPages = Number(result.failedPages || 0);
      const warningCount = Number(((_a = result.warnings) == null ? void 0 : _a.length) || 0) + extracted.warnings.length + failedPages;
      this.button.style.background = warningCount ? "#a15c00" : "#18794e";
      const layoutLabel = extracted.contract.meta.captureMode === "visual-complete" || extracted.contract.meta.layout === "visual-complete" ? "\u89C6\u89C9\u5B8C\u5907" : extracted.contract.meta.layout === "structured" ? "\u5143\u7D20\u4FDD\u771F" : extracted.contract.meta.layout === "visual" ? "\u89C6\u89C9\u514B\u9686\uFF08\u517C\u5BB9\uFF09" : "\u6B63\u6587\u91CD\u6392";
      const savedHint = result.outputUri && !downloaded ? " \xB7 \u5DF2\u4FDD\u5B58\u5230 \u4E0B\u8F7D/PDF Blitzkrieg" : "";
      this.status(warningCount ? `${layoutLabel} PDF \u5DF2\u751F\u6210 \xB7 ${warningCount} \u6761\u8B66\u544A${savedHint}` : `${layoutLabel} PDF \u5DF2\u751F\u6210 \xB7 ${result.pages || 0} \u9875${savedHint}`);
      if (extracted.warnings.length) console.warn("PDF Blitzkrieg", extracted.warnings);
      if ((_b = result.warnings) == null ? void 0 : _b.length) console.warn("PDF Blitzkrieg", result.warnings);
    }
    async run() {
      var _a;
      if (this.running) return;
      this.running = true;
      this.cancelRequested = false;
      this.timeoutRequested = false;
      this.submissionInFlight = false;
      this.postAttempted = false;
      this.jobId = null;
      this.cancelController = new AbortController();
      this.button.disabled = false;
      this.button.style.background = "#17243b";
      this.status("\u51C6\u5907\u751F\u6210 \xB7 \u70B9\u51FB\u53D6\u6D88");
      const timer = setTimeout(() => {
        var _a2;
        this.timeoutRequested = true;
        this.cancelRequested = true;
        this.status("\u751F\u6210\u8D85\u65F6\uFF0C\u6B63\u5728\u53D6\u6D88\u5E76\u6E05\u7406\u2026");
        (_a2 = this.cancelController) == null ? void 0 : _a2.abort();
        void this.cancelRemote(true);
      }, TOTAL_BUDGET_MS);
      try {
        await this.perform();
      } catch (error) {
        let code = error instanceof Error ? error.message : "GENERATION_FAILED";
        if (code !== "CANCELLED_AFTER_COMMIT" && (this.cancelRequested || code === "CANCELLED")) {
          code = this.timeoutRequested ? "TIMEOUT" : "CANCELLED";
        }
        if (this.timeoutRequested && code === "TIMEOUT") {
        }
        if (code !== "CANCELLED_AFTER_COMMIT") await this.cancelRemote(true);
        const neutralCancel = code === "CANCELLED" || code === "TIMEOUT" || code === "CANCELLED_AFTER_COMMIT";
        this.button.style.background = neutralCancel ? "#526072" : "#a42828";
        this.status(this.friendlyError(code));
        if (!neutralCancel) console.error("PDF Blitzkrieg", error);
      } finally {
        clearTimeout(timer);
        this.running = false;
        this.submissionInFlight = false;
        this.jobId = null;
        this.cancelController = null;
        this.button.disabled = false;
        const resetTimer = setTimeout(() => {
          if (!this.running) {
            this.button.textContent = `\u751F\u6210 PDF \xB7 v${SCRIPT_VERSION}`;
            this.button.style.background = "#17243b";
          }
        }, 6e3);
        (_a = resetTimer.unref) == null ? void 0 : _a.call(resetTimer);
      }
    }
    async cancel() {
      var _a;
      if (!this.running) return;
      this.cancelRequested = true;
      this.button.disabled = true;
      this.status("\u6B63\u5728\u53D6\u6D88\u5E76\u6E05\u7406\u2026");
      (_a = this.cancelController) == null ? void 0 : _a.abort();
      await this.cancelRemote();
    }
    async cancelRemote(force = false) {
      if (!this.port || !this.jobId && !this.submissionInFlight && !(force && this.postAttempted)) return;
      const id = this.jobId || "active";
      try {
        const response = await this.transport.jsonRequest(
          this.port,
          "POST",
          `/v1/jobs/${encodeURIComponent(id)}/cancel`,
          this.authToken,
          "{}",
          5e3
        );
        if ((response.status < 200 || response.status >= 300) && response.status !== 404) {
          console.warn(`PDF Blitzkrieg cancel returned HTTP ${response.status}`);
        }
      } catch (e) {
      }
    }
    friendlyError(code) {
      switch (code) {
        case "CANCELLED":
          return "\u5DF2\u53D6\u6D88\uFF0C\u672A\u4FDD\u7559\u672A\u5B8C\u6210 PDF";
        case "CANCELLED_AFTER_COMMIT":
          return "\u5DF2\u53D6\u6D88\uFF0C\u4F46 PDF \u53EF\u80FD\u5DF2\u4FDD\u5B58\u5230 \u4E0B\u8F7D/PDF Blitzkrieg\uFF08\u672A\u81EA\u52A8\u6253\u5F00\uFF09";
        case "TIMEOUT":
          return "\u751F\u6210\u8D85\u65F6\uFF0C\u5DF2\u53D6\u6D88\u5E76\u6E05\u7406";
        case "PAGE_TIMEOUT":
          return "\u9875\u9762\u5C55\u5F00\u6216\u5143\u7D20\u63D0\u53D6\u8D85\u65F6\uFF0C\u8BF7\u51CF\u5C11\u5185\u5BB9\u540E\u91CD\u8BD5";
        case "IMAGE_TIMEOUT":
          return "\u56FE\u7247\u5904\u7406\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5";
        case "EMPTY_PAGE":
          return "\u672A\u8BFB\u53D6\u5230\u53EF\u751F\u6210\u5185\u5BB9\uFF0C\u8BF7\u5C55\u5F00\u9875\u9762\u540E\u91CD\u8BD5";
        case "NO_BRIDGE":
          return "\u4ECD\u672A\u8FDE\u63A5\u672C\u5730\u6865\uFF1A\u8BF7\u624B\u52A8\u6253\u5F00 PDF Blitzkrieg App \u4FDD\u6301\u8FD0\u884C\uFF0C\u6216\u7528\u83DC\u5355\u300C\u6253\u5F00\u672C\u5730 App \u914D\u5BF9\u300D/\u300C\u8BBE\u7F6E\u672C\u5730\u6865\u4EE4\u724C\u300D\u914D\u5BF9";
        case "TOKEN_MISMATCH":
          return "\u6865\u4EE4\u724C\u4E0D\u5339\u914D\uFF1A\u8BF7\u6253\u5F00 App \u91CD\u65B0\u590D\u5236\u4EE4\u724C\uFF0C\u6216\u7528\u83DC\u5355\u300C\u8BBE\u7F6E\u672C\u5730\u6865\u4EE4\u724C\u300D\u7C98\u8D34";
        case "BUSY":
          return "\u5DF2\u6709 PDF \u6B63\u5728\u751F\u6210\uFF0C\u8BF7\u7B49\u5F85\u6216\u5148\u53D6\u6D88";
        case "TOO_LARGE":
          return "\u9875\u9762\u5185\u5BB9\u8D85\u8FC7\u5927\u5C0F\u9650\u5236";
        case "BRIDGE_DISCONNECTED":
          return "\u6865\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00 App";
        case "RESULT_UNKNOWN":
          return "\u63D0\u4EA4\u7ED3\u679C\u672A\u77E5\uFF0C\u8BF7\u5728 App \u68C0\u67E5\u4EFB\u52A1\uFF0C\u672A\u81EA\u52A8\u91CD\u53D1\u6216\u4E0B\u8F7D";
        case "BRIDGE_API_UNAVAILABLE":
          return "\u8BF7\u542F\u7528\u6CB9\u7334\u811A\u672C\u53CA GM \u8BF7\u6C42\u6743\u9650";
        case "MODE_PROMPT_REQUIRED":
          return "\u5F53\u524D\u73AF\u5883\u65E0\u6CD5\u5F39\u51FA\u6A21\u5F0F\u9009\u62E9\u63D0\u793A\uFF0C\u5DF2\u505C\u6B62\u751F\u6210\uFF08\u4E0D\u4F1A\u9759\u9ED8\u66FF\u4F60\u9009\u62E9\u6A21\u5F0F\uFF09";
        case "MODE_PROMPT_INVALID":
          return "\u6A21\u5F0F\u9009\u62E9\u8F93\u5165\u65E0\u6548\uFF0C\u5DF2\u505C\u6B62\u751F\u6210\uFF0C\u8BF7\u91CD\u65B0\u53D1\u8D77\u5E76\u9009\u62E9 1/2/3";
        case "MODE_LIMITATIONS_NOT_SHOWN":
          return "\u8BED\u4E49\u6A21\u5F0F\u9650\u5236\u8BF4\u660E\u672A\u80FD\u5C55\u793A\uFF0C\u5DF2\u505C\u6B62\u751F\u6210\uFF08\u4E0D\u4F1A\u5728\u672A\u8BF4\u660E\u9650\u5236\u65F6\u9759\u9ED8\u9009\u8BED\u4E49\uFF09";
        case "TRUSTED_SURFACE_UNAVAILABLE":
          return "\u5F53\u524D\u5165\u53E3\u6CA1\u6709\u53D7\u4FE1\u4EFB\u6805\u683C\u622A\u56FE\u9762\uFF0C\u4E0D\u80FD\u627F\u8BFA U_ref \u89C6\u89C9\u539F\u6837\uFF1A\u8BF7\u5728\u6269\u5C55/\u8C03\u8BD5\u534F\u8BAE\u5165\u53E3\u4F7F\u7528\uFF0C\u6216\u663E\u5F0F\u6539\u9009\u8BED\u4E49\u6A21\u5F0F";
        case "UNSUPPORTED_CONTRACT_VERSION":
          return "App \u53EA\u652F\u6301 Contract v4\uFF0C\u8BF7\u5347\u7EA7 App \u4E0E\u6CB9\u7334\u811A\u672C\u5230 v0.4.0-rc.9 \u53CA\u4EE5\u4E0A";
        default:
          return `\u751F\u6210\u5931\u8D25\uFF1A${code.slice(0, 90)}`;
      }
    }
    download(uri) {
      if (/^(content|file):/i.test(uri)) return false;
      const anchor = document.createElement("a");
      anchor.href = uri;
      anchor.download = "PDF-Blitzkrieg.pdf";
      anchor.target = "_blank";
      document.documentElement.append(anchor);
      anchor.click();
      anchor.remove();
      return true;
    }
  };
  if (typeof globalThis !== "undefined" && !globalThis.__PDF_BLITZKRIEG_NO_AUTOINSTALL && typeof window !== "undefined" && typeof document !== "undefined" && window.top === window.self) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true });
    else install();
  }
})();
