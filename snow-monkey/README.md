# Snow monkey

A cute young Japanese macaque sitting in the snow in its winter coat, holding a snowball. See [REFERENCES.md](REFERENCES.md) for the photographs behind it.

![The snow monkey, whole and close up](preview.jpg)

| File | Triangles | Use it for |
|---|---|---|
| `snow-monkey-high.glb` | 480,604 | Close-ups and renders |
| `snow-monkey-game.glb` | 134,420 | Games, when you can walk up to it |
| `snow-monkey-light.glb` | 40,715 | In the background, or VR |

Open `index.html` from a web server to turn it around and compare the three.

- **Size:** real metres, 39 cm tall sitting. It sits on Y = 0, faces +Z, and up is +Y.
- **Four separate objects:** `skin`, `coat`, `eyes` and `snowball`. Hide the snowball and its hands are empty. The coat is real geometry, thousands of small tapered locks of hair, so it needs no see-through textures.
- **The colours are vertex colours.** There are no texture files. In Unreal, the material has to read Vertex Color.
- **It is a still figure:** there is no skeleton, so it cannot move yet. The moving monkeys are in [`hot-spring`](../hot-spring).

## Changing it

`source/monkey.py` makes everything. It needs Python with numpy, scipy, scikit-image and fast-simplification.

```bash
python source/monkey.py . high game light
```

It takes about a minute. The pose is in `LIMB`, the overall size in `SCALE`, the face in `head()`, hair length and direction in `coat()`, and colours in `pelt()` and `skin_colour()`. If the triangle counts change, update `SIZES` in `index.html`.
