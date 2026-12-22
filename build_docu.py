"""JSON-driven Full-Screen Dark Documentary builder (real video/photo + Kokoro + Whisper + Remotion)."""
import argparse
import hashlib
import importlib.util
import json
import math
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from contextlib import contextmanager
from pathlib import Path

import numpy as np
import soundfile as sf

import make_video as mv

ROOT = Path(__file__).parent
DOCU_DIR = ROOT / "public" / "docu"
MEDIA_DIR = DOCU_DIR / "media"
MEDIA_DIR.mkdir(parents=True, exist_ok=True)
_MEDIA_IDS_PATH = MEDIA_DIR / ".media_ids.json"
_LAST_STYLE_PATH = DOCU_DIR / ".last_video_style.json"
EDIT_STYLES = ("logically_hybrid", "vox_paper", "cinema_split", "noir_dossier")
MEDIA_FPS = int(os.environ.get("DOCU_FPS", "30"))
MEDIA_WIDTH = int(os.environ.get("DOCU_MEDIA_WIDTH", "1280"))
MEDIA_HEIGHT = int(os.environ.get("DOCU_MEDIA_HEIGHT", "720"))
CLIP_SECONDS = int(os.environ.get("PIXABAY_CLIP_SECONDS", "18"))
HEADERS = {"User-Agent": "DocuEngineBuilder/1.0 (local-dev)"}

VOICE_PRESETS = {
    "noir_deep": "voices/my_voices_01.mp3",
    "v1": "voices/my_voices_01.mp3",
    "voice1": "voices/my_voices_01.mp3",
    "investigator_crisp": "voices/my_voices_02.mp3",
    "v2": "voices/my_voices_02.mp3",
    "voice2": "voices/my_voices_02.mp3",
    "vip1": "voices/voice_vip1.mp3",
}


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:48]


def _load_media_ids() -> dict[str, str]:
    try:
        data = json.loads(_MEDIA_IDS_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _save_media_ids(media_ids: dict[str, str]) -> None:
    try:
        _MEDIA_IDS_PATH.write_text(json.dumps(media_ids, indent=2, sort_keys=True), encoding="utf-8")
    except Exception as e:
        print(f"  [warn] failed saving {_MEDIA_IDS_PATH.name}: {e}")


def fetch_wikimedia_image(
    query: str,
    dest: Path,
    used_ids: set[str] | None = None,
    media_ids: dict[str, str] | None = None,
) -> bool:
    if dest.exists() and dest.stat().st_size > 20000:
        asset_id = (media_ids or {}).get(dest.name) or f"file:{dest.name}"
        if used_ids is None or asset_id not in used_ids:
            if used_ids is not None:
                used_ids.add(asset_id)
            return True
    api = (
        "https://commons.wikimedia.org/w/api.php?action=query&generator=search"
        f"&gsrnamespace=6&gsrsearch={urllib.parse.quote(query)}&gsrlimit=15"
        "&prop=imageinfo&iiprop=url|mime&iiurlwidth=1920&format=json"
    )
    try:
        data = json.loads(urllib.request.urlopen(urllib.request.Request(api, headers=HEADERS), timeout=15).read().decode("utf-8"))
        pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
        for p in pages:
            info = (p.get("imageinfo") or [{}])[0]
            mime = info.get("mime", "")
            img_url = info.get("thumburl") or info.get("url")
            if not img_url or mime not in ("image/jpeg", "image/png"):
                continue
            asset_id = f"wikimedia:{p.get('pageid') or img_url}"
            if used_ids is not None and asset_id in used_ids:
                continue
            raw = urllib.request.urlopen(urllib.request.Request(img_url, headers=HEADERS), timeout=20).read()
            if len(raw) > 20000:
                dest.write_bytes(raw)
                if used_ids is not None:
                    used_ids.add(asset_id)
                if media_ids is not None:
                    media_ids[dest.name] = asset_id
                print(f"  [image] {dest.name} ({len(raw) // 1024} KB)")
                return True
    except Exception as e:
        print(f"  [warn] image fetch failed for {query!r}: {e}")
    return False


def _normalize_video_clip(raw_path: Path, dest: Path, start_sec: int = 0) -> bool:
    """Trim, loop to CLIP_SECONDS, strip audio, and normalize to H.264 MP4 for DocuEngine."""
    for ss in dict.fromkeys((str(start_sec), "0")):
        try:
            cmd = [
                mv.FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
                "-ss", ss, "-stream_loop", "-1", "-i", str(raw_path),
                "-t", str(CLIP_SECONDS),
                "-vf", f"scale={MEDIA_WIDTH}:{MEDIA_HEIGHT}:force_original_aspect_ratio=increase,crop={MEDIA_WIDTH}:{MEDIA_HEIGHT}",
                "-r", str(MEDIA_FPS),
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
                "-an", "-movflags", "+faststart", str(dest),
            ]
            subprocess.run(cmd, check=True)
            if dest.exists() and dest.stat().st_size > 100000:
                return True
        except Exception:
            dest.unlink(missing_ok=True)
    return False


def fetch_pixabay_video(
    query: str,
    dest: Path,
    used_ids: set[str] | None = None,
    media_ids: dict[str, str] | None = None,
) -> bool:
    """Fetch a commercial-safe landscape HD MP4 from Pixabay API when PIXABAY_API_KEY is set."""
    if dest.exists() and dest.stat().st_size > 100000:
        asset_id = (media_ids or {}).get(dest.name) or f"file:{dest.name}"
        if used_ids is None or asset_id not in used_ids:
            if used_ids is not None:
                used_ids.add(asset_id)
            return True
    api_key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if not api_key or not query.strip():
        return False
    orientation = os.environ.get("PIXABAY_ORIENTATION", "horizontal").strip() or "horizontal"
    video_type = os.environ.get("PIXABAY_VIDEO_TYPE", "film").strip() or "film"
    pref_quality = os.environ.get("PIXABAY_VIDEO_QUALITY", "large").strip() or "large"
    start_sec = int(os.environ.get("PIXABAY_CLIP_START_SEC", "0"))
    api_url = (
        "https://pixabay.com/api/videos/?"
        f"key={urllib.parse.quote(api_key)}&q={urllib.parse.quote(query)}"
        f"&video_type={urllib.parse.quote(video_type)}"
        f"&orientation={urllib.parse.quote(orientation)}&per_page=20&safesearch=true"
    )
    try:
        res = None
        for attempt in range(2):
            try:
                res = json.loads(urllib.request.urlopen(urllib.request.Request(api_url, headers=HEADERS), timeout=20).read().decode("utf-8"))
                break
            except Exception:
                if attempt == 1:
                    raise
        quality_order = list(dict.fromkeys([pref_quality, "large", "medium", "small"]))
        for hit in res.get("hits", []):
            asset_id = f"pixabay:{hit.get('id')}"
            if used_ids is not None and asset_id in used_ids:
                continue
            videos = hit.get("videos") or {}
            dl_url = None
            for q_name in quality_order:
                v = videos.get(q_name) or {}
                if v.get("url") and int(v.get("width") or 0) >= int(v.get("height") or 0):
                    dl_url = v["url"]
                    break
            if not dl_url:
                continue
            raw_path = dest.with_suffix(".raw.mp4")
            try:
                with urllib.request.urlopen(urllib.request.Request(dl_url, headers=HEADERS), timeout=45) as resp, open(raw_path, "wb") as out_f:
                    out_f.write(resp.read())
                ok = _normalize_video_clip(raw_path, dest, start_sec=start_sec)
                raw_path.unlink(missing_ok=True)
                if ok:
                    if used_ids is not None:
                        used_ids.add(asset_id)
                    if media_ids is not None:
                        media_ids[dest.name] = asset_id
                    print(f"  [video] {dest.name} <- {asset_id} ({dest.stat().st_size // 1024} KB)")
                    return True
            except Exception:
                raw_path.unlink(missing_ok=True)
                dest.unlink(missing_ok=True)
    except Exception as e:
        print(f"  [warn] pixabay video search failed for {query!r}: {e}")
    return False


def fetch_archive_video(
    query: str,
    dest: Path,
    archive_id: str | None = None,
    start_sec: int = 10,
    used_ids: set[str] | None = None,
    media_ids: dict[str, str] | None = None,
) -> bool:
    """Fetch a verified Internet Archive public-domain video clip (by archiveId or strict title search) and normalize to 1280x720 30fps H.264."""
    if dest.exists() and dest.stat().st_size > 100000:
        asset_id = (media_ids or {}).get(dest.name) or f"file:{dest.name}"
        if used_ids is None or asset_id not in used_ids:
            if used_ids is not None:
                used_ids.add(asset_id)
            return True
    search_url = (
        "https://archive.org/advancedsearch.php?"
        f"q=title:({urllib.parse.quote(query)})+AND+mediatype:movies"
        "&fl[]=identifier,title&sort[]=downloads+desc&rows=15&page=1&output=json"
    )
    try:
        if archive_id:
            idents = [archive_id]
        else:
            res = json.loads(urllib.request.urlopen(urllib.request.Request(search_url, headers=HEADERS), timeout=15).read().decode("utf-8"))
            idents = [d["identifier"] for d in res.get("response", {}).get("docs", []) if d.get("identifier")]
        for ident in idents:
            asset_id = f"archive:{ident}"
            if used_ids is not None and asset_id in used_ids:
                continue
            meta_url = f"https://archive.org/metadata/{ident}/files"
            meta = json.loads(urllib.request.urlopen(urllib.request.Request(meta_url, headers=HEADERS), timeout=15).read().decode("utf-8"))
            mp4s = [
                f for f in meta.get("result", [])
                if str(f.get("name", "")).lower().endswith(".mp4")
                and 300_000 < int(f.get("size") or 0) < 35_000_000
            ]
            if not mp4s:
                continue
            mp4s.sort(key=lambda f: int(f.get("size") or 0))
            fname = urllib.parse.quote(mp4s[0]["name"])
            dl_url = f"https://archive.org/download/{ident}/{fname}"
            raw_path = dest.with_suffix(".raw.mp4")
            try:
                req = urllib.request.Request(dl_url, headers=HEADERS)
                with urllib.request.urlopen(req, timeout=45) as resp, open(raw_path, "wb") as out_f:
                    out_f.write(resp.read())
                ok = _normalize_video_clip(raw_path, dest, start_sec=start_sec)
                raw_path.unlink(missing_ok=True)
                if ok:
                    if used_ids is not None:
                        used_ids.add(asset_id)
                    if media_ids is not None:
                        media_ids[dest.name] = asset_id
                    print(f"  [video] {dest.name} <- {asset_id} ({dest.stat().st_size // 1024} KB)")
                    return True
            except Exception:
                raw_path.unlink(missing_ok=True)
                dest.unlink(missing_ok=True)
    except Exception as e:
        print(f"  [warn] archive video search failed for {query!r}: {e}")
    return False


def _next_dest(
    base_slug: str,
    ext: str,
    used_srcs: set[str] | None,
    used_ids: set[str] | None,
    media_ids: dict[str, str] | None,
) -> Path:
    idx = 1
    while True:
        suffix = "" if idx == 1 else f"_{idx}"
        cand = MEDIA_DIR / f"{base_slug}{suffix}{ext}"
        src_rel = f"docu/media/{cand.name}"
        cached_id = (media_ids or {}).get(cand.name)
        src_taken = used_srcs is not None and src_rel in used_srcs
        id_taken = used_ids is not None and cached_id is not None and cached_id in used_ids
        if not src_taken and not id_taken:
            return cand
        idx += 1


def resolve_media(
    scene: dict,
    used_srcs: set[str] | None = None,
    used_ids: set[str] | None = None,
    media_ids: dict[str, str] | None = None,
) -> dict | None:
    if scene.get("media"):
        m = scene["media"]
        src = m.get("src")
        if not scene.get("mediaQuery") or (src and (ROOT / "public" / src).is_file()):
            if src and used_srcs is not None:
                if src in used_srcs:
                    raise ValueError(f"Duplicate hardcoded media src in video: {src}")
                used_srcs.add(src)
            return m
    mq = scene.get("mediaQuery")
    if not mq:
        return None
    kind = mq.get("type", "image")
    query = mq.get("query", "")
    credit = mq.get("credit")
    slug = slugify(mq.get("archiveId") or query)
    preset = mq.get("cameraPreset")
    def pack(obj):
        if preset:
            obj["cameraPreset"] = preset
        if used_srcs is not None and obj.get("src"):
            used_srcs.add(obj["src"])
        return obj
    if kind == "video":
        mp4 = _next_dest(slug, ".mp4", used_srcs, used_ids, media_ids)
        archive_id = mq.get("archiveId")
        clip_start = int(mq.get("clipStartSec", 10))
        got_video = (
            fetch_archive_video(query, mp4, archive_id=archive_id, start_sec=clip_start, used_ids=used_ids, media_ids=media_ids)
            if archive_id
            else (
                fetch_pixabay_video(query, mp4, used_ids=used_ids, media_ids=media_ids)
                or fetch_archive_video(query, mp4, start_sec=clip_start, used_ids=used_ids, media_ids=media_ids)
            )
        )
        if got_video:
            return pack({"type": "video", "src": f"docu/media/{mp4.name}", "startSec": 0, "credit": credit})
        fb_q = mq.get("fallbackQuery") or query
        jpg = _next_dest(slugify(fb_q), ".jpg", used_srcs, used_ids, media_ids)
        if fetch_wikimedia_image(fb_q, jpg, used_ids=used_ids, media_ids=media_ids):
            return pack({"type": "image", "src": f"docu/media/{jpg.name}", "credit": credit})
        return None
    jpg = _next_dest(slug, ".jpg", used_srcs, used_ids, media_ids)
    if fetch_wikimedia_image(query, jpg, used_ids=used_ids, media_ids=media_ids):
        return pack({"type": "image", "src": f"docu/media/{jpg.name}", "credit": credit})
    return None


def resolve_media_list(
    scene: dict,
    used_srcs: set[str] | None = None,
    used_ids: set[str] | None = None,
    media_ids: dict[str, str] | None = None,
) -> list[dict]:
    items = []
    for mq in scene.get("mediaListQueries", []):
        m = resolve_media({"mediaQuery": mq}, used_srcs=used_srcs, used_ids=used_ids, media_ids=media_ids)
        if m:
            items.append(m)
    return items


def resolve_edit_style(
    slug: str,
    explicit_style: str | None,
    last_state_path: Path = _LAST_STYLE_PATH,
) -> str:
    """Pick or rotate editStyle so consecutive videos with different slugs never reuse the same preset."""
    try:
        last = json.loads(last_state_path.read_text(encoding="utf-8"))
        if not isinstance(last, dict):
            last = {}
    except Exception:
        last = {}
    prev_slug = last.get("slug")
    prev_style = last.get("editStyle")
    if explicit_style:
        if prev_slug and prev_slug != slug and prev_style == explicit_style:
            print(f"[Style Audit] warning: editStyle={explicit_style!r} matches previous video ({prev_slug})")
        return explicit_style
    if prev_slug and prev_slug != slug and prev_style in EDIT_STYLES:
        return EDIT_STYLES[(EDIT_STYLES.index(prev_style) + 1) % len(EDIT_STYLES)]
    if prev_slug == slug and prev_style in EDIT_STYLES:
        return prev_style
    return EDIT_STYLES[0]


@contextmanager
def make_video_fps(fps: int):
    """Use the selected composition rate in the shared word timing and SRT helpers."""
    previous_fps = mv.FPS
    mv.FPS = fps
    try:
        yield
    finally:
        mv.FPS = previous_fps


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("script", nargs="?", default="scripts/docu/knight-capital-3min.json")
    parser.add_argument("--no-render", action="store_true")
    parser.add_argument("--voice-ref", default=None, help="Voice preset (noir_deep | investigator_crisp) or path to reference audio")
    parser.add_argument("--out-slug", default=None, help="Override output file slug (e.g. knight_docu_3min_noir_deep)")
    parser.add_argument("--composition", default=None, choices=["DocuEngine", "ClinicalEditorialEngine"], help="Remotion composition id")
    parser.add_argument("--edit-style", default=None, choices=EDIT_STYLES, help="Visual edit style preset for this video")
    args = parser.parse_args()

    script_path = ROOT / args.script
    script = json.loads(script_path.read_text(encoding="utf-8"))
    fps_override = os.environ.get("DOCU_FPS")
    fps = int(fps_override) if fps_override is not None else script.get("fps", 30)
    if type(fps) is not int or fps < 1:
        raise ValueError("Docu FPS must be a positive integer")
    cue_lead = max(1, round(0.2 * fps))
    cut_spacing = max(1, round(0.4 * fps))
    beat_spacing = max(1, round(1.5 * fps))
    slug = args.out_slug or script.get("slug") or script_path.stem
    edit_style = resolve_edit_style(slug, args.edit_style or script.get("editStyle"))
    print(f"[EditStyle] using preset={edit_style}")
    composition = (
        args.composition
        or script.get("composition")
        or ("ClinicalEditorialEngine" if script.get("theme") == "clinical_editorial" else os.environ.get("DOCU_COMPOSITION", "DocuEngine"))
    )
    voice = script.get("voice", os.environ.get("DOCU_VOICE", "am_michael"))
    voice_ref = args.voice_ref or script.get("voiceRef") or os.environ.get("DOCU_VOICE_REF") or None
    if voice_ref:
        voice_ref = VOICE_PRESETS.get(voice_ref, voice_ref)
    raw_scenes = script["scenes"]

    print(f"Resolving unique archival media for {len(raw_scenes)} scenes...")
    used_srcs: set[str] = set()
    used_ids: set[str] = set()
    media_ids = _load_media_ids()
    resolved_media = []
    resolved_lists = []
    for s in raw_scenes:
        if s.get("kind") == "motion_story":
            resolved_media.append(None)
            resolved_lists.append([])
            continue
        resolved_media.append(resolve_media(s, used_srcs=used_srcs, used_ids=used_ids, media_ids=media_ids))
        resolved_lists.append(resolve_media_list(s, used_srcs=used_srcs, used_ids=used_ids, media_ids=media_ids))
    _save_media_ids(media_ids)

    # Synthesize narration (Chatterbox voice clone if voiceRef is set, else Kokoro / Edge-TTS)
    full_text = " ".join(s["text"].strip() for s in raw_scenes)
    if voice_ref:
        ref_path = Path(voice_ref)
        if not ref_path.is_absolute():
            ref_path = (ROOT / ref_path).resolve()
        if not ref_path.exists():
            raise FileNotFoundError(f"Missing voiceRef audio: {ref_path}")
        text_hash = hashlib.sha256(f"chatterbox:{ref_path.name}:{full_text}".encode("utf-8")).hexdigest()[:12]
        wav_path = DOCU_DIR / f"{slug}_{text_hash}.wav"
        if wav_path.exists() and wav_path.stat().st_size > 20000:
            audio, _ = sf.read(wav_path, dtype="float32")
            print(f"Using cached cloned narration: {wav_path.name}")
        else:
            print(f"Synthesizing cloned narration ({len(full_text.split())} words) from {ref_path.name} with Chatterbox...")
            blocks_json = DOCU_DIR / f"{slug}_{text_hash}_blocks.json"
            blocks_json.write_text(json.dumps([s["text"].strip() for s in raw_scenes], indent=2), encoding="utf-8")
            venv_cb = Path(os.environ.get("VOICE_CLONE_PYTHON", r"C:\Users\phama\.venvs\voice-clone\Scripts\python.exe"))
            cb_python = sys.executable if importlib.util.find_spec("chatterbox") is not None else str(venv_cb)
            subprocess.run([cb_python, str(ROOT / "tts_chatterbox.py"), str(ref_path), str(blocks_json), str(wav_path)], check=True)
            audio, _ = sf.read(wav_path, dtype="float32")
    else:
        has_kokoro = importlib.util.find_spec("kokoro") is not None
        tts_engine = "kokoro" if has_kokoro else "edge"
        tts_voice = voice if has_kokoro else "en-US-AndrewMultilingualNeural"
        text_hash = hashlib.sha256(f"{tts_engine}:{tts_voice}:{full_text}".encode("utf-8")).hexdigest()[:12]
        wav_path = DOCU_DIR / f"{slug}_{text_hash}.wav"
        if wav_path.exists() and wav_path.stat().st_size > 20000:
            audio, _ = sf.read(wav_path, dtype="float32")
            print(f"Using cached narration: {wav_path.name}")
        else:
            print(f"Synthesizing continuous narration ({len(full_text.split())} words) with {tts_engine} ({tts_voice})...")
            # Synthesize per-act (~5 scenes per chunk for Kokoro, 1 scene for Edge-TTS to avoid timeouts)
            chunks = []
            block_size = 5 if has_kokoro else 1
            for i in range(0, len(raw_scenes), block_size):
                block_text = " ".join(s["text"].strip() for s in raw_scenes[i : i + block_size])
                pad = 2.0 if i + block_size >= len(raw_scenes) else 0.25
                chunks.append(mv.synth(block_text, voice=tts_voice, engine=tts_engine, pad_seconds=pad, gain=1.0))
            audio = np.concatenate(chunks)
            sf.write(wav_path, audio, mv.SAMPLE_RATE)

    total_frames = math.ceil(len(audio) / mv.SAMPLE_RATE * fps)
    speech_frames = max(1, total_frames - 2 * fps)
    with make_video_fps(fps):
        word_at = mv.word_frames(audio, full_text, "en", speech_frames)
    all_words = mv._words(full_text)

    # Map each scene's first word offset to its exact start frame in the continuous narration
    starts = [0]
    scene_word_ranges = []
    word_cursor = 0
    for idx_s, s in enumerate(raw_scenes):
        n_w = len(mv._words(s["text"]))
        scene_word_ranges.append((word_cursor, word_cursor + n_w))
        if idx_s > 0:
            idx = min(word_cursor, len(word_at) - 1)
            starts.append(max(starts[-1] + fps, int(word_at[idx])))
        word_cursor += n_w

    # Shift only interior visual boundaries. The first scene still starts at frame zero.
    visual_delays = [0] * (len(raw_scenes) + 1)
    for i in range(1, len(raw_scenes)):
        delay_sec = raw_scenes[i].get("visualDelaySec")
        if type(delay_sec) in (int, float) and 0 < delay_sec < math.inf:
            next_start = starts[i + 1] if i + 1 < len(starts) else total_frames
            max_delay = max(0, min(next_start, total_frames) - starts[i] - 1)
            visual_delays[i] = round(min(delay_sec, max_delay / fps) * fps)

    def find_cue_frame(phrase: str, scene_tokens: list[str], w_start: int, frm: int, dur: int, min_frame: int) -> int | None:
        cue_tokens = mv._words(phrase)
        if not cue_tokens:
            return None
        match_pos = next(
            (j for j in range(len(scene_tokens) - len(cue_tokens) + 1) if scene_tokens[j : j + len(cue_tokens)] == cue_tokens),
            None,
        )
        if match_pos is None:
            return None
        global_idx = min(w_start + match_pos, len(word_at) - 1)
        return max(min_frame, min(dur - cut_spacing, int(word_at[global_idx]) - frm))

    narration_durations = []
    scenes_out = []
    for i, s in enumerate(raw_scenes):
        is_motion_story = s.get("kind") == "motion_story"
        frm = starts[i]
        dur = (starts[i + 1] - frm) if i < len(raw_scenes) - 1 else max(beat_spacing, total_frames - frm)
        narration_durations.append(dur)
        visual_delay = visual_delays[i]
        frm += visual_delay
        dur += visual_delays[i + 1] - visual_delay
        scene_obj = {
            k: v for k, v in s.items()
            if k not in ("text", "mediaQuery", "mediaListQueries", "cueWord", "cutCues", "visualDelaySec")
        }
        if is_motion_story:
            scene_obj.pop("media", None)
            scene_obj.pop("mediaList", None)
        scene_obj["from"] = frm
        scene_obj["duration"] = dur
        w_start, w_end = scene_word_ranges[i]
        scene_tokens = all_words[w_start:w_end]
        if s.get("cueWord"):
            cue_f = find_cue_frame(s["cueWord"], scene_tokens, w_start, frm, dur, min_frame=cue_lead)
            if cue_f is not None:
                if visual_delay:
                    cue_f = min(cue_f, dur - 1)
                scene_obj["cueFrame"] = cue_f
                print(f"  [micro-sync] scene {i} ({s.get('kind')}): cueWord={s['cueWord']!r} -> cueFrame={cue_f}/{dur}")
            else:
                print(f"  [warn] scene {i}: cueWord={s['cueWord']!r} not found in scene text")
        if s.get("cutCues"):
            cut_frames: list[int] = []
            prev_f = 0
            for phrase in s["cutCues"]:
                cf = find_cue_frame(phrase, scene_tokens, w_start, frm, dur, min_frame=0 if is_motion_story else cut_spacing)
                if cf is not None:
                    if not is_motion_story:
                        cf = min(dur - cut_spacing, max(prev_f + cut_spacing, cf))
                    if visual_delay:
                        cf = max(0, min(cf, dur - 1))
                    cut_frames.append(cf)
                    prev_f = cf
                    print(f"  [micro-sync] scene {i} ({s.get('kind')}): cutCue={phrase!r} -> cutFrame={cf}/{dur}")
                else:
                    if is_motion_story:
                        # Keep each cue in its item slot. MotionStory schedules unmatched slots.
                        cut_frames.append(-1)
                    print(f"  [warn] scene {i}: cutCue={phrase!r} not found in scene text")
            if cut_frames:
                scene_obj["cutFrames"] = cut_frames
        if resolved_media[i]:
            scene_obj["media"] = resolved_media[i]
        if resolved_lists[i]:
            scene_obj["mediaList"] = resolved_lists[i]
        # Auto-beats for long scenes (> 12s) lacking frequent internal cues
        if not is_motion_story and dur > 12 * fps:
            existing_cues = ([scene_obj["cueFrame"]] if "cueFrame" in scene_obj else []) + scene_obj.get("cutFrames", [])
            raw_text = s.get("text", "")
            sent_offsets = []
            for m in re.finditer(r"[.!?;:—]\s+", raw_text):
                prefix_tokens = mv._words(raw_text[: m.end()])
                if prefix_tokens and w_start + len(prefix_tokens) < len(word_at):
                    rel_f = int(word_at[w_start + len(prefix_tokens)]) - frm
                    if beat_spacing <= rel_f <= dur - beat_spacing:
                        sent_offsets.append(rel_f)
            beats = []
            last_b = 0
            for cand in sent_offsets:
                if cand - last_b >= 4 * fps and all(abs(cand - c) >= beat_spacing for c in existing_cues):
                    beats.append(cand)
                    last_b = cand
            cursor = 5 * fps
            while cursor <= dur - beat_spacing:
                if all(abs(cursor - b) >= 4 * fps for b in beats) and all(abs(cursor - c) >= beat_spacing for c in existing_cues):
                    beats.append(cursor)
                cursor += 5 * fps
            if beats:
                scene_obj["beats"] = sorted(beats)
        scenes_out.append(scene_obj)

    long_docu = [(idx, round(sc["duration"] / fps, 1)) for idx, sc in enumerate(scenes_out) if sc["duration"] > 12 * fps]
    avg_sec = (total_frames / fps) / max(1, len(scenes_out))
    print(f"[Pacing Audit] scenes={len(scenes_out)} | avg={avg_sec:.1f}s/scene | scenes>12s={len(long_docu)}")
    if long_docu:
        sample = ", ".join(f"#{idx}({d}s)" for idx, d in long_docu[:6])
        print(f"  [INFO] Scenes longer than 12s: {sample}")

    seen_srcs: set[str] = set()
    dups: list[str] = []
    for sc in scenes_out:
        candidates = ([sc["media"]] if sc.get("media") else []) + sc.get("mediaList", [])
        for m in candidates:
            src = m.get("src")
            if not src:
                continue
            if src in seen_srcs:
                dups.append(src)
            seen_srcs.add(src)
    if dups:
        raise RuntimeError(f"Duplicate media src in manifest: {dups}")

    manifest = {
        "title": script["title"],
        **({"theme": script["theme"]} if script.get("theme") else {}),
        "editStyle": edit_style,
        "fps": fps,
        "durationInFrames": total_frames,
        "audio": f"docu/{wav_path.name}",
        **{key: script[key] for key in ("musicVolume", "chapterCardStyle", "straightCuts") if key in script},
        **({"thumbnail": script["thumbnail"]} if script.get("thumbnail") else {}),
        "scenes": scenes_out,
    }
    (DOCU_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    thumb_layout = (script.get("thumbnail") or {}).get("layout", "fern_evidence") if isinstance(script.get("thumbnail"), dict) else "fern_evidence"
    try:
        _LAST_STYLE_PATH.write_text(
            json.dumps({"slug": slug, "editStyle": edit_style, "thumbLayout": thumb_layout}, indent=2),
            encoding="utf-8",
        )
    except Exception as e:
        print(f"  [warn] failed saving {_LAST_STYLE_PATH.name}: {e}")

    # Write YouTube CC (.srt) and Metadata Pack (_youtube.txt)
    (ROOT / "out").mkdir(exist_ok=True)
    srt_scenes = [{"text": raw_scenes[i]["text"], "frames": narration_durations[i], "transition": "cut"} for i in range(len(raw_scenes))]
    with make_video_fps(fps):
        subtitles = mv.srt(srt_scenes, 8)
    (ROOT / "out" / f"{slug}.srt").write_text(subtitles, encoding="utf-8")

    def fmt_ts(frame: int) -> str:
        sec = max(0, round(frame / fps))
        return f"{sec // 60:02d}:{sec % 60:02d}"

    chapters = [f"{fmt_ts(starts[c['scene']])} {c['title']}" for c in script.get("chapters", []) if 0 <= c.get("scene", -1) < len(starts)]
    facts = "\n".join(f"- {f}" for f in script.get("factCheck", []))
    pinned = script.get(
        "pinnedComment",
        "Which failure in this chain surprised you most—leaving dead test code for 9 years, ignoring 97 alerts, or hitting rollback?",
    )
    yt_pack = (
        f"TITLE:\n{script['title']}\n\n"
        f"DESCRIPTION:\n{script.get('description', '')}\n\nSources & Verification:\n{facts}\n\n"
        f"CHAPTERS:\n" + "\n".join(chapters) + "\n\n"
        f"PINNED COMMENT:\n{pinned}\n"
    )
    (ROOT / "out" / f"{slug}_youtube.txt").write_text(yt_pack, encoding="utf-8")
    print(f"Built manifest: {total_frames / fps:.1f}s ({total_frames} frames) | scenes={len(scenes_out)} | words={len(all_words)}")

    if args.no_render:
        return

    thumb_cfg = script.get("thumbnail") if isinstance(script.get("thumbnail"), dict) else {}
    for key in ("mediaSrc", "centerPhotoSrc"):
        rel_src = thumb_cfg.get(key)
        if isinstance(rel_src, str) and rel_src.startswith("docu/media/"):
            thumb_dest = MEDIA_DIR / Path(rel_src).name
            if not thumb_dest.exists() or thumb_dest.stat().st_size <= 20000:
                fetch_wikimedia_image(thumb_dest.stem.replace("_", " "), thumb_dest)
            if not thumb_dest.exists() or thumb_dest.stat().st_size <= 20000:
                tokens = set(thumb_dest.stem.lower().split("_"))
                mp4s = [p for p in sorted(MEDIA_DIR.glob("*.mp4")) if p.stat().st_size > 10000]
                if mp4s:
                    best_mp4 = max(mp4s, key=lambda p: len(tokens & set(p.stem.lower().split("_"))))
                    subprocess.run(
                        [mv.FFMPEG, "-y", "-v", "error", "-ss", "1", "-i", str(best_mp4), "-frames:v", "1", "-q:v", "2", str(thumb_dest)],
                        check=False,
                    )

    remotion_bin = ROOT / "node_modules" / ".bin" / ("remotion.cmd" if sys.platform == "win32" else "remotion")
    remotion_cmd = [str(remotion_bin)] if remotion_bin.exists() else ["npx", "remotion"]
    out_mp4 = ROOT / "out" / f"{slug}.mp4"
    thumb_out = ROOT / "out" / f"{slug}_thumb.png"
    subprocess.run(
        remotion_cmd + ["still", "src/index.ts", "DocuThumbnail", str(thumb_out), "--quiet"],
        cwd=ROOT,
        check=True,
        shell=(sys.platform == "win32"),
    )
    print(f"Rendered thumbnail: {thumb_out}")
    conc = os.environ.get("DOCU_CONCURRENCY", "").strip()
    render_cmd = remotion_cmd + ["render", "src/index.ts", composition, str(out_mp4), "--quiet"]
    if conc:
        render_cmd.append(f"--concurrency={conc}")
    print(f"Rendering video with composition: {composition} ({total_frames} frames, concurrency={conc or 'auto'})...")
    subprocess.run(
        render_cmd,
        cwd=ROOT,
        check=True,
        shell=(sys.platform == "win32"),
    )
    mv.loudnorm(out_mp4)

    # Render inspection stills (4 upgrades for full docu, or 1 per scene for short demos)
    def cue_or(idx, default_off):
        return scenes_out[idx].get("cueFrame", default_off)

    def preview_frame(idx, offset):
        scene = scenes_out[idx]
        if visual_delays[idx]:
            offset = min(offset, scene["duration"] - 1)
        return min(total_frames - 1, scene["from"] + offset)

    if len(starts) >= 8:
        preview_map = [
            ("docu_up_map.png", preview_frame(1, 55)),
            ("docu_up_gloss.png", preview_frame(3, 55)),
            ("docu_up_doc.png", preview_frame(5, cue_or(5, 80) + 22)),
            ("docu_up_term.png", preview_frame(7, cue_or(7, 90) + 12)),
        ]
    else:
        preview_map = [
            (
                f"{slug}_scene_{i}.png",
                preview_frame(i, cue_or(i, max(20, scenes_out[i]["duration"] // 2)) + 15),
            )
            for i in range(len(starts))
        ]
    for name, frm in preview_map:
        subprocess.run(
            remotion_cmd + ["still", "src/index.ts", composition, f"out/{name}", f"--frame={frm}", "--quiet"],
            cwd=ROOT,
            check=True,
            shell=(sys.platform == "win32"),
        )
    print(f"DONE! Video rendered at: {out_mp4}")


if __name__ == "__main__":
    main()
