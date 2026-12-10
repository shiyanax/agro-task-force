import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStorm,stormAge} from '../lib/storm.ts';
const raw={updated:'2026-12-10T05:48Z',fc:{jtwcf:{run:'2026121000',src:'JTWC warning 8',members:[[[0,1.5,76.5,120.4],[12,1.7,75,138.9]]],motion:{deg:275,kmh:14.8}}}};
const fixes={name:'Kaani',fixes:[{t:'2026-12-10T00:00Z',lat:1.5,lon:76.5,kt:'65',src:'JTWC'}]};
test('preserves coordinates and converts only observed knot winds',()=>{const d=normalizeStorm(raw,fixes);assert.equal(d.observations[0].lat,1.5);assert.equal(d.observations[0].lon,76.5);assert.equal(d.observations[0].wind,120);assert.equal(d.forecast[0].wind,120.4);assert.equal(d.forecast[1].time,'2026-12-10T12:00:00.000Z')});
test('flags old reports independently of fetch time',()=>{const d=normalizeStorm(raw,fixes,new Date('2026-12-12T00:00Z'));assert.deepEqual(stormAge(d,Date.parse('2026-12-12T00:00Z')),{observationStale:true,forecastStale:true,feedStale:true});assert.deepEqual(stormAge(d,Date.parse('2026-12-10T06:00Z')),{observationStale:false,forecastStale:false,feedStale:false})});
test('rejects incompatible upstream data and invalid positions',()=>{assert.throws(()=>normalizeStorm({},fixes));assert.throws(()=>normalizeStorm(raw,{...fixes,fixes:[{...fixes.fixes[0],lon:250}]}));assert.throws(()=>normalizeStorm({...raw,fc:{jtwcf:{...raw.fc.jtwcf,run:'oops'}}},fixes))});
test('wind averaging is only labelled when supplied by the source',()=>{assert.equal(normalizeStorm(raw,fixes).wind_averaging,null);const stated={...raw,fc:{jtwcf:{...raw.fc.jtwcf,wind:'1min'}}};assert.equal(normalizeStorm(stated,fixes).wind_averaging,'1-minute')});
