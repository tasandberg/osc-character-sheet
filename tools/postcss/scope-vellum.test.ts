// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import postcss from "postcss";
import { scopeVellum } from "./scope-vellum.mjs";

// Simulate a file under styles/vellum/ (the plugin self-filters by path).
const VELLUM = "/proj/src/OscSheet/styles/vellum/tokens.css";
const run = (css: string, from = VELLUM) =>
  postcss([scopeVellum]).process(css, { from }).css.replace(/\s+/g, " ").trim();

describe("scopeVellum", () => {
  it("rescopes :root to the sheet root", () => {
    expect(run(":root { --bg: #181612; }")).toBe(".osc-sheet { --bg: #181612; }");
  });

  it("rescopes the cream theme attribute onto the sheet root", () => {
    expect(run('[data-theme="cream"] { --bg: #efe9d8; }')).toBe(
      '.osc-sheet[data-theme="cream"] { --bg: #efe9d8; }'
    );
  });

  it("collapses html/body onto the sheet root", () => {
    expect(run("body { margin: 0; }")).toBe(".osc-sheet { margin: 0; }");
  });

  it("prefixes ordinary component selectors", () => {
    expect(run(".btn { color: red; }")).toBe(".osc-sheet .btn { color: red; }");
  });

  it("prefixes each selector in a list", () => {
    expect(run(".btn, .tab { color: red; }")).toBe(
      ".osc-sheet .btn, .osc-sheet .tab { color: red; }"
    );
  });

  describe("chat card tokens", () => {
    const from = "/proj/node_modules/@old-school-chronicle/vellum/tokens.css";
    const cream = postcss([scopeVellum]).process("[data-theme=cream] { --bg: #efe9d8; }", { from })
      .root.first as postcss.Rule;
    const isCream = (bodyClass: string) => {
      document.body.outerHTML =
        `<body class="${bodyClass}"><div id="interface" class="themed theme-dark">` +
        `<ol class="chat-log themed theme-light"><li class="chat-message osc-message"></li></ol></div></body>`;
      return document.querySelector(".osc-message")!.matches(cream.selector);
    };

    it("gives the chat card the dark tokens by default", () => {
      expect(run(":root { --bg: #181612; }", from)).toBe(
        ".osc-sheet, .osc-message { --bg: #181612; }"
      );
    });

    it("turns the chat card cream in Foundry's light chat list", () => {
      expect(isCream("theme-dark")).toBe(true);
    });

    it("keeps the chat card dark where Carolingian UI paints the chat dark", () => {
      expect(isCream("theme-dark crlngn-ui crlngn-chat")).toBe(false);
    });
  });

  it("leaves non-Vellum files untouched", () => {
    const css = ".btn { color: red; }";
    expect(run(css, "/proj/src/OscSheet/styles/styles.scss")).toBe(css);
  });
});
