// One style per line:
// name | light sq | dark sq | white piece | black piece | piece set | finish | square texture | frame | page | square shape
// Sets: st staunton, soft rounded, cut angular, geo shapes, pix pixels, disc/shogi/shield/tile emblem on a token, let letter on a token
// Shapes: (blank) plain, g gaps, r rounded, o circles
const GROUPS = {
Classic: `
Tournament green|#eeeed2|#6f9350|#ffffff|#25231f|st|flat||#3d4a31|#2c3527|
Walnut and maple|#ecd0a0|#8f5a35|#f8ead0|#2f1a10|st|gloss|grain|#4d2a17|#24140c|
Club brown|#f0d9b5|#b58863|#ffffff|#1f1a17|st|flat||#7a5538|#f5e9d8|
Ebony and ivory|#fbf5e4|#2c2724|#fffaf0|#181412|st|double||#a98a4f|#efe6d0|
Rosewood|#efc9a0|#76291f|#fbe8cb|#2a0d0b|st|wood|grain|#3f120e|#5b1f18|
Newspaper diagram|#ffffff|#ffffff|#ffffff|#111111|st|flat|hatch|#111111|#f3f2ee|
Blue vinyl|#e9eef5|#3f6fa8|#ffffff|#15202e|st|flat||#24466f|#dbe5f0|
Coffee house|#e8d7bd|#6b4a36|#fff6e6|#33211a|soft|gloss|noise|#2f1e16|#c9a77f|
Grandmaster grey|#dfe1e3|#7d858d|#ffffff|#1b1e21|st|split||#3a4046|#c3c8cc|
Red and black|#c9281f|#1d1a1a|#fff2de|#0c0b0b|disc|double||#5e130f|#2a0807|`,
Materials: `
Carrara marble|#f6f6f4|#8d959c|#ffffff|#30363c|st|gloss|marble|#c8ccce|#e4e6e6|
Green onyx|#dcead9|#1f6b4f|#f4fff2|#0b2e22|st|glass|marble|#0f3d2d|#0a2a20|
Brushed steel|#d5dade|#7f8a93|#f7f9fa|#23292e|cut|split|brush|#4b545b|#a9b2b9|
Copper plate|#f0b48a|#9a4a24|#ffe4cf|#3a170a|cut|gem|brush|#5e2a13|#2b1109|
Terracotta|#efc3a1|#c0603a|#fff0e2|#5a2413|soft|flat|noise|#8a3d22|#f6dcc6|r
Poured concrete|#d2d0cb|#8f8d88|#f7f6f3|#33322f|geo|emboss|noise|#6a6863|#b5b3ae|g
Cut glass|#e6f6fa|#7cc0d4|#ffffff|#0f5570|cut|gem||#cdeaf2|#0e6480|g
Cork board|#e4bd8a|#b98248|#fff3df|#4a2c12|disc|flat|noise|#7d5026|#efd6b1|
Leather bound|#d9a066|#6d3319|#ffe8c4|#2b120a|shield|emboss|noise|#40190c|#54240f|r
Stained glass|#ffd257|#1c63b7|#fff6d5|#8c1020|cut|double|facet|#15151b|#26262f|g`,
Outdoors: `
Rainforest|#c7dd8a|#2f6b3a|#fcffe5|#12301c|soft|split|leaf|#1d3f25|#0f2a19|r
Desert noon|#ffe0a3|#e08d45|#fffaf0|#7a2d18|cut|split|wave|#b35c2a|#ffc979|
Deep sea|#5fb9c9|#0e4b6e|#f0fbff|#052338|soft|gloss|wave|#083651|#041e30|
Glacier|#f4fcff|#a5d4ea|#ffffff|#22618a|cut|gem|facet|#d8f0fa|#5da5c9|
Autumn leaves|#f6c65b|#b8431f|#fff5d6|#4c170f|st|split|leaf|#7a2914|#e58a2c|r
Cherry blossom|#fff4f6|#f4a9bd|#ffffff|#7c2545|soft|flat|petal|#d9718f|#fbd9e1|r
Volcano|#7c6a66|#2b2222|#ffb14a|#120c0c|cut|double|crack|#d8401c|#3b0f0a|
River pebbles|#d9d4c7|#8c9a97|#fffdf5|#2e3b3b|soft|split|noise|#5e6a66|#b9c4bd|o
Lavender field|#efe6fa|#9a7cc7|#ffffff|#38215f|soft|flat|stripe|#6c4d9c|#d6c3ee|
Thunderstorm|#a7b2c2|#46536b|#fff6b8|#141a28|st|double|rain|#2a3447|#1c2331|`,
Food: `
Chocolate box|#f3ddc0|#5a2f1b|#fff3df|#2c130a|st|gloss|bevel|#3a1a0e|#c98f5d|g
Mint choc chip|#d8f5e3|#7fcfa8|#ffffff|#3b2015|soft|gloss|chip|#4f2b1c|#b7ead0|r
Watermelon|#ff8a8f|#2f8f4e|#fff5ee|#17211a|soft|flat|chip|#1f6a38|#f4515e|
Lemon tart|#fff7c9|#ffd83d|#ffffff|#8a5200|geo|gloss||#e0a22a|#fff0a0|r
Blueberry pancakes|#f8dfae|#c98b42|#fffaf0|#2f3a80|disc|gloss|noise|#8a5823|#5563ae|o
Sushi counter|#fffdf6|#27473a|#ffffff|#e4572e|shogi|flat|stripe|#14261f|#d8c49a|g
Waffle|#f4c778|#d1923f|#fff4d9|#6a3410|soft|split|bevel|#a5682a|#7d2b22|r
Neapolitan|#fff1d2|#f29aae|#fffaf0|#5c301f|soft|gloss|stripe|#6d3b27|#f8c5cf|
Pea soup|#dbe08c|#8f9f3a|#fdfde8|#374011|disc|double|dots|#5c6a1f|#c1ca62|o
Hot sauce|#ffb347|#d62912|#fff4d6|#4b0a05|shield|split|zig|#8f1408|#f04a1d|`,
Toys: `
Building bricks|#ffd500|#d3121b|#ffffff|#14347e|geo|gloss|stud|#0f56a8|#2d8bd6|g
Wooden blocks|#f8dfb8|#e5a35c|#4aa3a2|#a8324a|geo|wood|grain|#c98240|#fbeed8|r
Googly eyes|#fff0b8|#ff9b54|#ffffff|#5a2ca0|soft|face|dots|#e8643c|#66c7c4|r
Paper cutouts|#ffeccf|#f29f8c|#ffffff|#27476e|soft|sticker||#d5685a|#8fc4c0|
Sticker sheet|#e4f3ff|#a9d3f7|#ffe04a|#d02c74|st|sticker|dots|#ffffff|#5b9be0|r
Bath time|#e8faff|#8fdcf0|#ffd93b|#0f5c94|soft|face|bubble|#ffffff|#36b1d6|o
Marbles|#dfe5d8|#96a88d|#fff2c4|#3a1c71|disc|gloss||#5f7257|#b8c6ae|o
Pinball|#ffe9a8|#e23d56|#ffffff|#1a2c70|disc|double|zig|#1a2c70|#27a3a8|
Felt puppets|#f7d6d0|#7fb09a|#fff7ea|#7b2d42|soft|face|stitch|#4f7e6a|#eab6ad|r
Magnet letters|#fafafa|#b8d8f0|#ffc928|#c3202f|let|gloss||#3077b8|#e3edf4|`,
Screens: `
Eight bit|#a8e05f|#3f8f3a|#ffffff|#1b2440|pix|flat||#1b2440|#5b7fd8|
Handheld|#c4cf6a|#8b9a3c|#edf3b4|#22330f|pix|flat|scan|#5f6b2a|#8f8d86|
Neon arcade|#2a1548|#160a2b|#3df5ff|#ff3fa4|st|neon|gridl|#5a2ba0|#0c0518|
Green terminal|#0d2a18|#04120a|#a5ffc2|#1fae57|pix|neon|scan|#1fae57|#020b05|
Blueprint|#2f66b3|#1f4e94|#ffffff|#0b2347|cut|double|gridl|#bcd6f7|#173d77|
Vaporwave|#ffb8e6|#7f6bdc|#ffffff|#2a1160|st|split|scan|#3de0dc|#f58cc9|
Dark mode|#565b64|#33373e|#f4f5f7|#0e1013|st|flat||#23262b|#17191c|r
Low battery|#3a3a3a|#1c1c1c|#ffffff|#e0382c|geo|neon||#e0382c|#0a0a0a|g
Radar|#1d4a45|#0c2a29|#d6fff2|#ff8a3d|disc|neon|ring|#2c7a70|#061a1a|
Desktop 1995|#ffffff|#008080|#ffffff|#000080|pix|flat||#c0c0c0|#008080|`,
Art: `
Bauhaus|#f5ead6|#e2382b|#ffffff|#1d1d1b|geo|flat||#1d1d1b|#f2b51d|
Primary grid|#ffffff|#f7d117|#ffffff|#1546a0|geo|double||#111111|#d8231f|g
Pop dots|#fff36d|#ff5fa2|#ffffff|#10236b|st|sticker|dots|#10236b|#38c4f2|
Ink wash|#faf8f1|#b9b8b2|#ffffff|#1c1c1e|soft|split|marble|#58585a|#eeebe0|
Woodblock wave|#f2e6c9|#2d5f86|#fffaf0|#132c47|cut|hatch|wave|#132c47|#d9c79c|
Art deco|#f4e3b5|#12484a|#fff4cf|#071f20|cut|double|fan|#c99a3a|#0a3032|
Op art|#ffffff|#111111|#ffffff|#e01b24|geo|double|ring|#e01b24|#ffffff|
Memphis|#c9f2ea|#ff9eb5|#fff04d|#28307c|geo|hatch|zig|#28307c|#ffd84a|r
Chalkboard|#4c6b60|#2f4b42|#ffffff|#13211c|st|hatch|noise|#a9713c|#263e36|
Riso print|#ffe9e3|#ff665e|#fffdf8|#1f4fd8|soft|dots|dots|#1f4fd8|#ffd9cf|`,
Craft: `
Patchwork quilt|#fbe3cf|#6f93b8|#fffaf2|#8c2f39|shield|flat|stitch|#8c2f39|#e9bfa3|r
Cross stitch|#fbf6ea|#cf5a5a|#ffffff|#28406b|pix|flat|weave|#b08a58|#efe3c8|
Denim|#9dbbdc|#2f4e7c|#fff1d0|#141f36|tile|flat|weave|#b8752e|#22395c|r
Tartan|#d94b3d|#1e4a36|#fff1c9|#0c1a24|shield|double|plaid|#0c1a24|#8f1f1a|
Origami|#fdf1e4|#f08a6b|#ffffff|#28596b|cut|gem|facet|#d2603f|#f8cdb8|
Mosaic|#f0e6d2|#3a8f96|#fffaf0|#8a3218|cut|flat|tess|#d9a441|#1e5a60|g
Batik|#f3dfb4|#23437c|#fff6df|#6a1d1d|soft|dots|petal|#101f42|#c98a37|
Knitwear|#fdf4ec|#c23a48|#ffffff|#1f3a32|soft|hatch|knit|#1f3a32|#e9d8c9|
Delft tiles|#ffffff|#dce9f7|#ffffff|#1c4da0|tile|double|petal|#1c4da0|#2c66bd|g
Wax seals|#f4ead5|#d8c39a|#d9a93f|#9c1524|disc|emboss|noise|#7d6438|#e7d6b1|`,
Legends: `
Round table|#d8cdb8|#7a7266|#f3f5f7|#5c1220|shield|split|noise|#3e3932|#56202b|
Dragon hoard|#ffd766|#a8651a|#fff7d0|#5c0f12|shield|gem|scale|#5a2c0b|#7d1418|
Pharaoh|#f7dc9a|#1e7f8c|#fff3cf|#17254f|cut|double|stripe|#17254f|#d79f3a|
Roman floor|#efe4d0|#a33c2c|#fffaf0|#2b2524|tile|split|tess|#5f5146|#d5c2a4|
Shogi hall|#f0cf8c|#dcaf62|#fff0c9|#4a2410|shogi|flat|gridl|#8f5f28|#3f4a35|
Haunted manor|#8f8aa3|#3c3551|#e9ffe2|#120e1c|soft|face|crack|#241d35|#1a1428|
Viking longship|#c7b08c|#59666b|#fbf1da|#7a1f1a|shield|wood|grain|#33291f|#2f4450|
Moon base|#e6e6ea|#a3a5b0|#ffffff|#23376b|geo|gloss|crater|#5b5e6e|#0c0f1d|r
Pirate map|#f3dcae|#cfa468|#fff6df|#47230f|st|hatch|crack|#7c4b22|#a36a35|
Alien garden|#c9ff70|#6a3fc0|#f5ffe0|#2a0f5c|soft|face|bubble|#30d5a8|#1f0d45|o`,
Colour: `
All white|#ffffff|#eeeeee|#ffffff|#5a5a5a|st|emboss||#f7f7f7|#ffffff|
All black|#3a3a3a|#232323|#c4c4c4|#050505|st|flat||#0d0d0d|#111111|
Tangerine|#ffd9a8|#ff8a1f|#ffffff|#6b2500|soft|flat||#d95f00|#ffa94d|r
Bubblegum|#ffe0f0|#ff8cc6|#ffffff|#8f1260|soft|gloss||#e8479f|#ffc2e0|o
Cobalt|#c9d8ff|#2b50e0|#ffffff|#0a1548|cut|split||#12279a|#1b3bc4|
Mustard and plum|#f0c542|#7a3560|#fff7d8|#2f0f26|st|split||#4d1c3b|#d9a520|
Teal and coral|#ffd1c4|#1f8a8a|#fffaf6|#0a3a40|geo|split||#ff7b61|#0f6068|r
Pastel pick and mix|#fde7f3|#bfe3f2|#ffffff|#6a5aa8|soft|sticker|rain2|#d6c8f0|#fdf3c8|r
Sunset fade|#ffcf8a|#e8577e|#fff6e4|#4a1258|st|gloss|fade|#7d2468|#f58a5c|
Signal flags|#ffffff|#0b5fc0|#ffe11a|#cf1022|tile|double|split2|#0b2f66|#ffe11a|g`,
};
const KEYS = 'name,light,dark,w,b,set,fin,pat,frame,page,shape'.split(',');
const STYLES = [{ name: 'Jelly', light: '#fdf3ea', dark: '#8fd6cf', w: '#ffb400', b: '#d3114f', set: 'jelly', fin: 'jelly', pat: '', frame: '#ffffff', page: '#0f7a74', shape: 'r', group: 'Jelly' }];
for (const [group, rows] of Object.entries(GROUPS))
  for (const row of rows.trim().split('\n')) {
    const v = row.split('|');
    STYLES.push({ ...Object.fromEntries(KEYS.map((k, i) => [k, v[i] || ''])), group });
  }
STYLES.forEach(s => s.id = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
