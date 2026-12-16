# Pokhara City Explorer

Explore Pokhara in 3D on foot, by bicycle or electric scooter, or in a rowboat on Phewa Lake. Start at Lakeside, customize your character and use the map to visit streets, shops and landmarks.

## Play offline

1. [Download Pokhara.html](https://github.com/milandahal1000/pokhara/raw/refs/heads/main/Pokhara.html) (about 83 MiB). If the browser displays code, save the page as `Pokhara.html`.
2. Open the saved file in a browser with WebGL 2 and hardware acceleration enabled.
3. Wait for the Lakeside promenade to appear. Hold **W** to jog through the first gold coin. Spend the Rs 50 on momos at the cart or press **B** near the lake for a boat trip.

The file includes the game, Three.js, map data, textures and sound recordings. You can copy it to another computer and play without an internet connection, server or account.

## Run from source

Use this option to edit the game and see your changes in the browser. You need [Python 3](https://www.python.org/downloads/) for the local server and [Git](https://git-scm.com/downloads) if you want to clone the repository. The repository includes all runtime dependencies. You can skip `npm install` and map generation.

### 1. Get the project

Open a terminal in the folder where you want to keep the project. Clone the repository and enter its directory.

```sh
git clone https://github.com/milandahal1000/pokhara.git
cd pokhara
```

Alternatively, select **Code → Download ZIP** on GitHub, extract the archive and open a terminal in the extracted `pokhara-main` folder. You should see `index.html`, `main.js`, `src/`, `assets/`, `data/` and `vendor/` together.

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
| Startup stalls | If a JavaScript module fails, the server version switches to `Pokhara.html` automatically. If another file stalls, choose **Open the bundled game** after 15 seconds. The standalone version offers **Reload game** instead. |
| Edits do not appear | Use the local server URL. Opening `index.html` directly redirects to the last standalone build. Hard-refresh with **Ctrl+Shift+R** or **Cmd+Shift+R**. |
| The game reports a WebGL error or runs slowly | Enable hardware acceleration, restart the browser and check that WebGL 2 is available. Press **G**, select **Low**, then choose **Resume**. A smaller window can help too. |

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Jog relative to the camera | WASD or arrow keys | Push the left joystick fully |
| Walk slowly | Hold Z while moving | Push the joystick partway |
| Sprint or boost while riding | Hold Shift while moving | Toggle the runner button |
| Jump on foot | Space | Up arrow button |
| Walk from Lakeside onto the signed wooden boat dock | WASD or arrow keys | Joystick |
| Buy and eat or drink at a cart on foot | R | Tap the priced Buy button |
| Board from the Lakeside dock or promenade (Rs 50) | B | Board boat when shown |
| Find the dock on the map | M → Lakeside Boat Dock | Map icon → Lakeside Boat Dock |
| Return to the boarding spot | B or V | Return to dock |
| Skip an arrival scene | Esc, Space or click | Tap the scene |
| Graphics, weather and time | G or the sliders icon | Sliders icon |
| Mute or unmute | Speaker icon | Speaker icon |
| Cycle through bicycle, electric scooter and walking | V or Ride | Bike or scooter icon |
| Accelerate, reverse and steer | W or S, A or D | Left joystick |
| Brake while riding | Hold Space | Hold the brake button |
| Look around | Click the scene, then move the mouse, or turn with Q and E | Drag the scene |
| Release the cursor | Esc, or open settings, map or character editor | Touch controls stay available |
| Find coins | M → Money, or select the wallet | Tap the wallet |
| Zoom | Mouse wheel | Pinch |
| Customize | C or Character | Person icon |
| Travel | M or the minimap | Map icon or minimap |
| Fullscreen | F or the corners icon | Corners icon when supported |

On foot, the character builds speed, leans through corners and braces when stopping. Tap the opposite direction for a quick step or hold it to pivot and accelerate back. The camera looks ahead into turns and eases back after passing a wall.

Press **Space** or tap the jump button. From a standstill, the character dips and pushes off with both feet. Sprint first to drive one knee forward and jump farther. You carry your takeoff momentum with limited steering in the air. Tap jump just before touchdown to jump again as the knees straighten.

Click the 3D view to hide the pointer and look freely. Press **G**, **M** or **C** to open a menu with a visible pointer. Closing the menu restores mouse look if it was active. If the browser requires a new click, click the scene again. You can still drag to look if pointer capture is unavailable.

The character editor saves changes in local browser storage when available. Drag the preview to rotate the character and use Reset to restore the original appearance.

## Collecting and spending money

Pokhara has 39,849 coins. The original 32 locations award 50, 100 or 200 in-game rupees. Each new street or path pickup adds 25 rupees. Walk, cycle or ride a scooter within 2.2 metres to collect one.

Start at Lakeside and follow the promenade straight ahead. The first coin is about 8 metres away, with five more at 10-metre intervals. Turn around for another five in the other direction. The minimap shows nearby coins as gold dots.

Press **M → Money** or select your wallet to see coins around you. Select a gold **Rs** pin or search by street or landmark to see a coin’s value and distance. Map selections and fast travel never award money. Walk or ride through the coin in the 3D world to collect it once.

Walk up to a food cart or use **M → Street food → Visit** to reach a Lakeside vendor. Press **R** or tap the priced **Buy** button to eat momos (Rs 50), drink fresh juice (Rs 25) or have masala tea (Rs 25). Your character consumes the order at the cart. The map shows prices and directions. Purchases only happen in the 3D world.

The browser saves your collected coins and spending locally when storage is available. The offline file and the local server have separate saves. Changing browsers, server ports or file paths can start a fresh wallet.

## Collisions

Approach a wall diagonally to slide along it. A direct hit stops you and a hard impact pushes you back briefly. Try holding **Shift + A** at the starting point to run into the Lakeside railing. The opening near the boating sign leads onto the dock. Bicycles and scooters check both wheels as you steer, lose speed on contact and can skid sideways. If a wheel catches in a tight space, reverse with **S** or switch to walking with **V**. Pedestrians step aside or wait, and drivers brake for walkers, riders and other traffic.

The rowboat's bow, sides and stern can hit the dock, other boats, the shore and islands. A glancing hit lets you drift along the edge. A hard hit can push the boat back. Hold **Space** to brake before a tight turn.

Collisions use map outlines and simplified shapes for people, vehicles and solid props. Jumping keeps the same horizontal clearance. Decorative details and oars can still overlap nearby objects.

## Graphics, weather and time

Press **G** or select the sliders near the speaker. Switch presets during play, even while riding or rowing. The same map and destinations are available on all three. Phones, coarse pointers and narrow windows start on **Low**. Other screens start on **Medium**. The browser saves your choices locally when storage is available.

| Preset | Close detail | Building range | Surface texture limit | Sun shadows | Contact shadows | Lake reflections |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Low | 75 m | 250 m | 1K | 1K | Off | Sky and mountain panorama |
| Medium | 140 m | 450 m | 2K | 2K | Half resolution | 640 × 400 |
| High | 250 m | 800 m | 4K | 4K | Three-quarter resolution | 1024 × 640 with nearby buildings |

Open **Rendering & crowds** to change individual options. **Auto** follows the preset. Manual choices stay in effect when you switch presets.

| Option | Choices |
| --- | --- |
| Lake reflections | **Sky** shows the sky and mountains. **Lakeside** adds the dock, boats and promenade. **Full scene** includes nearby streets and buildings at higher resolution. |
| Contact shadows | **Off**, **Soft** or **Detailed** controls the shading where objects meet, such as feet on paving. |
| Crowd density | **Quiet**, **Busy** or **Lively** allows up to 8, 16 or 26 street walkers, plus 8, 16 or 22 people on the promenade. Counts depend on available routes. |

For more people on a slower computer, try **Low** with **Lively** crowds. If the frame rate drops near the water, switch reflections to **Sky**.

The distances are approximate because buildings load together in 100 m blocks. Higher settings also add more people, traffic, foliage, rain and waterfall spray. High loads a 4K asphalt map. Other surface textures retain their original resolution up to the preset limit. The renderer adjusts pixel density automatically when frame times change. High can use substantially more graphics memory.

Choose **Clear**, **Cloudy** or **Rain**. Rain builds gradually, and wet roads dry after the shower. Drag **Time of day** to set the light and pause the clock. Check **Day & night cycle** to resume it. A full day takes 36 minutes of simulation time. Try Sarangkot at sunrise, Hallan Chowk after dark and the Lakeside promenade in the rain.

## Finding a destination

Press **M** and type an English or Nepali name, street, category, ward or address. Try **फेवा ताल**, **Ward 19**, **Mahendra Cave**, **Begnas Lake**, **Tal Barahi Temple** or **Pokhara Shanti Stupa**. Choose a result to inspect its pin, then select **Visit**. When the place is a building or a lake, the game finds a nearby outdoor arrival point. Distances are straight-line distances to map points.

Use **Shops** to find 3,948 shop records from the map data. Select a name or dot and choose **Visit**. Use **Street food** to find the three simulated Lakeside carts and search for momo, juice or chiya. Choose **All** to return to the full directory. Travel puts you back on foot.

Drag to pan. Zoom in to see individual buildings, then select an outline for available names, coordinates, floors and heights. Unnamed footprints remain selectable. Clicking an unlabelled street travels there directly. The shortcuts include Lakeside, Devi's Falls, Tal Barahi Temple, Bindhyabasini Temple, World Peace Pagoda and Sarangkot. On small screens, swipe the shortcut row sideways.

Search **waterfall** for the seven waterfall stops or **temple** for mapped shrines. Visits to waterfalls and selected landmarks open with a 4.6-second camera sweep. Skip it at any time or turn on reduced motion in your operating system to disable these scenes.

## Rowing and sound

Each trip costs **Rs 50** in game currency. You pay once when you board. Returning to the dock is free. If your wallet is short, follow the gold dots on the minimap to collect more coins.

Choose **Lakeside** or search for **Fewa Lake**. Follow the **Phewa Lake BOATING** sign from the promenade onto the wooden Lakeside Boat Dock, then press **B** to board from either open side. You can also choose **Lakeside Boat Dock** on the map. The existing **B** shortcut still boards the nearest of 12 moored boats from the promenade. Hold **W** to row, **S** to reverse, **A** or **D** to turn, **Shift** to row faster and **Space** to brake. On touchscreens use the joystick, boost and brake. You can look around while coasting. The boat stays on Phewa Lake and stops short of the shore and islands. **Return to dock** takes you back to your boarding spot. To explore the island on foot, choose **Tal Barahi Temple** from the map.

Audio starts after the first key press, click or tap. Walk near a pair of people on the promenade to hear short English conversations. Visit a street food cart to hear its vendor call out. Voices get quieter as you walk away and move between the left and right channels as you turn. The game includes 26 lines in four synthetic voices and plays them offline.

Walk from the tiled promenade onto the wooden dock to hear the footsteps change. Paved roads, dirt tracks and grass have distinct sounds too. Jumps use the surface you land on. Surface types are inferred from the map and scene geometry.

Listen for birds, wind, passing vehicles, pedals, the scooter, oars, rain, temple bells and rushing water. The speaker button remembers your mute setting in this browser. See the [sound credits](assets/audio/README.md) for sources.

## Exploring Pokhara

Start at Lakeside and drag left to face Phewa Lake. Look for reflections of the rowboats and trees, the foothills across the water and the paragliders above the promenade. Watch the flags flutter, leaves tumble and grass bend in the same gusts. Try Basundhara Park for a closer look at the grass. Visit Hallan Chowk or Prithvi Chowk for shopfronts, balconies and traffic. Switch to a bicycle or scooter in an open spot. Both coast when you release the controls. Hold the brake to stop. Reducing the browser window size can help on slower graphics hardware.

## Coverage

The game covers all 33 wards inside the mapped Pokhara municipal boundary. It includes 140,829 building outlines and 15,932 searchable place, street and address records from OpenStreetMap. A feature may have multiple records. The source is incomplete, particularly for addresses, elevations of individual buildings and house details. Only 2,532 outlines have a usable height or floor count. For the others the game estimates height from the footprint, building type and neighborhood. Details such as balconies, roof tanks, washing lines and shop displays are artistic interpretations.

There are 415 temple structures covering all 402 temple-category records plus other named places of worship. Several labels can refer to the same site. Tal Barahi Temple, Bindhyabasini Temple and World Peace Pagoda have dedicated designs. Other shrines use variations of local architectural forms. Buildings without mapped outlines can sit a few metres from their pins to keep roads clear. The seven waterfall scenes, including the directional marker “Towards WaterFall”, have estimated cliff profiles and drop heights.

The terrain uses a smoothed elevation grid with a level promenade. The skyline, shop fronts, street furniture, parked cars, people and boats are artistic interpretations. Walkers use sidewalks, stop near shopfronts and cross at selected zebra crossings. Taxis, minibuses, motorcycles, delivery vans, e-scooters and cyclists follow nearby roads and yield to people crossing. The game retains nearby traffic where routes overlap as you travel. Some streets have no suitable paths for traffic or walkers. Cart locations and traffic patterns are simulated. The scene shows exteriors only. Some neighboring features may overlap or appear as you approach them. Landmark labels are approximate. Do not use the simulation for real-world navigation.

- [Map and elevation sources, licensing and coordinate system](data/README.md)
- [Artwork, texture credits and prompts](assets/README.md)
- [Landmark design references and approximations](assets/landmark-references.md)
- [Three.js r180 license](vendor/THREE-LICENSE.txt)

## Source layout

[`main.js`](main.js) starts the game, connects the modules and runs the frame loop. The source uses plain JavaScript modules.

| Directory | Responsibilities |
| --- | --- |
| [`src/world/`](src/world/) | Map index and collisions, building blocks, roads, landmarks, terrain and vegetation |
| [`src/rendering/`](src/rendering/) | Graphics profiles, texture loading, lighting, shadows and weather |
| [`src/simulation/`](src/simulation/) | Character movement, pedestrians, traffic, rideable transport and sound |
| [`src/interface/`](src/interface/) | Controls, map search, arrival cameras, character editor and display settings |
| [`src/shared/`](src/shared/) | Shared geometry batching for repeated objects |
| [`tests/`](tests/) | Node checks run by `check.mjs` |

## Test and rebuild the offline game

These steps are optional. Install [Node.js](https://nodejs.org/) with npm and npx. The commands below were tested with Node.js 26.13.0. Run them in the project folder.

### Run the checks

```sh
node check.mjs
```

The checks cover map search, coin placement and saves, spending, eating and drinking, boat fares, travel, temple coverage, waterfalls, buildings, terrain, wall sliding, wheel clearance, graphics defaults, weather, block retention, pedestrian crossings, traffic braking, boarding, hull collisions, rowing, docking, gliders, foot contacts, sprint turns, jumping and riding. A successful run ends with `passed.`

### Build Pokhara.html

After changing the source, styles, textures, sound files or data, run this command to replace the standalone `Pokhara.html` with a fresh build. The first run needs internet access to download esbuild.

```sh
npx --yes esbuild@0.28.2 main.js --bundle --minify | node build.mjs
```

Open the rebuilt file directly to verify it works with the server stopped. If you want to replace the bundled OpenStreetMap or elevation data, follow [Refreshing the data](data/README.md#refreshing-the-data) before testing and rebuilding.
