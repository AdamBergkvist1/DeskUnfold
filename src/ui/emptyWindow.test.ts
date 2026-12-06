// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { strings } from "../strings";
import { renderEmptyWindow } from "./emptyWindow";

describe("empty window", () => {
  it("shows its text from the strings file", () => {
    const root = document.createElement("div");

    renderEmptyWindow(root);

    expect(root.textContent).toContain(strings.appName);
    expect(root.textContent).toContain(strings.emptyWindow.message);
  });

  it("names the window after the app", () => {
    document.title = "";

    renderEmptyWindow(document.createElement("div"));

    expect(document.title).toBe(strings.appName);
  });
});
