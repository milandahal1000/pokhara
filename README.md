# Pokhara City Explorer

Explore Pokhara in 3D on foot, by bicycle or by electric scooter. Start at Lakeside, customize your character and use the map to visit streets, shops and landmarks.

## Play offline

1. [Download Pokhara.html](https://github.com/milandahal1000/pokhara/raw/refs/heads/main/Pokhara.html) (about 73 MiB). If the browser displays code, save the page as `Pokhara.html`.
2. Open the saved file in a browser with WebGL 2 and hardware acceleration enabled.
3. Wait for the Lakeside promenade to appear. Press **W** to walk or **M** to open the map.

The file includes the game, Three.js, map data and textures. You can copy it to another computer and play without an internet connection, server or account.

## Run from source

Use this option to edit the game and see your changes in the browser. You need [Python 3](https://www.python.org/downloads/) for the local server and [Git](https://git-scm.com/downloads) if you want to clone the repository. The repository includes all runtime dependencies. You can skip `npm install` and map generation.

### 1. Get the project

Open a terminal in the folder where you want to keep the project. Clone the repository and enter its directory.

```sh
git clone https://github.com/milandahal1000/pokhara.git
cd pokhara
```

Alternatively, select **Code → Download ZIP** on GitHub, extract the archive and open a terminal in the extracted `pokhara-main` folder. You should see `index.html`, `main.js`, `assets/`, `data/` and `vendor/` together.

### 2. Start the local server

Run the command for your operating system from the project folder.

**Linux or macOS**

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

**Windows PowerShell or Command Prompt**

```powershell
py -3 -m http.server 8080 --bind 127.0.0.1
```

If Windows cannot find `py`, use `python` in place of `py -3` with Python 3 installed.

### 3. Open the game

Keep the terminal open and visit **[http://127.0.0.1:8080/](http://127.0.0.1:8080/)** on the same computer. The server loads `index.html` and the source files. Try **M → Street food → Momo Cart → Visit** to check map travel.

Save your edits and refresh the browser to see changes. Press **Ctrl+C** in the terminal to stop the server. To play again, return to the project folder and repeat steps 2 and 3.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| The terminal says the address is already in use | Replace `8080` with `8081` in the server command and open [http://127.0.0.1:8081/](http://127.0.0.1:8081/). |
| The browser shows a directory listing or missing files | Stop the server and restart it from the folder containing `index.html`. If you downloaded a ZIP, extract it first. |
| Edits do not appear | Use the local server URL. Opening `index.html` directly redirects to the last standalone build. Hard-refresh with **Ctrl+Shift+R** or **Cmd+Shift+R**. |
| The game reports a WebGL error or runs slowly | Enable hardware acceleration, restart the browser and check that WebGL 2 is available. Try a smaller window to reduce the rendering load. |

## Controls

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

## Test and rebuild the offline game

These steps are optional. Install [Node.js](https://nodejs.org/) with npm and npx. The commands below were tested with Node.js 26.13.0. Run them in the project folder.

### Run the checks

```sh
node check.mjs
```

The checks cover map search, travel, buildings, terrain, collisions, traffic, boats, gliders, jumping and riding. A successful run ends with `passed.`

### Build Pokhara.html

After changing the source, styles, textures or data, run this command to replace the standalone `Pokhara.html` with a fresh build. The first run needs internet access to download esbuild.

```sh
npx --yes esbuild@0.28.2 main.js --bundle --minify | node build.mjs
```

Open the rebuilt file directly to verify it works with the server stopped. If you want to replace the bundled OpenStreetMap or elevation data, follow [Refreshing the data](data/README.md#refreshing-the-data) before testing and rebuilding.
