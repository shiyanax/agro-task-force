"""Download public HOT/OSM Maldives snapshots and prepare a compact app dataset.
Requires: pip install pyarrow shapely. No credentials are used.
"""
from pathlib import Path
import concurrent.futures, datetime, gzip, json, tempfile, urllib.request
import pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import mapping
ROOT='https://production-raw-data-api.s3.amazonaws.com/ISO3/MDV/'
LAYERS=['buildings','roads','health_facilities','education_facilities']

def read_layer(layer):
    with urllib.request.urlopen(ROOT+layer+'/hotosm_mdv_'+layer+'_osm_item.json',timeout=30) as r: meta=json.load(r)
    url=meta['assets']['geoparquet']['href']
    with tempfile.TemporaryDirectory() as tmp:
        target=Path(tmp)/'layer.parquet'
        urllib.request.urlretrieve(url,target)
        table=pq.read_table(target)
        geo=json.loads(table.schema.metadata.get(b'geo',b'{}')); geom_col=geo.get('primary_column','geom')
        output=[]
        for row in table.to_pylist():
            raw=row.get(geom_col)
            if not raw: continue
            shape=wkb.loads(raw)
            if shape.is_empty or shape.geom_type not in ['Polygon','MultiPolygon','LineString','MultiLineString','Point']: continue
            props={k:str(row[k]) for k in ['building','building_levels','building_materials','roof_material','highway','surface','bridge','amenity','healthcare'] if row.get(k) is not None}
            props['kind']={'buildings':'building','roads':'road','health_facilities':'health','education_facilities':'education'}[layer]
            props['name']=str(row.get('name_en') or row.get('name_latin') or row.get('name') or props['kind'].title())
            coords=mapping(shape)
            output.append({'type':'Feature','id':str(row['id']),'bbox':list(shape.bounds),'geometry':coords,'properties':props})
        return meta['properties']['oex:snapshot'], output

def main():
    merged={}; dates={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for layer,(snapshot,features) in zip(LAYERS,pool.map(read_layer,LAYERS)):
            dates[layer]=snapshot
            for feature in features:
                key=feature['id']
                if key in merged: merged[key]['properties'].update(feature['properties'])
                else: merged[key]=feature
            print(layer,len(features),'snapshot',snapshot)
    result={'type':'FeatureCollection','features':list(merged.values()),'snapshots':dates,'source':'OpenStreetMap contributors / Humanitarian OpenStreetMap Team (HOT)','license':'ODbL-1.0','catalog_url':ROOT+'catalog.json','prepared_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    target=Path(__file__).resolve().parents[1]/'data'/'infrastructure.geojson.gz'
    with gzip.open(target,'wt',encoding='utf-8') as f:json.dump(result,f,separators=(',',':'))
    print('Prepared',len(merged),'mapped assets;',target.stat().st_size,'compressed bytes')
if __name__=='__main__':main()
