# Reference Asset Checklist

What the reference image calls for vs. what exists. **No asset below is claimed as final art.**
"Procedural" = generated in code at runtime (no file shipped).

## Characters
| Asset | Needed | Current | Gap |
|---|---|---|---|
| Aaron model (rigged GLB) | stylised-realistic hero, red scarf, teal jacket, wrist Time Core | procedural rounded-primitive model, PBR cloth/skin materials | ❌ authored mesh, rig, face |
| Aaron animations | idle, run, jump, fall, land, shift, interact | procedural code animation | ❌ mocap/keyframed clips |
| Aerin / Kael / Nyra models + anims | per reference | none | ❌ |
| Portraits (HUD/select) | painted portraits | live 3D render of Aaron; placeholders for others | ❌ |

## Environments
| Asset | Current | Gap |
|---|---|---|
| Ancient Forest terrain/ruins | procedural geometry + procedural PBR textures (soil, grass, moss, rock, masonry, bark, leaf, metal) | scanned/authored texture sets, sculpted ruins |
| Trees | instanced procedural trunks (root flare) + displaced canopies | authored tree models with leaf cards |
| Grass | instanced wind-animated blades | ✓ adequate; LOD later |
| Sky | procedural gradient + sun + clouds shader, PMREM IBL | HDRI sky (CC0) optional |
| Regions 2–8 | palettes only | ❌ all |

## UI
| Asset | Current | Gap |
|---|---|---|
| Logo | CSS text logo | ❌ final logo artwork |
| Icons | Unicode glyphs + SVG app icon | ❌ icon set |
| Fonts | system serif/sans stacks | optional licensed display font |

## Audio
| Asset | Current | Gap |
|---|---|---|
| SFX (jump, land, shift, deny, checkpoint, solve, ui) | WebAudio-synthesised placeholders | ❌ recorded/licensed SFX |
| Music/ambience | synthesised pad | ❌ composed score |

## Store / publishing
| Asset | Gap |
|---|---|
| Android adaptive icon, splash | ✅ from the permanent logo |
| itch.io cover (630×500), screenshots | screenshots exist in `docs/screenshots/` (headless renders) |
| Google Play feature graphic (1024×500) | ❌ |
