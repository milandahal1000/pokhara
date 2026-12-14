# Pokhara map data

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived database in [city.json](city.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The source was the [Geofabrik Nepal extract](https://download.geofabrik.de/asia/nepal.html) with a replication timestamp of 11 December 2026 UTC. The subset uses the [Pokhara Metropolitan City boundary](https://www.openstreetmap.org/relation/6104486) and includes all 33 wards. Roads and areas are clipped at this boundary. OpenStreetMap coverage varies by neighbourhood. Records include features mapped at the time of extraction, with no guarantee of completeness or of current business status.

The local coordinate system uses approximate meters east and south of 83.96° E, 28.21° N. The projection uses 98,200 m per degree of longitude and 111,000 m per degree of latitude. Lines and polygons alternate x and z coordinates rounded to 0.1 m. Polygon rings omit the repeated endpoint.

- `bounds` gives the west, north, east and south limits. `boundary` is the municipal polygon used for travel and map clipping.
- `roads` stores the type, name and centerline of each street, path, runway or river.
- `buildings` holds 140,829 distinct building outlines. Each record has a floor count (zero if unknown), a footprint, and optional metadata. The metadata can include name, type, address, height, wall and roof colours and roof shape. A single mapped business inside an unnamed commercial building can supply the name for its sign. Only 2,517 buildings have a floor count. Of 44 height values, three are below one metre and treated as missing.
- `water` starts with Phewa Lake. `islands` contains its Tal Barahi islet.
- `parks` includes green spaces, woods and recreation grounds.
- `pois` holds 31 prominent landmarks. `places` has 15,932 records including 1,229 named street segments and 1,440 address-only entries. Each row contains a label, x and z, category and pipe-separated aliases. Some names recur for different locations or road sections. English, Nepali and alternate labels are preserved where available. The generator excludes phone numbers and email addresses from search results.
- Points on lines use the midpoint of the longest clipped section. Areas use a representative interior point. A returned location can differ from a surveyed entrance.

## Terrain

[heights.json](heights.json) was derived from Mapzen’s [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) on 14 December 2026. The source tiles were [N28E083](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N28/N28E083.hgt.gz) and [N28E084](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N28/N28E084.hgt.gz). Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. See the [terrain data credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

The [Skadi source](https://github.com/tilezen/joerd/blob/master/docs/formats.md#skadi) uses WGS84 coordinates and elevations in meters above the EGM96 geoid. These samples were resampled onto a 32 m grid in the same local coordinates as the map. The grid starts at the northwest corner given by `x` and `z`. Each row runs west to east. Rows progress south.

The terrain was smoothed to reduce radar noise. Phewa Lake and its promenade use a fixed 798 m elevation. Begnas uses 688 m. Large lakes use the median of their elevation samples and blend gradually into surrounding slopes. These adjustments support the walking simulation and limit the accuracy of individual elevations.

## Refreshing the data

Run [generate.py](generate.py) from this directory with a Pokhara-area OSM PBF containing complete municipal boundary ways, lake multipolygons and their nodes. Include a buffer around the city. The original working extract covered 83.78° to 84.17° E and 28.06° to 28.37° N. Use Python 3 with osmium, Shapely 2.1 or later and NumPy. [terrain.py](terrain.py) expects the two compressed Skadi files above in the supplied directory. These commands replace the generated JSON files, so keep a copy before refreshing.

```sh
python3 generate.py /path/to/pokhara.osm.pbf
python3 terrain.py /path/to/skadi
cd ..
node check.mjs
```

Building, road and place counts in this document describe the bundled snapshot. Record totals and landmark IDs can change in later extracts. Rebuild the standalone game after changing either dataset.
