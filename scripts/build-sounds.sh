#!/bin/sh
# Prepares the sounds of Kenney (CC0) for the game: mono, no silence at the
# start, the same loudness. Short ones are wav, they start without a delay.
# Usage: scripts/build-sounds.sh <folder with the unpacked packs>
set -e
SRC="$1"
OUT="$(dirname "$0")/../sounds"
mkdir -p "$OUT"

# name, file of the pack, extra filters. A phone speaker hardly plays anything
# below 300 Hz, so blows and steps get more of the middle.
MIDDLE='highpass=f=90,equalizer=f=900:t=o:w=2:g=12,equalizer=f=2500:t=o:w=1.5:g=8'
build() {
  name="$1"; ext="$2"; pattern="$3"; extra="${4:-anull}"
  file=$(find "$SRC" -name "$pattern" -not -path '*/.git/*' | head -1)
  [ -n "$file" ] || { echo "no $pattern"; exit 1; }
  tmp=$(mktemp -u).wav
  ffmpeg -v error -y -i "$file" -ac 1 -ar 44100 -af "silenceremove=start_periods=1:start_threshold=-45dB,$extra,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse" "$tmp"
  peak=$(ffmpeg -hide_banner -i "$tmp" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p')
  gain=$(awk "BEGIN { print -1.5 - ($peak) }")
  if [ "$ext" = mp3 ]; then set -- -b:a 80k; else set -- -c:a pcm_s16le; fi
  ffmpeg -v error -y -i "$tmp" -af "volume=${gain}dB" -map_metadata -1 "$@" "$OUT/$name.$ext"
  rm "$tmp"
}

build win-1 mp3 'jingles_steel_10.ogg'
build win-2 mp3 'jingles_sax_10.ogg'
build win-3 mp3 'jingles_steel_2.ogg'
build lose-1 mp3 'jingles_sax_7.ogg'
build lose-2 mp3 'jingles_pizzi_7.ogg'
build lose-3 mp3 'jingles_steel_1.ogg'
build correct-1 wav 'pluck_002.wav'
build correct-2 mp3 'confirmation_002.wav'
build correct-3 wav 'select_005.wav'
build wrong-1 wav 'error_004.wav'
build wrong-2 wav 'error_008.wav' "$MIDDLE"
build wrong-3 mp3 'error_003.wav'
build coin-1 mp3 'handle_coins.ogg'
build coin-2 mp3 'handle_coins_2.ogg'
build click-1 wav 'click_001.wav'
build click-2 wav 'select_001.wav'
build click-3 wav 'click_005.wav'
build tick-1 wav 'tick_002.wav'
build tick-2 wav 'select_002.wav'
build tick-3 wav 'click_003.wav'
for i in 1 2 3; do
  build "step-grass-$i" wav "footstep_grass_00$i.ogg" "$MIDDLE"
  build "step-wood-$i" wav "footstep_wood_00$i.ogg" "$MIDDLE"
  build "punch-$i" wav "impact_punch_medium_00$i.ogg" "$MIDDLE"
  build "wood-$i" wav "impact_wood_medium_00$i.ogg"
  build "punch-heavy-$i" wav "impact_punch_heavy_00$i.ogg" "$MIDDLE"
  build "plate-$i" wav "impact_plate_medium_00$i.ogg" 'afade=t=out:st=0.25:d=0.15,atrim=end=0.4'
done
build throw-1 mp3 'cloth_1.ogg'
build throw-2 mp3 'knife_slice.ogg'
build unlock-1 wav 'metal_latch.ogg'
build unlock-2 mp3 'metal_click.ogg'
build open-1 mp3 'door_open_1.ogg'
build open-2 mp3 'creak_2.ogg'
build prize-1 mp3 'jingles_steel_15.ogg'
build prize-2 mp3 'jingles_hit_10.ogg'
build prize-3 mp3 'confirmation_004.wav'
