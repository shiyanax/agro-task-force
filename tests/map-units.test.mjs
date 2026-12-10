import {test} from 'node:test';
import assert from 'node:assert/strict';
import {convertSpeed,formatSpeed,formatDistance,windRanges,isWindUnit} from '../lib/map-units.ts';
import {exposure} from '../lib/weather-grid.ts';
test('map speeds convert between km/h, miles per hour and knots',()=>{
 assert.ok(Math.abs(convertSpeed(1.852,'knots')-1)<1e-12);
 assert.ok(Math.abs(convertSpeed(1.609344,'mph')-1)<1e-12);
 assert.equal(formatSpeed(100,'kmh'),'100 km/h');assert.equal(formatSpeed(100,'mph'),'62.1 mph');assert.equal(formatSpeed(100,'knots'),'54 knots');
 assert.equal(formatSpeed(0,'knots'),'0 knots');
 assert.equal(formatDistance(1.852,'knots'),'1.000 nmi');assert.equal(formatDistance(1.609344,'mph'),'1.000 mi');
});
test('unit preferences and legends preserve physical impact thresholds',()=>{
 assert.equal(isWindUnit('mph'),true);assert.equal(isWindUnit('invalid'),false);assert.equal(windRanges('kmh')[0],'0–19');assert.equal(windRanges('knots').at(-1),'59.4+');
 for(const kmh of [0,20,40,62,88,110])for(const unit of ['mph','knots']){const restored=convertSpeed(kmh,unit)*(unit==='mph'?1.609344:1.852);assert.ok(Math.abs(restored-kmh)<1e-10);}
 assert.equal(exposure(88,0),'severe');
});
