# Pokhara City Explorer

Open **Pokhara.html** directly in a browser with WebGL 2 and hardware acceleration enabled. Everything required for play is inside this file. No server, downloads or account are needed.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move relative to the camera | WASD or arrow keys | Left joystick |
| Run or boost while riding | Hold Shift while moving | Toggle the runner button |
| Jump on foot | Space | Up arrow button |
| Cycle through bicycle, electric scooter and walking | V or Ride | Bike or scooter icon |
| Accelerate, reverse and steer | W or S, A or D | Left joystick |
| Brake while riding | Hold Space | Hold the brake button |
| Look around | Drag the scene or turn with Q and E | Drag the scene |
| Zoom | Mouse wheel | Pinch |
| Customize | C or Character | Person icon |
| Travel | M or the minimap | Map icon or minimap |
| Fullscreen | F or the corners icon | Corners icon when supported |

## Finding a destination

Press **M** and type an English or Nepali name, street, category, ward or address. Try **फेवा ताल**, **Ward 19**, **Mahendra Cave**, **Begnas Lake**, **Tal Barahi Temple** or **Pokhara Shanti Stupa**. Choose a result to inspect its pin, then select **Visit**. When the place is a building or a lake, the game finds a nearby outdoor arrival point. Distances are straight-line distances to map points.

Use **Shops** to find 3,948 shop records from the map data. Select a name or dot and choose **Visit**. Use **Street food** to find the three simulated Lakeside carts and search for momo, juice or chiya. Choose **All** to return to the full directory. Travel puts you back on foot.

Drag to pan. Zoom in to see individual buildings, then select an outline for available names, coordinates, floors and heights. Unnamed footprints remain selectable. Clicking an unlabelled street travels there directly. The five shortcuts remain available, including Lakeside to return to the promenade.

The character editor saves changes in local browser storage when available. Drag the preview to rotate the character and use Reset to restore the original appearance.

## Exploring Pokhara

Start at Lakeside and drag left to face Phewa Lake. Look for reflections of the rowboats and trees, the foothills across the water and the paragliders above the promenade. Watch the flags flutter, leaves tumble and grass bend in the same gusts. Try Basundhara Park for a closer look at the grass. Visit Hallan Chowk or Prithvi Chowk for shopfronts, balconies and traffic. Switch to a bicycle or scooter in an open spot. Both coast when you release the controls. Hold the brake to stop. Reducing the browser window size can help on slower graphics hardware.

## Coverage

The game covers all 33 wards inside the mapped Pokhara municipal boundary. It includes 140,829 building outlines and 15,932 searchable place, street and address records from OpenStreetMap. A feature may have multiple records. The source is incomplete, particularly for addresses, elevations of individual buildings and house details. Most building heights and exteriors are estimates. Tal Barahi Temple and World Peace Pagoda have dedicated models based on reference images. The terrain uses a smoothed elevation grid with a level promenade. The skyline, shop fronts, street furniture, parked cars, people and boats are artistic interpretations. Pedestrians follow short paths on the promenade and nearby sidewalks. Taxis and minibuses follow selected major roads and yield to the player. They are scenery. Traffic and street vendors outside Lakeside can change when the nearby streets reload. Cart locations and traffic patterns are simulated. The scene shows exteriors only. Some neighboring features may overlap or appear as you approach them. Landmark labels are approximate. Do not use the simulation for real-world navigation.

- [Map and elevation sources, licensing and coordinate system](data/README.md)
- [Artwork, texture credits and prompts](assets/README.md)
- [Three.js r180 license](vendor/THREE-LICENSE.txt)

## Development

To run the source files locally, start `python3 -m http.server 8080 --bind 127.0.0.1` in this directory and open [Pokhara on localhost](http://127.0.0.1:8080/). Run the map, search, destination, terrain, building, collision and animation checks with `node check.mjs`. To rebuild the offline file with Node.js and esbuild on your PATH, run this from the project directory.

```sh
esbuild main.js --bundle --minify | node build.mjs
```
# pokhara
