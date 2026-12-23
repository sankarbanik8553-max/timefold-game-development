#!/bin/bash
# Mixes public/audio/title.mp3 for the title entrance (scripts/make-title.py): fly-in, spin, the fist at 2.0 s, the burst and
# the music hit at 2.5 s, ringing out over the floating picture.  Usage: scripts/make-title-sound.sh SRC OUT.mp3
# SRC holds the generated takes listed in docs/ASSET_MANIFEST.md: fly0-2.mp3, hit1.mp3, hit2.mp3, music.mp3.
set -e
cd "$1"
ffmpeg -v error -y -i fly0.mp3 -i fly2.mp3 -i fly1.mp3 -i hit1.mp3 -i hit2.mp3 -i music.mp3 -filter_complex "
[0]atrim=start=0.28,asetpts=PTS-STARTPTS,aformat=channel_layouts=stereo,volume=.5[a];
[1]aformat=channel_layouts=stereo,volume=.8,adelay=600:all=1[b];
[2]aformat=channel_layouts=stereo,volume=.9,adelay=1300:all=1[c];
[3]aformat=channel_layouts=stereo,volume=.75,afade=t=out:st=0.4:d=0.6,adelay=1990:all=1[d];
[4]aformat=channel_layouts=stereo,treble=g=7:f=4000,volume=.6,adelay=2420:all=1[e];
[5]aformat=channel_layouts=stereo,volume=.75,adelay=2500:all=1[f];
[a][b][c][d][e][f]amix=inputs=6:normalize=0:duration=longest,alimiter=limit=.8:level=0,atrim=0:7,afade=t=out:st=5.8:d=1.2" -ar 44100 -b:a 128k "$2"
