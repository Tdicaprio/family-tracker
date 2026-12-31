# Family Tracker
A shared map of Anglesey and North Wales for choosing days out. Drag an avatar to a place to vote for it. It never uses anyone's real location.

Plain HTML, CSS and JavaScript, no build step. Serve this folder with any static host.

- `index.html`, `app.css`, `app.js`: the app
- `places.js`: the starter places. One line each
- `avatars.js`: stand-in avatars, drawn from a few small numbers. Swap `avatar()` for new art
- `store.js`: the only file that knows where family data is saved. Firebase when `config.js` is filled in, a Claude artifact's own database there, otherwise this one device
- `config.js`: your Firebase project's details. Not secret
- `firestore.rules`: paste into Firebase. Lets in only people holding the family link
- `vendor/firestore.js`: Firebase web SDK 13.5.1, bundled (Apache 2.0)
- `names.js`, `vector.json`: names, roads, railways and rivers, made by `art/vector.py`
- `tiles/`: the painted map, made by `art/control.py`, `art/map.py` (Blender's `bpy`) and `art/slice.py`

The family link ends in `#family=<code>`. That code is the key to the map, so never commit it. To change it, put a new code's SHA-256 (base64) in `firestore.rules`.

Credits: map data (c) OpenStreetMap contributors, ODbL, via Overture Maps Foundation (release 2026-12-16). Heights: Terrain Tiles on AWS. County outline: National Statistics and OS data (c) Crown copyright and database right. All artwork is original.
