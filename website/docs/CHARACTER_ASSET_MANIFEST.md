# Character asset manifest

| Asset | Path | Source | Status |
|---|---|---|---|
| Nine portraits (512 px) | public/ui/portraits/<id>.jpg | cut from the full-body reference pictures (Nano Banana Pro through ElevenLabs, 2026-12-23) in game/branding/characters/ | ✅ |
| 15 skill icons + ruby (96 px, transparent) | public/ui/skills/*.png | gpt-image-2 4×4 sheet, gen fYQyNXC8b2Zf0jfoEOWE, sliced with circular masks | ✅ |
| Nine 3D models | public/models/characters/<id>.glb | Meshy (327 credits, 2026-12-23), see game/docs/ASSET_MANIFEST.md | ✅ rigged; idle, walk, run, jump, talk |
| Voice lines | public/audio/characters/<id>/<id>_<key>.mp3 | ElevenLabs eleven_v4 (2,351.5 credits) — see ELEVENLABS_VOICE_GUIDE.md | ✅ 75 clips for the five new characters; original four not recorded |

Credits for the earlier portraits and the skill icons (flow pQ4m0hsXYUDwwNbBbiAy): 5 × ~169 + ~164 ≈ **1,008 ElevenLabs credits**.
All images are AI-generated.
