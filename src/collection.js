'use strict';

var _ = require('underscore');

var list = [];

module.exports = {
    list: list,

    increase: function (property) {
        var findValue = _.findWhere(list, { value: property });
        var findIndex = _.findIndex(list, { value: property });

        if (!findValue) {
            list.push({
                value: property,
                quantity: 1
            });
        } else {
            list[findIndex].quantity++;
        }
    },

    cut: function (count) {
        if (!count) {
            return;
        }

        if (list.length < count) {
            return;
        }

        list.length = count;
    },

    sort: function () {
        list = _.sortBy(list, function (item) {
            return item.quantity;
        }, this).reverse();
        module.exports.list = list;
        return list;
    },

    // `summary` is `{ scanned, matched, methods }` from the analyzer.
    print: function (summary) {
        summary = summary || {};

        console.log('Report: Underscore.js methods usage statistics:');

        _.each(list, function (item) {
            console.log(' - ' + item.quantity + ' ' + item.value);
        });

        if (summary.methods > list.length) {
            console.log('\nShowing the top ' + list.length + ' of ' + summary.methods + ' methods.');
        }

        console.log('\nFound calls in ' + (summary.matched || 0) + ' of ' + (summary.scanned || 0) + ' files.');
    }
};
