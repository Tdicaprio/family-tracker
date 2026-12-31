// The starter places. Add one by copying a line: id, name, near, kind, lat, lon, rainy-day friendly, blurb.
const KINDS = {
  beach:   {name:'Beaches',        c:'#e08a00', g:'<path d="M4 19h16M12 19V7M5 11a7.5 7.5 0 0 1 14 0c-2-1.4-3.5-1.4-4.7 0-1.5-1.4-3.2-1.4-4.7 0C8.3 9.6 7 9.6 5 11Z"/>'},
  castle:  {name:'Castles',        c:'#7a4fc9', g:'<path d="M5 20V6h3v2.500h2.500V6h3v2.500H16V6h3v14h-4.500v-4a2.5 2.5 0 0 0-5 0v4Z"/>'},
  animals: {name:'Animals',        c:'#c2415c', g:'<path d="M12 12c-3 0-5 2.6-5 4.700C7 18.5 8.5 19 12 19s5-.5 5-2.300C17 14.6 15 12 12 12Z"/><circle cx="6" cy="11" r="1.3"/><circle cx="9.5" cy="7" r="1.3"/><circle cx="14.5" cy="7" r="1.3"/><circle cx="18" cy="11" r="1.3"/>'},
  thrills: {name:'Adventure',      c:'#d9432a', g:'<path d="M3 6l18 5M12 8.500V12M9 20l1-5 2-3 3 2 1 3M10 15l3 2v4"/>'},
  trains:  {name:'Trains',         c:'#1f5fbf', g:'<rect x="6" y="4" width="12" height="12" rx="3"/><path d="M6 11h12M9 13.500h.01M15 13.500h.01M8 16l-2 4M16 16l2 4M7 18.500h10"/>'},
  walks:   {name:'Walks and views',c:'#2c7a3f', g:'<path d="M3 19l6-11 4 7 2.5-4L21 19Z"/>'},
  explore: {name:'Explore',        c:'#0f7f8c', g:'<circle cx="12" cy="12" r="8"/><path d="M15.5 8.500l-2 5-5 2 2-5Z"/>'}
};
const PLACES = [
  // Anglesey
  ['south-stack','South Stack','Holyhead','walks',53.3068,-4.6995,0,'A white lighthouse on its own rock, hundreds of steps down the cliff, and seabirds nesting in spring and early summer.'],
  ['llanddwyn','Llanddwyn Island','Newborough','beach',53.1371,-4.4128,0,'A long sandy beach backed by forest, then a walk out to a tidal island with ruins and old lighthouses. Check the tide first.'],
  ['beaumaris','Beaumaris Castle','Beaumaris','castle',53.2648,-4.0897,0,'A moat, passages in the walls to explore, and the pier close by for crabbing.'],
  ['sea-zoo','Anglesey Sea Zoo','Brynsiencyn','animals',53.1638,-4.2790,1,'An aquarium of sea life from around Britain. Mostly under cover.'],
  ['pili-palas','Pili Palas','Menai Bridge','animals',53.2350,-4.1862,1,'A warm butterfly house, plus reptiles, farm animals and play areas.'],
  ['benllech','Benllech Beach','Benllech','beach',53.3180,-4.2171,0,'Wide golden sand and shallow water, with cafes right beside it. An easy one with little ones.'],
  ['rhosneigr','Rhosneigr','Rhosneigr','beach',53.2262,-4.5204,0,'Big beaches, rock pools and a village to wander. Popular for paddleboarding and kitesurfing.'],
  ['plas-newydd','Plas Newydd','Llanfairpwll','explore',53.2026,-4.2160,1,'A grand house on the Menai Strait with gardens, woods and views across to the mountains.'],
  ['llanfairpwll','Llanfairpwll sign','Llanfairpwll','explore',53.2212,-4.2099,0,'The station with the 58-letter name. A quick photo stop on the way to somewhere else.'],
  ['parys','Parys Mountain','Amlwch','walks',53.3853,-4.3487,0,'An old copper mine with orange, red and purple ground that looks like Mars.'],
  ['oriel-mon','Oriel Môn','Llangefni','explore',53.2633,-4.3121,1,'A museum and gallery about the island, with a cafe. A handy rainy-day stop.'],
  // Mainland
  ['caernarfon','Caernarfon Castle','Caernarfon','castle',53.1392,-4.2769,0,'Huge towers, wall walks and the harbour below. You can climb high enough to see Anglesey.'],
  ['conwy','Conwy Castle','Conwy','castle',53.2800,-3.8256,0,'Castle, town walls you can walk along, and the smallest house in Great Britain on the quay.'],
  ['penrhyn-castle','Penrhyn Castle','Bangor','castle',53.2259,-4.0946,1,'A 19th-century mansion built to look like a castle, with big grounds and a railway museum.'],
  ['harlech','Harlech Castle','Harlech','castle',52.8600,-4.1100,0,'A castle on a crag above the dunes, with a big beach a walk away.'],
  ['great-orme','Great Orme Tramway','Llandudno','trains',53.3273,-3.8356,0,'A cable-hauled tram up the headland, with wild goats at the top. It does not run in winter.'],
  ['llandudno-pier','Llandudno Pier','Llandudno','beach',53.3305,-3.8264,0,'A long Victorian pier with rides and stalls, and a promenade for ice cream.'],
  ['mountain-zoo','Welsh Mountain Zoo','Colwyn Bay','animals',53.2947,-3.7476,0,'Snow leopards, red pandas and sea lions on a hillside above the bay.'],
  ['greenwood','GreenWood Family Park','Y Felinheli','thrills',53.1808,-4.1947,0,'Woodland park with a people-powered roller coaster, slides, boats and den building.'],
  ['zip-quarry','Zip World Penrhyn Quarry','Bethesda','thrills',53.1684,-4.0636,0,'The very fast zip line over a quarry lake, and karts too. Check age, height and weight limits.'],
  ['slate-caverns','Slate Caverns, Llechwedd','Blaenau Ffestiniog','thrills',53.0049,-3.9400,1,'Underground tours, bouncy nets in a cavern and zip lines. Check age and height limits.'],
  ['snowdon-railway','Snowdon Mountain Railway','Llanberis','trains',53.1163,-4.1195,0,'A rack railway up Yr Wyddfa. Seasonal and weather dependent, so book ahead.'],
  ['ffestiniog','Ffestiniog Railway','Porthmadog','trains',52.9239,-4.1270,1,'Narrow-gauge steam trains from the harbour up into the mountains.'],
  ['portmeirion','Portmeirion','Penrhyndeudraeth','explore',52.9134,-4.0990,0,'A colourful Italian-style village on an estuary, with woods and a beach to explore.'],
  ['black-rock','Black Rock Sands','Morfa Bychan','beach',52.9129,-4.1742,0,'Miles of flat sand with caves and rock pools at one end.'],
  ['swallow-falls','Swallow Falls','Betws-y-Coed','walks',53.1028,-3.8457,0,'A big waterfall a few steps from the road, with Betws-y-Coed close by for lunch.'],
  ['aber-falls','Aber Falls','Abergwyngregyn','walks',53.2105,-3.9950,0,'A steady valley walk to a tall waterfall. Bring wellies.'],
  ['bala','Bala Lake','Bala','explore',52.8875,-3.6234,0,'The largest natural lake in Wales, with paddling, boats and a little lakeside railway.'],
  ['barmouth','Barmouth Beach','Barmouth','beach',52.7213,-4.0576,0,'A classic seaside town with a big beach and a long wooden bridge over the estuary.'],
  ['pontcysyllte','Pontcysyllte Aqueduct','Llangollen','explore',52.9702,-3.0878,0,'Walk or take a canal boat across the sky, high over the River Dee.'],
  ['erddig','Erddig','Wrexham','explore',53.0272,-3.0064,1,'A country house and gardens with a wooded den-building and play area.'],
  ['moel-famau','Moel Famau','Loggerheads','walks',53.1541,-3.2555,0,'A hill walk to a ruined tower, with views to Liverpool on a clear day.'],
  ['rhyl','Rhyl Beach','Rhyl','beach',53.3256,-3.4886,0,'A long sandy beach and promenade, with an indoor water park nearby.']
].map(([id,name,near,kind,lat,lon,rainy,blurb]) => ({id,name,near,kind,rainy:!!rainy,blurb,x:(lon+4.95)*600,y:(53.6-lat)*1000}));
