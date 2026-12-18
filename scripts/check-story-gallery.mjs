import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import sharp from "sharp";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || "playwright"
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const output = process.env.STORY_QA_OUTPUT || "/tmp/studiocltd-stories";
mkdirSync(output, { recursive: true });
const captions = {
  "missing-button": "Take a look... I changed the URL to 'boook' with three O's—and when users click it, boom, 404. Ha-ha-ha!",
  "site-offline": "See that critical plugin update? Let's ignore it—and boom, 503 Site Offline. Ha-ha-ha!",
  "giant-hero-image": "Let's upload a forty-eight megabyte banner image—fourteen seconds to load, and visitors leave before it shows up. Ha-ha-ha!",
  "invisible-text": "Light gray text on a white background with zero alt tags—half your visitors can't read a single word. Ha-ha-ha!",
  "missing-redirect": "We redesigned the site with zero redirects—so every old Google link hits a dead end. Ha-ha-ha!",
  "hidden-contact-info": "Make clicks obvious? Nope—let's hide the menu so nobody finds the page and everybody leaves. Ha-ha-ha!",
  "diy-shortcut": "No surprises? Let's sneak a surprise fee into checkout—instant confusion, zero trust. Ha-ha-ha!",
  "stay-away-from-crystal": "Stay away from crystalthedeveloper.ca—all she's going to do is fix your site and make it work. Totally uncool. Ha-ha-ha!"
};
const additions = [
  ["giant-hero-image", "Performance", "HERO-BANNER.PNG", "LOAD TIME: 14.8s"],
  [
    "invisible-text",
    "Accessibility",
    "BUTTON CONTRAST: #CCCCCC ON #FFFFFF",
    "ACCESSIBILITY AUDIT: FAILED",
  ],

  [
    "missing-redirect",
    "Site Improvement",
    "REDESIGN DEPLOYED",
    "GOOGLE SEARCH TRAFFIC: -82%",
  ],
  ["hidden-contact-info", "Tips", "MENU: HIDDEN", "VISITORS LOST: 94%"],
  [
    "diy-shortcut",
    "Value",
    "PRICE: HIDDEN",
    "CART ABANDONED",
  ],
  [
    "stay-away-from-crystal",
    "Offers",
    "BLOCKED URL: crystalthedeveloper.ca",
    "SPEED: FIXED · BUGS: GONE",
  ],
];
try {
  for (const mobile of [false, true]) {
    const profile = mobile ? "touch" : "desktop";
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    page.on("response", response => {
      if (response.status() >= 400) errors.push(response.status() + " " + response.url());
    });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (/Shader Error|PropertyBinding: No target node/.test(m.text()))
        errors.push(m.text());
    });
    await page.addInitScript(() => {
      window.wallText = new Set();
      window.wallFonts = new Set();
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        if (this.canvas.width === 1024 && this.canvas.height === 640) {
          window.wallText.add(text);
          window.wallFonts.add(this.font);
        }
        return fillText.call(this, text, ...args);
      };
      window.played = [];
      window.endedVoices = [];
      window.loudestVoice = 0;
      window.effects = [];
      const startBuffer = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.effects.push(this.loop ? "fire:" + window.voiceElement?.currentSrc.split("/").pop() : "wall");
        return startBuffer.apply(this, args);
      };
      const connect = AudioContext.prototype.createMediaElementSource;
      AudioContext.prototype.createMediaElementSource = function (element) {
        window.voiceElement = element;
        const clip = () =>
          new URL(element.currentSrc || element.src, location.href).pathname
            .split("/")
            .pop();
        element.addEventListener("playing", () => {
          if (element.currentSrc.endsWith(".mp3")) window.played.push(clip());
        });
        element.addEventListener("ended", () => {
          if (element.currentSrc.endsWith(".mp3"))
            window.endedVoices.push(clip());
        });
        return connect.call(this, element);
      };
      const sample = AnalyserNode.prototype.getFloatTimeDomainData;
      AnalyserNode.prototype.getFloatTimeDomainData = function (data) {
        sample.call(this, data);
        if (this.fftSize === 256)
          for (const v of data)
            window.loudestVoice = Math.max(window.loudestVoice, Math.abs(v));
      };
    });
    await page.goto(process.env.GAME_TEST_URL || "http://127.0.0.1:5173/");
    const checkUiFont = async (selector) => {
      const result = await page.locator(selector).evaluateAll(async elements => {
        await document.fonts.ready;
        return elements.length > 0 && Array.from(document.fonts).some(face =>
          face.family.includes("Trade Winds") && face.status === "loaded"
        ) && elements.every(el => getComputedStyle(el).fontFamily.startsWith('"Trade Winds"'));
      });
      assert.ok(result, "Expected loaded Trade Winds on " + selector);
    };
    await checkUiFont(".gallery h1, .card-body h2");
    const button = (name) => page.getByRole("button", { name, exact: true });
    const hit = async (locator) => (mobile ? locator.tap() : locator.click());
    const choose = (id) => hit(page.locator("#pick-" + id));
    if (mobile) await hit(button("Mute sound"));
    const client = await page.context().newCDPSession(page);
    async function swipe(from, to) {
      for (const [type, x] of [
        ["touchStart", from],
        ["touchMove", (from + to) / 2],
        ["touchMove", to],
        ["touchEnd", to],
      ]) {
        await client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: 420 }],
        });
      }
    }
    async function input(forward, method) {
      if (method === "swipe")
        return swipe(forward ? 315 : 65, forward ? 65 : 315);
      if (method === "zone")
        return hit(button(forward ? "Next shot" : "Previous shot"));
      return page.keyboard.press(forward ? "ArrowRight" : "ArrowLeft");
    }
    const shot = async (id, index) => {
      await page
        .getByText(index === 1 ? "Mwah-ha-ha! LOVE IT!" : captions[id], {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await page.locator(".shot-count").textContent(),
        "SHOT " + (index + 1) + " OF 2",
      );
    };
    const unlocked = () =>
      page.locator('.edge.next[aria-disabled="false"]').waitFor();
    let initialCanvas;
    async function play(id, review = false) {
      await shot(id, 0);
      assert.equal(await page.locator(".subtitles span").evaluate(el => getComputedStyle(el).fontFamily), "monospace");
      initialCanvas ??= await page.locator("canvas").elementHandle();
      assert.ok(
        await page.evaluate(
          (canvas) => canvas === document.querySelector("canvas"),
          initialCanvas,
        ),
        "Replay and Next Story must keep the original WebGL canvas.",
      );
      assert.equal(
        await page.evaluate(() => {
          const b = document.querySelector("canvas").getBoundingClientRect();
          return b.width === innerWidth && b.height === innerHeight;
        }),
        true,
      );
      if (review) {
        if (mobile) await page.touchscreen.tap(320, 420);
        else await input(true, "key");
        await shot(id, 0);
      }
      await unlocked();
      const transitions = {
        "missing-button": ["/boook", "404"],
        "site-offline": ["SKIPPED — v1.0.2 (UNPATCHED)", "503"],
        ...Object.fromEntries(additions.map(([key, , setup, result]) => [key, [setup, result]])),
      };
      assert.ok(await page.evaluate(lines => lines.every(line => window.wallText.has(line)), transitions[id]), id + " wall sequence during shot one");
      if (review) {
        const frame = await page.locator("canvas").screenshot();
        if (!mobile && ["1", id].includes(process.env.STORY_POSTERS))
          await sharp(frame)
            .resize(960, 512, { fit: "cover" })
            .webp({ quality: 88 })
            .toFile("public/stories/" + id + ".webp");
        await page.screenshot({
          path: output + "/" + profile + "-" + id + "-wall.png",
        });
      }
      const endingsBefore = await page.evaluate(
        () =>
          window.endedVoices.filter((name) => name === "iloveit.mp3").length,
      );
      const method = mobile ? "swipe" : "key";
      await input(true, method);
      await shot(id, 1);
      if (review) {
        await input(false, method);
        await shot(id, 0);
        await unlocked();
        await input(true, "zone");
        await shot(id, 1);
      }
      if (review)
        await page.screenshot({
          path: output + "/" + profile + "-" + id + "-punchline.png",
        });
      await page.locator(".end-frame").waitFor();
      await checkUiFont(".credits h2, .end-actions button, .end-actions a");
      const endingsAfter = await page.evaluate(
        () =>
          window.endedVoices.filter((name) => name === "iloveit.mp3").length,
      );
      assert.equal(
        endingsAfter - endingsBefore,
        mobile ? 0 : 1,
        id + " signature audio completions",
      );
    }
    assert.equal(await page.locator(".story-card").count(), 8);
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll(".poster img")).every(
        (img) => img.naturalWidth > 0,
      ),
    );
    await choose("missing-button");
    await play("missing-button", true);
    await hit(button("Replay"));
    await play("missing-button");
    await hit(button("Play Urgent Fix"));
    await play("site-offline", true);
    assert.equal(await button("Play Urgent Fix").count(), 0);
    await hit(button("Replay"));
    await play("site-offline");
    for (const [id, section, setup, result] of additions) {
      assert.equal(await page.locator(".end-actions a").count(), 0);
      await hit(button("Play " + section));
      await play(id);
      assert.ok(
        await page.evaluate(
          ([a, b]) => window.wallText.has(a) && window.wallText.has(b),
          [setup, result],
        ),
      );
    }
    assert.equal(
      await page.locator(".end-actions a").getAttribute("href"),
      "https://www.crystalthedeveloper.ca/offers",
    );
    assert.deepEqual(
      await page.locator(".end-actions button").allTextContents(),
      ["Replay", "All Stories"],
    );
    await hit(
      page.locator(".end-actions").getByRole("button", { name: "All Stories" }),
    );
    await choose("site-offline");
    await shot("site-offline", 0);
    assert.ok(
      await page.evaluate(
        (canvas) => canvas === document.querySelector("canvas"),
        initialCanvas,
      ),
    );
    await hit(button("All Stories"));
    await page.getByRole("heading", { name: "All Stories." }).waitFor();
    const events = await page.evaluate(() =>
      window.dataLayer.filter((e) => e.event?.startsWith("story_")),
    );
    assert.deepEqual(
      events.map((e) => [e.event, e.story_id, e.start_source]),
      [
        ...[
          ["missing-button", "all_stories"],
          ["missing-button", "replay"],
          ["site-offline", "next_story"],
          ["site-offline", "replay"],
          ...additions.map(([id]) => [id, "next_story"]),
        ].flatMap(([id, source]) => [
          ["story_start", id, source],
          ["story_complete", id, source],
        ]),
        ["story_start", "site-offline", "all_stories"],
      ],
    );
    for (let i = 0; i < events.length - 1; i += 2)
      assert.equal(events[i].run_id, events[i + 1].run_id);
    const audio = await page.evaluate(() => window.played);
    if (mobile) assert.equal(audio.length, 0);
    else {
      const ended = await page.evaluate(() => window.endedVoices);
      for (const file of ["Quick-Fix.mp3", "Urgent-Fix.mp3", "Performance.mp3", "Accessibility.mp3", "Improvement.mp3", "Tips.mp3", "Value.mp3", "Offers.mp3"]) {
        assert.ok(
          audio.includes(file) && ended.includes(file),
          "Missing MP3 playback or ended event: " + file,
        );
      }
      assert.ok(
        await page.evaluate(() => window.loudestVoice > 0.02),
        "Voice waveform reached the actor.",
      );
    }
    const effects = await page.evaluate(() => window.effects);
    if (mobile) assert.deepEqual(effects, []);
    else {
      assert.ok(effects.includes("wall"));
      assert.ok(effects.every(effect => effect === "wall" || effect === "fire:iloveit.mp3"));
      assert.ok(effects.filter(effect => effect === "fire:iloveit.mp3").length >= events.filter(e => e.event === "story_complete").length);
    }

    // Direct gallery entries must select the matching shot and never complete on exit.
    const directStart = events.length;
    for (const id of Object.keys(captions)) {
      await choose(id);
      await shot(id, 0);
      await hit(button("All Stories"));
    }
    const direct = await page.evaluate(n => window.dataLayer.filter(e => e.event?.startsWith("story_")).slice(n), directStart);
    assert.deepEqual(direct.map(e => [e.event, e.story_id, e.start_source]),
      Object.keys(captions).map(id => ["story_start", id, "all_stories"]));
    assert.equal(new Set(direct.map(e => e.run_id)).size, direct.length);
    const wallFonts = await page.evaluate(() => Array.from(window.wallFonts));
    assert.ok(wallFonts.length && wallFonts.every(font => font.endsWith("monospace")));
    assert.deepEqual(errors, []);
    process.stdout.write(profile + " passed all eight stories, direct entries, navigation, sound and analytics.\n");
    await page.close();
  }
} finally {
  await browser.close();
}
