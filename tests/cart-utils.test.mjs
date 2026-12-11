import assert from "node:assert/strict";
import test from "node:test";
import {
  getCartTotals,
  loadCart,
  normalizeCart,
  persistCart,
} from "../.test-build/lib/cart-utils.mjs";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("over-limit quantities clamp to 100 and keep totals consistent", () => {
  const storage = createStorage();
  const items = persistCart(storage, {
    8: { id: 8, name: "Apples", sellingPice: 2.5, quantity: 101 },
  });

  assert.equal(items["8"].quantity, 100);
  assert.deepEqual(getCartTotals(items), { count: 100, total: 250 });
  assert.equal(JSON.parse(storage.values.get("items"))["8"].quantity, 100);
  assert.equal(JSON.parse(storage.values.get("items"))["8"].sellingPice, 2.5);
  assert.equal(storage.values.get("count"), "100");
  assert.equal(storage.values.get("total"), "250");
});

test("zero, negative, malformed and invalid-identity quantities are removed safely", () => {
  const items = normalizeCart({
    zero: { id: 1, quantity: 0, sellingPice: 2 },
    negative: { id: 2, quantity: -1, sellingPice: 2 },
    malformed: { id: 3, quantity: "many", sellingPice: 2 },
    price: { id: 4, quantity: 1, sellingPice: Number.NaN },
    valid: { id: 5, quantity: 2, sellingPice: 3 },
  });

  assert.deepEqual(Object.keys(items), ["5"]);
  assert.deepEqual(getCartTotals(items), { count: 2, total: 6 });
});

test("malformed saved JSON is repaired as an empty cart", () => {
  const storage = createStorage({ items: "{bad json" });
  assert.deepEqual(loadCart(storage), {});
  assert.equal(storage.values.get("items"), "{}");
  assert.equal(storage.values.get("count"), "0");
  assert.equal(storage.values.get("total"), "0");
});

test("storage failures do not throw or corrupt the in-memory cart", () => {
  const failingStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
  };

  assert.deepEqual(loadCart(failingStorage), {});
  assert.deepEqual(
    persistCart(failingStorage, { 1: { id: 1, quantity: 1, sellingPice: 5 } }),
    { 1: { id: 1, name: "Product", quantity: 1, sellingPice: 5, image: undefined } },
  );
});
