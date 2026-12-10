# Maldives mapped infrastructure snapshot

`infrastructure.geojson.gz` is a compact, deduplicated derivative of the HOT public Maldives building, road, health and education exports. The dataset itself contains per-layer snapshot dates and source references.

Copyright OpenStreetMap contributors. Data is made available under the Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/
Attribution and copyright: https://www.openstreetmap.org/copyright
HOT catalog: https://production-raw-data-api.s3.amazonaws.com/ISO3/MDV/catalog.json

The derivative contains geometries, source feature IDs, limited construction/infrastructure tags and names. It omits address/contact fields. Mapping coverage, source metadata and construction details are incomplete. It is not an authoritative property or infrastructure register.

Refresh manually when required:

```sh
python3 -m venv .venv-gis
.venv-gis/bin/pip install pyarrow shapely
.venv-gis/bin/python scripts/refresh-infrastructure.py
```

The Python environment is only needed to prepare snapshots, not to run the app. Data is served by the Next.js infrastructure route, bounded to the zoomed map window. No public Overpass endpoint is used at runtime.

## Call intake island names

`lib/island-options.ts` bundles 1,059 island names grouped into the app's 20 atolls,
from https://github.com/naxeem/maldives-atoll-islands/blob/master/atoll-islands.json
(retrieved 10 December 2026). It includes uninhabited islands, so farm callers are
not limited to inhabited settlements. Names reflect that source snapshot; this is
not an authoritative current island registry. Existing call island names are
preserved when editing a record.
