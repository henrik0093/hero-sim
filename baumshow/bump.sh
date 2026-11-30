#!/bin/sh
# Neue Version ausrollen: setzt überall dieselbe Kennung -> alle Handys bekommen den Update-Zwang
V=$(date +%Y-%m-%d-%H%M)
cd "$(dirname "$0")"
sed -i.bak "s/var BUILD='[^']*'/var BUILD='$V'/" *.html && rm -f *.bak
echo "{\"v\":\"$V\"}" > version.json
echo "Version $V gesetzt"
