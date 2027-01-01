#!/bin/bash
set -euo pipefail
P=web/src/main/site/art
D=art/source
frames=$(mktemp -d)
trap 'rm -rf "$frames"' EXIT
for name in wide title wordmark; do
 cwebp -quiet -q 91 -m 6 -metadata none "$D/$name.png" -o "$P/$name.webp"
done
for n in 180 192 512; do magick "$D/crest.png" -resize ${n}x${n} -strip "$P/icon-$n.png"; done
for i in 0 1 2; do
 magick "$D/portraits.png" -crop 724x724+$((i*724))+0 +repage -trim +repage -resize 256x224 -background none -gravity South -extent 256x224 -strip -quality 94 "$P/hero$i.webp"
done
for k in tiles actors props icons; do
 for i in $(seq 0 15); do
 y=$((i/4)); x=$((i%4)); left=$((1254*x/4)); top=$((1254*y/4)); right=$((1254*(x+1)/4)); bottom=$((1254*(y+1)/4))
 case "$k" in
 tiles) offset=0;;
 actors) offset=16; if [[ $x == 2 ]]; then right=907; fi; if [[ $x == 3 ]]; then left=907; fi; if [[ $y = 3 && $x == 2 ]]; then right=925;fi; if [[ $y = 3 && $x == 3 ]]; then left=925; fi;;
 props) offset=32;;
 icons) offset=48; if [[ $x == 0 ]]; then right=330;fi; if [[ $x == 1 ]]; then left=330;fi; if [[ $y == 2 ]]; then bottom=921;fi; if [[ $y == 3 ]]; then top=921;fi;;
 esac
 args=("$D/$k.png" -crop "$((right-left))x$((bottom-top))+$left+$top" +repage)
 if [[ $k == tiles ]];then
  args+=(-resize 64x64!)
 else
  args+=(-channel A -threshold 25% +channel -trim +repage -resize 62x62 -background none -gravity Center -extent 64x64)
 fi
 magick "${args[@]}" -strip "$frames/$(printf %02d $((offset+i))).png"
 done
done
# South, east, northeast and north for each hero. The previous three-quarter
# southeast art remains at 16..18. West-facing views share mirrored regions.
for i in $(seq 0 11); do
 magick "$D/turns.png" -crop "362x362+$((i%4*362))+$((i/4*362))" +repage \
  -channel A -threshold 25% +channel -trim +repage -resize 62x62 \
  -background none -gravity Center -extent 64x64 -strip "$frames/$((64+i)).png"
done
magick montage -font web/src/main/site/fonts/Jersey15-Regular.ttf "$frames"/*.png -tile 8x10 -geometry 64x64+0+0 -background none -depth 8 -strip PNG32:web/src/main/atlas/vault.png
magick montage -font web/src/main/site/fonts/Jersey15-Regular.ttf "$frames"/{48..63}.png -tile 4x4 -geometry 64x64+0+0 -background none -depth 8 -strip PNG32:"$P/icons.png"
du -h "$P"/* web/src/main/atlas/*
