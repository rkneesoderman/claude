// One style per line. Flat styles:
// name | light sq | dark sq | white piece | black piece | piece set | finish | square texture | frame | page | square shape
// Sets: st staunton, soft rounded, cut angular, geo shapes, pix pixels, disc/shogi/shield/tile emblem on a token, let letter,
//       card, pips, doodle, move, word, rings
// Shapes: (blank) plain, g gaps, r rounded, o circles
const GROUPS = {
Classic: `
Tournament green|#eeeed2|#6f9350|#ffffff|#25231f|st|flat||#3d4a31|#2c3527|
Ebony and ivory|#fbf5e4|#2c2724|#fffaf0|#181412|st|double||#a98a4f|#efe6d0|
Rosewood|#efc9a0|#76291f|#fbe8cb|#2a0d0b|st|wood|grain|#3f120e|#5b1f18|
Newspaper diagram|#ffffff|#ffffff|#ffffff|#111111|st|flat|hatch|#111111|#f3f2ee|
Red and black|#c9281f|#1d1a1a|#fff2de|#0c0b0b|disc|double||#5e130f|#2a0807|`,
Materials: `
Carrara marble|#f6f6f4|#8d959c|#ffffff|#30363c|st|gloss|marble|#c8ccce|#e4e6e6|
Copper plate|#f0b48a|#9a4a24|#ffe4cf|#3a170a|cut|gem|brush|#5e2a13|#2b1109|
Leather bound|#d9a066|#6d3319|#ffe8c4|#2b120a|shield|emboss|noise|#40190c|#54240f|r
Stained glass|#ffd257|#1c63b7|#fff6d5|#8c1020|cut|double|facet|#15151b|#26262f|g
Cut glass|#e6f6fa|#7cc0d4|#ffffff|#0f5570|cut|gem||#cdeaf2|#0e6480|g`,
Outdoors: `
Desert noon|#ffe0a3|#e08d45|#fffaf0|#7a2d18|cut|split|wave|#b35c2a|#ffc979|
Deep sea|#5fb9c9|#0e4b6e|#f0fbff|#052338|soft|gloss|wave|#083651|#041e30|
Cherry blossom|#fff4f6|#f4a9bd|#ffffff|#7c2545|soft|flat|petal|#d9718f|#fbd9e1|r
Volcano|#7c6a66|#2b2222|#ffb14a|#120c0c|cut|double|crack|#d8401c|#3b0f0a|
River pebbles|#d9d4c7|#8c9a97|#fffdf5|#2e3b3b|soft|split|noise|#5e6a66|#b9c4bd|o`,
Food: `
Chocolate box|#f3ddc0|#5a2f1b|#fff3df|#2c130a|st|gloss|bevel|#3a1a0e|#c98f5d|g
Mint choc chip|#d8f5e3|#7fcfa8|#ffffff|#3b2015|soft|gloss|chip|#4f2b1c|#b7ead0|r
Watermelon|#ff8a8f|#2f8f4e|#fff5ee|#17211a|soft|flat|chip|#1f6a38|#f4515e|
Blueberry pancakes|#f8dfae|#c98b42|#fffaf0|#2f3a80|disc|gloss|noise|#8a5823|#5563ae|o
Sushi counter|#fffdf6|#27473a|#ffffff|#e4572e|shogi|flat|stripe|#14261f|#d8c49a|g
Hot sauce|#ffb347|#d62912|#fff4d6|#4b0a05|shield|split|zig|#8f1408|#f04a1d|`,
Toys: `
Wooden blocks|#f8dfb8|#e5a35c|#4aa3a2|#a8324a|geo|wood|grain|#c98240|#fbeed8|r
Googly eyes|#fff0b8|#ff9b54|#ffffff|#5a2ca0|soft|face|dots|#e8643c|#66c7c4|r
Sticker sheet|#e4f3ff|#a9d3f7|#ffe04a|#d02c74|st|sticker|dots|#ffffff|#5b9be0|r
Marbles|#dfe5d8|#96a88d|#fff2c4|#3a1c71|disc|gloss||#5f7257|#b8c6ae|o
Magnet letters|#fafafa|#b8d8f0|#ffc928|#c3202f|let|gloss||#3077b8|#e3edf4|
Felt puppets|#f7d6d0|#7fb09a|#fff7ea|#7b2d42|soft|face|stitch|#4f7e6a|#eab6ad|r
Playing cards|#2f8a57|#1f6b42|#c8202f|#17171b|card|flat|noise|#5b2f16|#123d28|
Dominoes|#f4d9ae|#d99f5c|#fffdf6|#1d1f24|pips|flat|grain|#7a3f1c|#3c7f8c|r`,
Screens: `
Eight bit|#a8e05f|#3f8f3a|#ffffff|#1b2440|pix|flat||#1b2440|#5b7fd8|
Handheld|#c4cf6a|#8b9a3c|#edf3b4|#22330f|pix|flat|scan|#5f6b2a|#8f8d86|
Neon arcade|#2a1548|#160a2b|#3df5ff|#ff3fa4|st|neon|gridl|#5a2ba0|#0c0518|
Green terminal|#0d2a18|#04120a|#a5ffc2|#1fae57|pix|neon|scan|#1fae57|#020b05|
Blueprint|#2f66b3|#1f4e94|#ffffff|#0b2347|cut|double|gridl|#bcd6f7|#173d77|
Vaporwave|#ffb8e6|#7f6bdc|#ffffff|#2a1160|st|split|scan|#3de0dc|#f58cc9|
Radar|#1d4a45|#0c2a29|#d6fff2|#ff8a3d|disc|neon|ring|#2c7a70|#061a1a|
Desktop 1995|#ffffff|#008080|#ffffff|#000080|pix|flat||#c0c0c0|#008080|`,
Art: `
Bauhaus|#f5ead6|#e2382b|#ffffff|#1d1d1b|geo|flat||#1d1d1b|#f2b51d|
Pop dots|#fff36d|#ff5fa2|#ffffff|#10236b|st|sticker|dots|#10236b|#38c4f2|
Ink wash|#faf8f1|#b9b8b2|#ffffff|#1c1c1e|soft|split|marble|#58585a|#eeebe0|
Woodblock wave|#f2e6c9|#2d5f86|#fffaf0|#132c47|cut|hatch|wave|#132c47|#d9c79c|
Art deco|#f4e3b5|#12484a|#fff4cf|#071f20|cut|double|fan|#c99a3a|#0a3032|
Op art|#ffffff|#111111|#ffffff|#e01b24|geo|double|ring|#e01b24|#ffffff|
Memphis|#c9f2ea|#ff9eb5|#fff04d|#28307c|geo|hatch|zig|#28307c|#ffd84a|r
Chalkboard|#4c6b60|#2f4b42|#ffffff|#13211c|st|hatch|noise|#a9713c|#263e36|
Pencil doodle|#ffffff|#eef1f6|#ffffff|#3c4a63|doodle|flat|scrib|#f3d65b|#fbfaf4|
Move diagrams|#e8ecf1|#c3ccd6|#ffffff|#14213d|move|flat||#14213d|#fca311|g
Big words|#ffe8d6|#ff7f51|#ffffff|#4a1942|word|flat||#4a1942|#ce4257|
Target rings|#e7f0ff|#9db8e8|#ff4d3d|#1c2f7a|rings|flat||#1c2f7a|#ffd23f|o`,
Craft: `
Cross stitch|#fbf6ea|#cf5a5a|#ffffff|#28406b|pix|flat|weave|#b08a58|#efe3c8|
Denim|#9dbbdc|#2f4e7c|#fff1d0|#141f36|tile|flat|weave|#b8752e|#22395c|r
Tartan|#d94b3d|#1e4a36|#fff1c9|#0c1a24|shield|double|plaid|#0c1a24|#8f1f1a|
Origami|#fdf1e4|#f08a6b|#ffffff|#28596b|cut|gem|facet|#d2603f|#f8cdb8|
Delft tiles|#ffffff|#dce9f7|#ffffff|#1c4da0|tile|double|petal|#1c4da0|#2c66bd|g
Wax seals|#f4ead5|#d8c39a|#d9a93f|#9c1524|disc|emboss|noise|#7d6438|#e7d6b1|
Knitwear|#fdf4ec|#c23a48|#ffffff|#1f3a32|soft|hatch|knit|#1f3a32|#e9d8c9|`,
Legends: `
Dragon hoard|#ffd766|#a8651a|#fff7d0|#5c0f12|shield|gem|scale|#5a2c0b|#7d1418|
Roman floor|#efe4d0|#a33c2c|#fffaf0|#2b2524|tile|split|tess|#5f5146|#d5c2a4|
Shogi hall|#f0cf8c|#dcaf62|#fff0c9|#4a2410|shogi|flat|gridl|#8f5f28|#3f4a35|
Viking longship|#c7b08c|#59666b|#fbf1da|#7a1f1a|shield|wood|grain|#33291f|#2f4450|
Alien garden|#c9ff70|#6a3fc0|#f5ffe0|#2a0f5c|soft|face|bubble|#30d5a8|#1f0d45|o`,
};
// 3D boards: name | light sq | dark sq | white | black | piece set | piece material | board shape:material | frame | page | extra
const BOARDS_3D = `
Marble hall|#f4f1ea|#4d625c|#fbf8f1|#2a2f33|lathe|marble|slab:marble|#8a6a3c|#2c4a44
Walnut parlour|#e3bd85|#8a5230|#f3d9a8|#4a2411|lathe|wood|slab:wood|#5a3018|#d8c3a0
Silver and gold|#4b4d57|#1a1a20|#eef2f6|#e09a1a|lathe|metal|slab:plastic|#0f0f13|#6a1630
Crystal cabinet|#e4f6fa|#5fa9c0|#ffffff|#1560b0|lathe|glass|tiles:plastic|#123f55|#7cc4d6
Jelly 3D|#fff2e6|#ffb3c7|#ffae00|#7a1fc4|lathe|jelly|tiles:plastic|#ffffff|#ff6f91
Voxel valley|#a5dc6a|#5fa63c|#f7f3ea|#3b3f8f|voxel|matte|steps:matte|#8a5a34|#7cc7f0
Toy bricks|#ffd21f|#d8231f|#ffffff|#1650b8|brick|plastic|stud:plastic|#1f9e4b|#a9d8ff
City blocks|#c9ccd1|#6d747e|#f6e6c4|#33415e|city|matte|slab:matte|#2f343b|#f0a56b
Planets|#5163b8|#232a66|#ffd98a|#a24cf0|planet|plastic|discs:plastic|#0a0f2a|#070a1f|stars
Robots|#e7ecef|#8fa3ad|#f4f6f8|#e2572b|robot|plastic|tiles:plastic|#39464e|#ffcf3f
Forest clearing|#c3e085|#84b551|#f3b53a|#1f6b45|tree|matte|hills:matte|#6a4426|#cfe8d8
Snowmen|#ffffff|#a9cfe8|#ffffff|#4f86d0|snow|matte|hills:matte|#8fb9d8|#274b7c
Bakery|#fff3e0|#f7a8bd|#fff0cc|#6b3420|cake|plastic|slab:plastic|#d9819a|#8fd3c4
Launch pad|#d9dde2|#8d96a3|#ffffff|#d0342c|rocket|plastic|tiles:plastic|#4b535e|#1d3f8f
Canyon|#f4b57a|#d0693a|#fff0d8|#6a2745|low|rock|steps:rock|#8f3f22|#ffd9a6
Neon tubes|#1b1040|#0c0722|#2df0ff|#ff2fa0|low|neon|slab:plastic|#7a3cff|#06030f|neon
Plasticine|#ffe27a|#ff9a62|#3fb9b1|#c2386b|fat|clay|tiles:clay|#5a7de0|#f5efe2
Solid geometry|#f5ead6|#e2b93b|#ffffff|#c9302c|solid|matte|slab:matte|#1d1d1b|#2456a6
Gingerbread|#fbe9d0|#cfe3d2|#f0a85a|#7a3d1a|cookie|matte|slab:matte|#b5362f|#2f6b4f
Nuts and bolts|#c9ced4|#767e87|#eef1f4|#c8692f|bolt|metal|slab:metal|#2b2f34|#f2b705
Ice palace|#f2fbff|#8fcbe8|#e8fbff|#1f56c4|crystal|glass|discs:plastic|#ffffff|#3a83b8
Stone garden|#efe6d2|#cdbf9f|#f4f1ea|#50575b|stack|rock|slab:rock|#7b6a50|#9db39a
Rubber ducks|#d8f6ff|#6fcfe9|#ffd21f|#9a55e0|duck|plastic|tiles:plastic|#ffffff|#1d93b8
Mushroom ring|#cfe0a0|#8fb26a|#fff3e0|#d02c2c|mush|plastic|hills:matte|#5c4a30|#31503a
Castle court|#d8cfba|#9b917c|#f6ecd4|#5f6680|castle|matte|steps:rock|#6b6250|#8fc0e8`;
// Pieces drawn as objects (objects.js): name | light sq | dark sq | white | black | set | frame | page | square shape
const OBJECT_SETS = `
Animal parade|#f4e2a8|#8fb55a|#fff3d9|#6b3a1f|animals|#5a3a1e|#3f7a4d|
Under the sea|#9fe3e0|#2b9fb5|#fff0dc|#d3355a|sea|#12506b|#0b3f5c|r
Halloween night|#f0a13a|#6a4a94|#fdf6e4|#2a1b3d|spooky|#1c1029|#120a1e|
Flower bed|#e4f0b8|#a9825a|#fff4f8|#a02468|garden|#6b4a2c|#7fb55c|r
Weather map|#e8f4fc|#8fc3ea|#fff3b0|#28406e|weather|#ffffff|#3f86c6|o
Hat shop|#f8e6dc|#c9a3b8|#fffaf0|#46274f|hats|#7a4260|#e9c8b8|g
Fruit bowl|#fffbe8|#ffd98c|#ffe9a0|#c8264a|fruit|#e58a2c|#ff9f6b|r
Rush hour|#c8cdd2|#7c848c|#ffd21f|#1f58b8|traffic|#2f343a|#e8543f|
Sweet shop|#fff5fa|#ffc2dc|#fff0c4|#8a2f8f|sweets|#ff6fae|#a4e3dc|r
Bug hunt|#dff0a0|#8cc04a|#fff2c0|#a3281f|bugs|#4a6b22|#c8b06a|
Music room|#f3e3cc|#b5714a|#fff6e4|#20405e|music|#3a1f16|#8f2f2a|
Royal cats|#fbe8d4|#e8a87c|#fff6ea|#4a4453|cats|#a5503c|#5aa7a0|r
Potion shelf|#cbb9e0|#7458a0|#ff9a2e|#1fa05a|potions|#3b2558|#241638|g
Toolbox|#ffe08a|#f0a020|#f1f4f6|#a3222a|toolbox|#3a4148|#4a6378|`;
const KEYS = 'name,light,dark,w,b,set,fin,pat,frame,page,shape'.split(',');
const STYLES = [{ name: 'Jelly', light: '#fdf3ea', dark: '#8fd6cf', w: '#ffb400', b: '#d3114f', set: 'jelly', fin: 'jelly', pat: '', frame: '#ffffff', page: '#0f7a74', shape: 'r', group: 'Jelly' }];
const rows = t => t.trim().split('\n').map(r => r.split('|'));
for (const [name, light, dark, w, b, set, mat, board, frame, page, extra] of rows(BOARDS_3D))
  STYLES.push({ name, light, dark, w, b, set: 'st', fin: 'split', pat: '', frame, page, shape: '', group: '3D', d3: { set, mat, board, extra } });
for (const [name, light, dark, w, b, set, frame, page, shape] of rows(OBJECT_SETS))
  STYLES.push({ name, light, dark, w, b, set: 'obj', fin: set, pat: '', frame, page, shape, group: 'Objects' });
for (const [group, t] of Object.entries(GROUPS))
  for (const v of rows(t)) STYLES.push({ ...Object.fromEntries(KEYS.map((k, i) => [k, v[i] || ''])), group });
STYLES.forEach(s => s.id = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
