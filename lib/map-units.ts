import {windSpeedBands} from './wind-palette';
export type WindUnit='kmh'|'mph'|'knots';
export const windUnitLabels:Record<WindUnit,string>={kmh:'km/h',mph:'mph',knots:'knots'};
export function isWindUnit(value:unknown):value is WindUnit{return value==='kmh'||value==='mph'||value==='knots'}
// Forecasts and impact calculations stay in km/h; conversion is display-only.
export function convertSpeed(kmh:number,unit:WindUnit){return unit==='mph'?kmh/1.609344:unit==='knots'?kmh/1.852:kmh}
export function formatSpeed(kmh:number,unit:WindUnit){return `${Number(convertSpeed(kmh,unit).toFixed(1))} ${windUnitLabels[unit]}`}
export function formatDistance(km:number,unit:WindUnit){return `${(unit==='mph'?km/1.609344:unit==='knots'?km/1.852:km).toFixed(3)} ${unit==='mph'?'mi':unit==='knots'?'nmi':'km'}`}
export function windRanges(unit:WindUnit){const number=(value:number)=>String(Number(convertSpeed(value,unit).toFixed(unit==='kmh'?0:1)));return [[0,19],[20,39],[40,61],[62,87],[88,109]].map(([low,high])=>`${number(low)}–${number(high)}`).concat(`${number(110)}+`)}

export function windSpeedLegend(unit:WindUnit){const number=(v:number)=>String(Number(convertSpeed(v,unit).toFixed(1)));return windSpeedBands.map((b,i)=>[b.color,windSpeedBands[i+1]?`${number(b.min)}–<${number(windSpeedBands[i+1].min)}`:`${number(b.min)}+`]);}
