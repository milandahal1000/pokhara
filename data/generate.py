"""Build the local Pokhara map. See README.md for the input and commands."""
from collections import Counter
from pathlib import Path
import json
import math
import re
import sys

import shapely as geo


def extract(path):
    import osmium
    tagged_nodes = osmium.filter.EmptyTagFilter().enable_for(osmium.osm.NODE)
    source = osmium.FileProcessor(path).with_locations().with_filter(tagged_nodes)

    def project(p):
        return round((p.lon-83.96)*98200, 1), round((28.21-p.lat)*111000, 1)

    for obj in source:
        if obj.is_node():
            points = [project(obj.location)]
        elif obj.is_way():
            points = [project(n) for n in obj.nodes if n.location.valid()]
        else:
            points = [f'{m.ref}:{m.role}' for m in obj.members if m.type == 'w']
        yield obj.type_str()+str(obj.id), points, dict(obj.tags)


def number(v):
    v = round(v, 1)
    return int(v) if v.is_integer() else v


def flat(coords):
    return [number(v) for xy in coords for v in xy]


def measure(s):
    match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*m?', s.strip())
    return number(float(match[1])) if match else 0


def category(t):
    amenity = t.get('amenity') or t.get('healthcare')
    if amenity == 'place_of_worship':
        return 'temple' if t.get('religion') in ('hindu', 'buddhist') else 'worship'
    if amenity in ('restaurant', 'fast_food', 'food_court'):
        return 'restaurant'
    if amenity in ('cafe', 'pub', 'bar', 'ice_cream'):
        return 'cafe'
    if amenity in ('school', 'kindergarten', 'college'):
        return 'school'
    if amenity in ('hospital', 'clinic', 'school', 'university', 'pharmacy', 'bank'):
        return amenity
    if amenity in ('bus_station', 'ferry_terminal', 'taxi', 'parking'):
        return 'transport'
    if t.get('highway') == 'bus_stop' or t.get('public_transport') in ('platform', 'stop_position'):
        return 'bus stop'
    if t.get('aeroway') in ('aerodrome', 'terminal'):
        return 'airport'
    if t.get('tourism') in ('hotel', 'guest_house', 'hostel', 'motel', 'apartment', 'home_stay'):
        return 'hotel'
    if t.get('tourism') in ('museum','viewpoint'):
        return t['tourism']
    if t.get('tourism') or t.get('historic'):
        return 'attraction'
    if t.get('craft') or t.get('shop'):
        return 'shop'
    if t.get('office'):
        return 'office'
    if t.get('natural') in ('water', 'peak'):
        return t['natural']
    if t.get('natural') == 'cave_entrance':
        return 'cave'
    if t.get('waterway'):
        return 'river' if t['waterway'] in ('stream','river') else 'water'
    if t.get('leisure') in ('stadium', 'sports_centre', 'pitch', 'swimming_pool'):
        return 'sports'
    if t.get('leisure') or t.get('landuse') in ('forest','recreation_ground'):
        return 'park'
    if t.get('place') or t.get('ward') or t.get('junction') or t.get('landuse') == 'residential':
        return 'locality'
    return 'building' if t.get('building') else 'other'


# Some contributors entered contact numbers in name or house-number fields.
CONTACT = re.compile(r'\+?\d(?:[ .()/-]*\d){6,}|\S+@\S+\.\S+')


def address(t):
    street = t.get('addr:street') or t.get('addr:place')
    if street and t.get('addr:housenumber'):
        addr = (t['addr:housenumber']+' '+street).strip()
        if not CONTACT.search(addr):
            return addr
    return ''


def names(t):
    labels = {}
    for key in ('name:en', 'name', 'name:ne', 'official_name', 'int_name', 'short_name',
                'alt_name', 'alt_name:en', 'alt_name:ne', 'alt_name1', 'loc_name', 'addr:housename'):
        for label in t.get(key, '').split(';'):
            label = ' '.join(CONTACT.sub('', label).split()).strip(' ,')
            if label:
                labels.setdefault(label.casefold(), label)
    return list(labels.values())


ROADS = set('residential path service track unclassified footway secondary steps primary tertiary trunk living_street cycleway pedestrian'.split())
BUSINESSES = set('restaurant cafe shop hotel bank pharmacy'.split())
OMIT = set('no roof bridge ruins collapsed demolished greenhouse construction toilets'.split())
LANDMARKS = set('''n267557051 n316985064 n568516288 n1241577877 n1241601133 n1241688542 n3404903233
 n3687097699 n4059523410 n4076239355 n4161865224 n4229495101 n4252407914 n4364577104 n4392974549
 n4471165591 n6411081866 n7259604786 n10187727281 n11527835359 n713296203 w44843317 w120409029
 w126708147 w239888846 w240403010 w358822877 w364334224 w503311491 w596603713 w785004327'''.split())
LABELS = {'w239888846':'Seti River Gorge', 'w44843317':'Tal Barahi Temple',
          'n4059523410':'Gupteshwor Cave', 'n4471165591':'Birauta Chowk'}
ALIASES = {'w102128260':'Begnas Lake', 'n713296203':"Davis Falls|Devi's Fall"}


def make_city(records):
    entries = list(records)
    ways = {key[1:]:points for key,points,_ in entries if key.startswith('w')}
    relations = {key:points for key,points,_ in entries if key.startswith('r')}

    def rings(key, role='outer'):
        lines = [geo.LineString(ways[ref]) for item in relations[key]
                 for ref,kind in [item.split(':',1)] if kind == role and len(ways.get(ref,[])) >= 2]
        return list(geo.polygonize(lines).geoms)

    boundary, = rings('r6104486')
    lake, = rings('r8202581')
    lake = geo.orient_polygons(lake)
    assert boundary.is_valid and lake.is_valid and boundary.contains(lake)
    geo.prepare(boundary)
    def ring(area):
        return [v for xy in dict.fromkeys((number(x), number(z)) for x,z in area.exterior.coords) for v in xy]
    limits = [int(f(v)) for f,v in zip((math.floor,math.floor,math.ceil,math.ceil), boundary.bounds)]
    out = dict(bounds=limits, boundary=ring(boundary), water=[ring(lake)], islands=[flat(ways['44843317'][:-1])],
               parks=[], roads=[], buildings=[], pois=[], places=[])

    def pieces(shape, kind):
        if not shape.is_valid:
            shape = geo.make_valid(shape)
        if not boundary.covers(shape):
            shape = boundary.intersection(shape)
        return [p for p in geo.get_parts(shape) if p.geom_type == kind and not p.is_empty]

    shops = []
    footprints = set()
    labeled = set()
    tree = None

    def destination(key, t, point, kind):
        x,z = number(point.x), number(point.y)
        labels = names(t)
        if key in LABELS:
            labels.insert(0, LABELS[key])
        if key in ALIASES:
            labels.extend(ALIASES[key].split('|'))
        if t.get('ward'):
            labels.append('Ward '+t['ward'])
        if addr := address(t):
            if not labels:
                kind = 'address'
            labels.append(addr)
        if not labels:
            return
        if not geo.intersects_xy(boundary, x,z):
            return
        row = (labels[0], x,z,kind,'|'.join(labels[1:]))
        if row in labeled:
            return
        labeled.add(row)
        out['places'].append(row)
        if key[0] == 'n' and kind in BUSINESSES:
            shops.append((point, labels[0],kind))

    def building(poly, t):
        nonlocal tree
        if tree is None:
            tree = geo.STRtree([shop[0] for shop in shops])
        labels = names(t)
        name = labels[0] if labels else ''
        kind = category(t)
        if kind == 'building':
            kind = t['building']
        if not name and kind in ('yes','retail','commercial'):
            matches = tree.query(poly, predicate='contains')
            if len(matches)==1:
                _,name,kind = shops[matches[0]]
        info = dict(name=name, type='' if kind=='yes' else kind, height=measure(t.get('height','')),
                    color=t.get('building:colour'), roofColor=t.get('roof:colour'),
                    roofShape=t.get('roof:shape'), address=address(t))
        meta = {k:v for k,v in info.items() if v}
        levels = measure(t.get('building:levels',''))
        outline = ring(poly)
        if tuple(outline) in footprints:
            return
        footprints.add(tuple(outline))
        row = [round(levels),outline]
        if meta:
            row.append(meta)
        out['buildings'].append(row)

    for key, points, t in entries:
        if not points:
            continue
        if key in LANDMARKS:
            label = LABELS.get(key) or names(t)[0]
            out['pois'].append([label, *(round(sum(col)/len(col)) for col in zip(*points))])
        if key[0]=='n':
            if geo.intersects_xy(boundary,*points[0]):
                destination(key,t,geo.Point(points[0]),category(t))
            continue
        if key[0]=='r':
            if t.get('type')!='multipolygon' and not (t.get('ward') and t.get('name','').startswith('Pokhara-')):
                continue
            polygons = rings(key)
        elif len(points)>3 and points[0]==points[-1] and ('highway' not in t or t.get('area')=='yes'):
            polygons = [geo.Polygon(points)]
        else:
            polygons = []

        if polygons:
            parts = [p for polygon in polygons for p in pieces(polygon,'Polygon') if p.area>1]
            if not parts:
                continue
            if names(t) or address(t):
                destination(key,t,max(parts,key=lambda p:p.area).representative_point(),category(t))
            if t.get('building') and t['building'] not in OMIT:
                for p in parts:
                    building(p,t)
            if (t.get('natural')=='water' or t.get('waterway')=='riverbank') and key!='r8202581':
                out['water'].extend(map(ring,parts))
                if key[0]=='r':
                    out['islands'].extend(ring(p) for p in rings(key,'inner') if boundary.covers(p))
            if (t.get('leisure') in ('garden','park','common','playground','recreation_ground','pitch') or
                    t.get('natural') in ('grassland','wood') or
                    t.get('landuse') in ('forest','grass','recreation_ground','meadow','village_green')):
                out['parks'].extend(map(ring,parts))
            continue
        if key[0]=='r' or len(points)<2:
            continue
        h = t.get('highway')
        if h == 'road':
            h = 'unclassified'
        if h and h.endswith('_link'):
            h = h[:-5]
        if t.get('aeroway')=='runway':
            h = 'runway'
        elif t.get('waterway')=='river' and t.get('tunnel') not in ('culvert','yes'):
            h = 'river'
        elif h not in ROADS:
            h = None
        labels = names(t)
        if not (h or labels):
            continue
        paths = [p for p in pieces(geo.LineString(points),'LineString') if p.length>.1]
        if not paths:
            continue
        if h:
            out['roads'].extend([h, labels[0] if labels else '',flat(p.coords)] for p in paths)
        if labels:
            mid = max(paths,key=lambda p:p.length).interpolate(.5, normalized=True)
            destination(key,t,mid,'street' if h in ROADS else category(t))
    return out


def check(city):
    assert len(city['pois'])==len(LANDMARKS)
    assert len(city['buildings'])>63000 and len(city['roads'])>4300 and len(city['places'])>10000
    assert {'Phewa Lake','Begnas Tal','World Peace Pagoda','Mahendra Cave','Pokhara International Airport'} <= {s[0] for s in city['places']}
    edge = city['boundary']
    city_shape = geo.Polygon(list(zip(edge[::2],edge[1::2])))
    for name,x,z,kind,aliases in city['places']:
        assert name.strip() and kind and geo.intersects_xy(city_shape,x,z),name
        assert not CONTACT.search(name) and not CONTACT.search(aliases)
    for p in city['water']+city['parks']+city['islands']+[b[1] for b in city['buildings']]:
        assert len(p)>=6 and len(p)%2==0 and p[:2]!=p[-2:],p
    for _,_,p in city['roads']:
        assert len(p)>=4 and len(p)%2==0


if __name__ == '__main__':
    city = make_city(extract(sys.argv[1]))
    check(city)
    print({k:len(v) for k,v in city.items()})
    print(Counter(p[3] for p in city['places']))
    print(Counter(k for b in city['buildings'] if len(b)>2 for k in b[2]))
    with Path('city.json').open('w') as out:
        json.dump(city,out,ensure_ascii=False,separators=(',',':'))
