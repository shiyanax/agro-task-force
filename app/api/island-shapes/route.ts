import {NextResponse} from 'next/server';
import {loadIslandShapes} from '../../../lib/server-islands';
export const runtime='nodejs';
export async function GET(){try{return NextResponse.json({type:'FeatureCollection',features:await loadIslandShapes(),source:'Island outlines © OpenStreetMap contributors, via MSRO (ODbL)',source_url:'https://storm.msro.mv/'})}catch{return NextResponse.json({error:'Island outlines could not be loaded. Weather layers remain available.'},{status:502})}}
