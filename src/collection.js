'use strict';

// Orders by the number of calls (descending), then ties by name (ascending,
// by code point, so the order does not depend on the system locale).
function compareItems(a, b) {
    if (a.quantity !== b.quantity) {
        return b.quantity - a.quantity;
    }
    return a.value < b.value ? -1 : a.value > b.value ? 1 : 0;
}

// Prints the report: `list` of `{ value, quantity }` and `summary`
// `{ scanned, matched, methods }` from the analyzer.
function printReport(list, summary) {
    summary = summary || {};

    console.log('Report: Underscore.js methods usage statistics:');

    list.forEach(function (item) {
        console.log(' - ' + item.quantity + ' ' + item.value);
    });

    if (summary.methods > list.length) {
        console.log('\nShowing the top ' + list.length + ' of ' + summary.methods + ' methods.');
    }

    console.log('\nFound calls in ' + (summary.matched || 0) + ' of ' + (summary.scanned || 0) + ' files.');
}

// Creates a new, empty collection of method counts. Every analysis gets its
// own collection, so results of separate calls are never added together.
function createCollection() {
    // Index of every method in `list`, by name. A Map, not a plain object, so
    // names like `constructor` or `__proto__` are counted correctly.
    var indexes = new Map();

    function reindex() {
        indexes = new Map(collection.list.map(function (item, index) {
            return [item.value, index];
        }));
    }

    var collection = {
        list: [],

        increase: function (property) {
            if (!indexes.has(property)) {
                indexes.set(property, collection.list.length);
                collection.list.push({
                    value: property,
                    quantity: 1
                });
            } else {
                collection.list[indexes.get(property)].quantity++;
            }
        },

        cut: function (count) {
            if (!count) {
                return;
            }

            if (collection.list.length < count) {
                return;
            }

            collection.list.length = count;
            reindex();
        },

        sort: function () {
            collection.list.sort(compareItems);
            reindex();
            return collection.list;
        },

        print: function (summary) {
            printReport(collection.list, summary);
        }
    };

    return collection;
}

module.exports = {
    createCollection: createCollection,
    printReport: printReport
};
