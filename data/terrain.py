"""Resample Skadi elevation tiles for the map produced by generate.py."""
import gzip
import json
import math
from pathlib import Path
import sys

import numpy as np
import shapely as geo


def tile(folder, lon):
    with gzip.open(folder/f'N28E0{lon}.hgt.gz','rb') as stream:
        return np.frombuffer(stream.read(), dtype='>i2').reshape(3601,3601)


def elevations(city, folder):
    spacing = 32
    limits = [fn((v+margin)/spacing)*spacing for fn,v,margin in
              zip((math.floor,math.floor,math.ceil,math.ceil), city['bounds'], (-400,-400,400,400))]
    west,north,east,south = limits
    x = np.arange(west,east+1,spacing)
    z = np.arange(north,south+1,spacing)
    # Skadi's eastern column is the next tile's western column.
    dem = np.hstack((tile(folder,83)[:,:-1],tile(folder,84)))
    u = (x/98200+.96)*3600
    v = (z/111000+.79)*3600
    i = u.astype(int)
    j = v.astype(int)
    assert min(i.min(),j.min())>=0 and i.max()<7200 and j.max()<3600
    values = dem[:,i]*(1-(u-i))+dem[:,i+1]*(u-i)
    f = (v-j)[:,None]
    values = values[j,:]*(1-f)+values[j+1,:]*f
    assert values.min()>400 and values.max()<4000

    # Suppress small buildings and radar noise before fitting level water surfaces.
    kernel = np.array([1,4,6,4,1])/16
    ground = values
    for axis in (0,1):
        ground = np.apply_along_axis(lambda r:np.convolve(np.pad(r,(2,2),mode='edge'),kernel,mode='valid'), axis,ground)
    named_lakes = [geo.Point(a,b) for name,a,b,kind,aliases in city['places']
                   if kind=='water' and 'lake' in (name+aliases).casefold()]
    walk = [geo.LineString(list(zip(p[::2],p[1::2]))) for _,name,p in city['roads'] if name=='Fewa Lakeside Foot Path']
    for index,p in enumerate(city['water']):
        lake = geo.Polygon(list(zip(p[::2],p[1::2])))
        if lake.area<30000 or not any(lake.contains(spot) for spot in named_lakes):
            continue
        left,top,right,bottom = lake.bounds
        window = np.ix_((z>top-300)&(z<bottom+300),(x>left-300)&(x<right+300))
        points = geo.points(*np.meshgrid(x[window[1].ravel()],z[window[0].ravel()]))
        distance = geo.distance(lake,points)
        level = round(float(np.median(values[window][distance==0])))
        if index == 0:
            assert 790 <= level <= 806 and walk
            for path in walk:
                distance = np.minimum(distance,geo.distance(path,points)-12)
        f = ((distance-48)/165).clip(0,1)
        ground[window] = level+f*(2-f)*(ground[window]-level)
        assert (ground[window][distance<=48]==level).all()
        print('Water polygon', index, 'at', level, 'm')
    ground = np.round(ground,1)
    print('Smoothed range',ground.min(),ground.max())
    assert ground.shape==(len(z),len(x)) and np.isfinite(ground).all()
    return dict(x=west,z=north,spacing=spacing,width=len(x),height=len(z),
                values=[int(h) if h==int(h) else float(h) for h in ground.ravel()])


if __name__ == '__main__':
    grid = elevations(json.loads(Path('city.json').read_text()), Path(sys.argv[1]))
    with Path('heights.json').open('w') as output:
        json.dump(grid,output,separators=(',',':'))
