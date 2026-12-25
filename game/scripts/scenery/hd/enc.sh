#!/bin/bash
# PNG → KTX2. Surfaces and cards are stored bottom row first; model skins follow the glTF rule.
cd ./work
for n in "$@"; do
  f=""; echo "$n" | grep -qE '^(rockA|rockB|cliffA|cliffB|cliffC|boulderA|fern|stump2?|log2?|branch|barkbits|(oak|old|bent)(Trunk|Limbs))-' || f="-y_flip"
  case $n in *-normal) k="-linear -normal_map -uastc -uastc_level 1 -uastc_rdo_l 1.5";; *-rough) k="-linear -q 160";; *) k="-q 255 -comp_level 1";; esac
  ${BASISU:-basisu} -ktx2 $k -mipmap $f -file png/$n.png -output_file ktx/$n.ktx2 > tmp/$n.log 2>&1 || echo "FAILED $n"
done
