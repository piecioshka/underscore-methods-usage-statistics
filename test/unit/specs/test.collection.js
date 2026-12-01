'use strict';

var createCollection = require('../../../src/collection').createCollection;

describe('Collection', function () {
    var collection;

    beforeEach(function () {
        collection = createCollection();
    });

    it('should be an object', function () {
        expect(collection).toEqual(jasmine.any(Object));
        expect(collection.list).toEqual([]);
        expect(collection.increase).toEqual(jasmine.any(Function));
        expect(collection.cut).toEqual(jasmine.any(Function));
        expect(collection.sort).toEqual(jasmine.any(Function));
        expect(collection.print).toEqual(jasmine.any(Function));
    });

    it('should start empty for every new collection', function () {
        collection.increase('test');
        expect(createCollection().list).toEqual([]);
    });

    describe('increase:', function () {
        it('should add a new method and count the next calls', function () {
            collection.increase('test');
            expect(collection.list).toEqual([{ value: 'test', quantity: 1 }]);
            collection.increase('test');
            collection.increase('foobar');
            expect(collection.list).toEqual([
                { value: 'test', quantity: 2 },
                { value: 'foobar', quantity: 1 }
            ]);
        });

        it('should count methods named like Object.prototype members', function () {
            collection.increase('constructor');
            collection.increase('toString');
            expect(collection.list).toEqual([
                { value: 'constructor', quantity: 1 },
                { value: 'toString', quantity: 1 }
            ]);
        });
    });

    describe('cut:', function () {
        beforeEach(function () {
            collection.increase('test');
            collection.increase('foobar');
        });

        it('should do nothing for a bad param', function () {
            expect(collection.cut(null)).toEqual(undefined);
            expect(collection.list.length).toEqual(2);
        });

        it('should do nothing when the number is bigger than the collection size', function () {
            expect(collection.cut(1000000)).toEqual(undefined);
            expect(collection.list.length).toEqual(2);
        });

        it('should reduce the collection size', function () {
            collection.cut(1);
            expect(collection.list.length).toEqual(1);
        });
    });

    describe('sort:', function () {
        it('should order by calls descending, then ties by name ascending', function () {
            ['zip', 'extend', 'map', 'map', 'each', 'uniq', 'uniq', 'Zebra'].forEach(collection.increase);

            var list = collection.sort();

            expect(list).toBe(collection.list);
            expect(list.map(function (item) {
                return item.value;
            })).toEqual(['map', 'uniq', 'Zebra', 'each', 'extend', 'zip']);
        });
    });

    describe('print:', function () {
        it('should print the list and the summary', function () {
            spyOn(console, 'log');
            collection.increase('map');
            collection.print({ scanned: 2, matched: 1, methods: 1 });
            expect(console.log).toHaveBeenCalledWith(' - 1 map');
            expect(console.log).toHaveBeenCalledWith('\nFound calls in 1 of 2 files.');
        });
    });
});
