import assert from "node:assert/strict";
import test from "node:test";
import { loadExtension } from "./load-extension.js";

test("the bookmark context menu item is created up front", () => {
    const { menu } = loadExtension();
    assert.equal(menu.id, "replace-all-in-tabs");
    assert.equal(menu.contexts.length, 1);
    assert.equal(menu.contexts[0], "bookmark");
    assert.equal(menu.visible, undefined);
});

test("clicking a bookmark or separator does not replace tabs", async () => {
    const { menu, events, updated, created, removed, children } = loadExtension();
    children.folder = [{ url: "https://example.org/" }];
    for (const bookmarkId of ["bookmark", "separator"]) {
        await events.click({ menuItemId: menu.id, bookmarkId });
    }
    assert.deepEqual(updated, []);
    assert.deepEqual(created, []);
    assert.deepEqual(removed, []);
});

test("clicking a folder still runs replace-all", async () => {
    const { menu, events, updated, removed, children } = loadExtension();
    children.folder = [{ url: "https://example.org/" }];
    await events.click({ menuItemId: menu.id, bookmarkId: "folder" });
    assert.equal(updated[0].url, "https://example.org/");
    assert.deepEqual(removed, [2]);
});

test("closeOtherTabs only runs when there is something to open", async () => {
    const { menu, events, children, removed } = loadExtension();
    await events.click({ menuItemId: menu.id, bookmarkId: "empty" });
    assert.deepEqual(removed, []);
    children.folder = [{ url: "https://example.org/" }];
    await events.click({ menuItemId: menu.id, bookmarkId: "folder" });
    assert.deepEqual(removed, [2]);
});
