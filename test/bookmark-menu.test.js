import assert from "node:assert/strict";
import test from "node:test";
import { deferred, loadExtension, stallGet } from "./load-extension.js";

test("only a bookmark folder shows Replace All in Tabs", async () => {
    const { menu, events } = loadExtension();
    assert.equal(menu.visible, false);
    await events.show({ bookmarkId: "folder" });
    assert.equal(menu.visible, true);
    assert.equal(menu.refreshed, true);
    await events.hide();
    for (const bookmarkId of ["bookmark", "separator", undefined]) {
        await events.show({ bookmarkId });
        assert.equal(menu.visible, false);
        await events.hide();
    }
});

test("a late folder lookup cannot show the item in another menu", async () => {
    const { menu, events, bookmarks } = loadExtension();
    const { lookup, started } = stallGet(bookmarks);
    const pending = events.show({ bookmarkId: "folder" });
    await started.promise;
    await events.hide();
    bookmarks.get = async () => [{ type: "bookmark" }];
    await events.show({ bookmarkId: "bookmark" });
    lookup.resolve([{ type: "folder" }]);
    await pending;
    assert.equal(menu.visible, false);
});

test("a delayed visible update cannot show the item in another menu", async () => {
    const started = deferred();
    const blocked = deferred();
    let blockFirstShow = true;
    const { menu, events } = loadExtension({
        beforeUpdate: async props => {
            if (blockFirstShow && props.visible === true) {
                blockFirstShow = false;
                started.resolve();
                await blocked.promise;
            }
        }
    });
    const pending = events.show({ bookmarkId: "folder" });
    await started.promise;
    await events.hide();
    await events.show({ bookmarkId: "bookmark" });
    blocked.resolve();
    await pending;
    assert.equal(menu.visible, false);
});

test("a delayed lookup after hide leaves the item hidden", async () => {
    const { menu, events, bookmarks } = loadExtension();
    const { lookup, started } = stallGet(bookmarks);
    const pending = events.show({ bookmarkId: "folder" });
    await started.promise;
    await events.hide();
    lookup.resolve([{ type: "folder" }]);
    await pending;
    assert.equal(menu.visible, false);
});

test("reopening the same folder ignores the previous lookup", async () => {
    const { menu, events, bookmarks } = loadExtension();
    const first = deferred();
    const started = deferred();
    let calls = 0;
    bookmarks.get = async () => {
        calls += 1;
        if (calls === 1) {
            started.resolve();
            return first.promise;
        }
        return [{ type: "folder" }];
    };
    const pending = events.show({ bookmarkId: "folder" });
    await started.promise;
    await events.hide();
    await events.show({ bookmarkId: "folder" });
    assert.equal(menu.visible, true);
    first.resolve([{ type: "folder" }]);
    await pending;
    assert.equal(menu.visible, true);
});

test("a non-folder show hides a leftover visible item", async () => {
    const { menu, events } = loadExtension();
    menu.visible = true;
    await events.show({ bookmarkId: "bookmark" });
    assert.equal(menu.visible, false);
});

test("onHidden always hides the item", async () => {
    const { menu, events } = loadExtension();
    await events.show({});
    menu.visible = true;
    await events.hide();
    assert.equal(menu.visible, false);
});

test("a bookmark deleted during lookup leaves the item hidden", async () => {
    const { menu, events, bookmarks } = loadExtension();
    bookmarks.get = async () => { throw new Error("Bookmark not found"); };
    await events.show({ bookmarkId: "deleted" });
    assert.equal(menu.visible, false);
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
