const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(relativePath, imports = {}) {
    const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, relativePath), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    new Function('exports', 'require', compiled)(exports, (name) => {
        if (!(name in imports)) throw new Error(`Unexpected import: ${name}`);
        return imports[name];
    });
    return exports;
}

const sizePreferences = load('../lib/sizePreferences.ts');
const { planPickupDayChange, getSizeAvailabilityForDay } = load('../lib/pickupDayChange.ts', {
    '@/lib/orderQuantity': load('../lib/orderQuantity.ts'),
    '@/lib/sizeAvailability': load('../lib/sizeAvailability.ts', { '@/lib/sizePreferences': sizePreferences }),
    '@/lib/sizePreferences': sizePreferences,
});

const SMALL = 'Átlagostól kisebb méret';
const item = (selectedNote, quantity) => ({ selectedProductId: 1, quantity, touched: true, selectedNote });
const placeholder = { selectedProductId: null, quantity: 1, touched: false, selectedNote: 'Átlagos méret' };

test('items that fit are moved unchanged, including an order without items', () => {
    assert.deepEqual(planPickupDayChange([item(SMALL, 5), placeholder], 5, null), { type: 'move' });
    assert.deepEqual(planPickupDayChange([placeholder], 0, null), { type: 'move' });
});

test('not enough stock clears every item, even if the size fit alone would have been enough', () => {
    assert.deepEqual(planPickupDayChange([item(SMALL, 5)], 4, { small: 1, large: null }), { type: 'clear', items: [] });
});

test('a full size limit adjusts the items', () => {
    const plan = planPickupDayChange([item(SMALL, 5)], 10, { small: 2, large: null });
    assert.equal(plan.type, 'fit');
    assert.equal(plan.reducedCount, 1);
    assert.deepEqual(plan.items.map((i) => i.quantity), [2]);
});

test('the saved order gets its own quantity back only on its original day', () => {
    const rows = [
        { pickup_day_id: 1, small_remaining: 1, large_remaining: null },
        { pickup_day_id: 2, small_remaining: 1, large_remaining: 0 },
    ];
    const saved = [{ quantity: 3, size_preference: SMALL }];
    assert.deepEqual(getSizeAvailabilityForDay(rows, 1, 1, saved), { small: 4, large: null });
    assert.deepEqual(getSizeAvailabilityForDay(rows, 2, 1, saved), { small: 1, large: 0 });
    assert.equal(getSizeAvailabilityForDay(rows, 3, 1, saved), null);
});

test('all three order editors show the shared confirmation dialog', () => {
    for (const file of ['PreorderManager.tsx', 'OrderActions.tsx', 'admin/AdminOrderCard.tsx']) {
        const src = fs.readFileSync(path.join(__dirname, '../components', file), 'utf8');
        assert.match(src, /<PickupDayChangeDialog/);
    }
});
