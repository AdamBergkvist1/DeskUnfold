import { strings } from "../strings";

/** Draws the skeleton's empty window into `root` and sets the document title; all text comes from the strings file. */
export function renderEmptyWindow(root: HTMLElement): void {
  const doc = root.ownerDocument;
  doc.title = strings.appName;

  const heading = doc.createElement("h1");
  heading.textContent = strings.appName;

  const message = doc.createElement("p");
  message.textContent = strings.emptyWindow.message;

  root.replaceChildren(heading, message);
}
